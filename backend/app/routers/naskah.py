import json
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session, joinedload, selectinload

from ..core.config import settings
from ..core.database import get_db
from ..core.security import get_current_user, require_roles
from ..models.models import AnggotaPenulis, Jurusan, Naskah, RevisiNaskah, RiwayatStatusNaskah, User
from ..schemas.naskah import (
    AnggotaPenulisInput,
    CatalogUpdateRequest,
    IsbnInputRequest,
    RevisiNoteRequest,
    RiwayatListResponse,
    UpdateStatusNaskahRequest,
    UpdateStatusNaskahResponse,
    ValidatePaymentRequest,
)
from ..services.ai_engine import run_ai_evaluation_background
from ..services.email_service import (
    send_white_label_draft_notification,
    send_white_label_status_notification,
)
from ..services.mou_pdf_service import generate_mou_pdf_bytes
from ..services.state_machine import StatusNaskah, log_initial_submission, transition_naskah_status
from ..services.storage_service import (
    delete_stored_file,
    materialize_temp_file,
    save_bytes_file,
    save_upload_file,
)

router = APIRouter(prefix="/naskah", tags=["Alur 8 Status Penerbitan (FR-03 s/d FR-12)"])


def _mask_white_label(actor_name: str, actor_role: str, keterangan_text: str, viewer_role: str) -> tuple[str, str]:
    """Sembunyikan identitas Mitra jika dilihat oleh Penulis (White-Label FR-08)."""
    if viewer_role == "penulis":
        if actor_role == "mitra" or "mitra" in actor_name.lower() or "deepublish" in actor_name.lower():
            actor_name = "Tim Produksi PNB Press"
        keterangan_text = (
            keterangan_text.replace("Mitra Deepublish", "Tim Produksi PNB Press")
            .replace("Deepublish", "Tim Produksi PNB Press")
            .replace("Mitra", "Tim Produksi PNB Press")
        )
    return actor_name, keterangan_text


def _notify_author_status_change(
    background_tasks: BackgroundTasks,
    naskah: Naskah,
    actor_user: User,
    status_baru: str,
    catatan: str,
) -> None:
    """Jadwalkan pengiriman email notifikasi status white-label otomatis ke Penulis Utama."""
    if not naskah.penulis_utama or not naskah.penulis_utama.email:
        return

    _, masked_catatan = _mask_white_label(
        actor_user.nama or "Sistem",
        actor_user.role,
        catatan or "-",
        "penulis",
    )

    background_tasks.add_task(
        send_white_label_status_notification,
        naskah.penulis_utama.email,
        naskah.penulis_utama.nama or "Penulis PNB",
        naskah.kode_referensi,
        naskah.judul,
        status_baru,
        masked_catatan,
    )


def _serialize_naskah(n: Naskah, viewer_role: str) -> dict:
    """Serialisasi naskah beserta riwayat status dengan aturan white-label."""
    riwayat = []
    for log in n.riwayat_status_naskah:
        raw_name = log.aktor.nama if log.aktor else "Sistem"
        raw_role = log.aktor.role if log.aktor else ""
        actor_name, keterangan_text = _mask_white_label(
            raw_name, raw_role, log.keterangan or "", viewer_role
        )
        riwayat.append({
            "id": log.id,
            "status_sebelumnya": log.status_sebelumnya,
            "status_baru": log.status_baru,
            "diubah_oleh": actor_name,
            "keterangan": keterangan_text,
            "waktu_perubahan": log.waktu_perubahan,
        })

    primary_entry = next(
        (a for a in (n.anggota_penulis or []) if getattr(a, "urutan_penulis", 2) == 1),
        None,
    )
    co_authors = [
        a for a in (n.anggota_penulis or []) if getattr(a, "urutan_penulis", 2) != 1
    ]

    return {
        "id": n.id,
        "kode_referensi": n.kode_referensi,
        "id_penulis": n.id_penulis,
        "nama_penulis_utama": (
            primary_entry.nama_anggota
            if primary_entry and getattr(primary_entry, "nama_anggota", None)
            else (n.penulis_utama.nama if n.penulis_utama else "Penulis PNB")
        ),
        "id_jurusan": n.id_jurusan,
        "nama_jurusan": n.jurusan.nama if n.jurusan else "Umum",
        "kategori_penulis": n.kategori_penulis,
        "nomor_identitas_penulis": n.nomor_identitas_penulis,
        "no_wa_penulis": n.no_wa_penulis,
        "tipe_penulis": n.tipe_penulis,
        "judul": n.judul,
        "kategori_buku": n.kategori_buku,
        "deskripsi": n.deskripsi,
        "file_naskah_mentah": n.file_naskah_mentah,
        "status": n.status,
        "ai_jumlah_halaman": n.ai_jumlah_halaman,
        "ai_skor_struktur": n.ai_skor_struktur,
        "ai_skor_kemiripan": n.ai_skor_kemiripan,
        "ai_skor_fuzzy": n.ai_skor_fuzzy,
        "ai_catatan": n.ai_catatan,
        "file_mou_admin": n.file_mou_admin,
        "file_mou_ttd": n.file_mou_ttd,
        "file_draft_layout": n.file_draft_layout,
        "file_draft_cover": n.file_draft_cover,
        "file_bukti_bayar": n.file_bukti_bayar,
        "catatan_rekening_pengirim": n.catatan_rekening_pengirim,
        "is_payment_verified": bool(n.is_payment_verified),
        "sudah_bayar": bool(n.file_bukti_bayar),
        "sudah_upload_mou_ttd": bool(n.file_mou_ttd),
        "siap_ke_mitra": bool(n.file_mou_ttd and n.file_bukti_bayar),
        "catatan_penolakan": n.catatan_penolakan,
        "file_cover_final": n.file_cover_final,
        "sinopsis": n.sinopsis,
        "harga": float(n.harga or 85000),
        "isbn": n.isbn,
        "is_published": n.is_published,
        "tanggal_terbit": n.tanggal_terbit,
        "created_at": n.created_at,
        "updated_at": n.updated_at,
        "anggota_penulis": co_authors,
        "revisi_naskah": n.revisi_naskah,
        "riwayat_status_naskah": riwayat,
    }


@router.get("/alur-status")
def get_daftar_8_status():
    """Daftar 8 tahapan alur penerbitan PNB Press sesuai state_machine.py."""
    return {
        "total_tahap": 8,
        "tahapan": [
            {"tahap": 1, "status": StatusNaskah.MENUNGGU_PENGECEKAN_AWAL},
            {"tahap": 2, "status": StatusNaskah.MENUNGGU_MOU_PENULIS},
            {"tahap": 3, "status": StatusNaskah.MENUNGGU_VERIFIKASI_MOU_ADMIN},
            {"tahap": 4, "status": StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW},
            {"tahap": 5, "status": StatusNaskah.MENUNGGU_FEEDBACK_PENULIS},
            {"tahap": 6, "status": StatusNaskah.REVISI_DRAFT},
            {"tahap": 7, "status": StatusNaskah.PROSES_PENGAJUAN_ISBN},
            {"tahap": 8, "status": StatusNaskah.SELESAI_SIAP_TERBIT},
        ],
    }


@router.get("")
def list_naskah(
    status_filter: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Ambil daftar naskah sesuai RBAC: Penulis melihat naskahnya sendiri; Admin/Mitra/Direktur melihat keseluruhan."""
    query = db.query(Naskah).options(
        joinedload(Naskah.penulis_utama),
        joinedload(Naskah.jurusan),
        selectinload(Naskah.anggota_penulis),
        selectinload(Naskah.revisi_naskah),
        selectinload(Naskah.riwayat_status_naskah),
    )
    if current_user.role == "penulis":
        query = query.filter(Naskah.id_penulis == current_user.id)
    if status_filter:
        query = query.filter(Naskah.status == status_filter)

    items = query.order_by(Naskah.created_at.desc()).all()
    return [_serialize_naskah(item, current_user.role) for item in items]


@router.get("/{naskah_id}")
def get_naskah_detail(
    naskah_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if current_user.role == "penulis" and naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Anda tidak memiliki akses ke naskah ini.")
    return _serialize_naskah(naskah, current_user.role)


@router.patch(
    "/{naskah_id}/status",
    response_model=UpdateStatusNaskahResponse,
    status_code=status.HTTP_200_OK,
)
def update_status_naskah(
    naskah_id: str,
    payload: UpdateStatusNaskahRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mengubah status naskah sesuai aturan transisi 8 tahap dan otomatis mengirim email white-label ke Penulis."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Naskah dengan ID '{naskah_id}' tidak ditemukan.",
        )

    if current_user.role == "penulis" and naskah.id_penulis != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda hanya dapat mengubah status naskah milik Anda sendiri.",
        )

    status_lama = naskah.status
    audit = transition_naskah_status(
        db=db,
        naskah=naskah,
        new_status=payload.status_baru,
        actor_user_id=current_user.id,
        keterangan=payload.keterangan,
        actor_role=current_user.role,
    )

    db.commit()
    db.refresh(audit)

    if current_user.role != "penulis":
        _notify_author_status_change(
            background_tasks=background_tasks,
            naskah=naskah,
            actor_user=current_user,
            status_baru=payload.status_baru,
            catatan=payload.keterangan,
        )

    actor_name, keterangan_text = _mask_white_label(
        current_user.nama or "Sistem",
        current_user.role,
        audit.keterangan or "",
        current_user.role,
    )

    return {
        "message": f"Status naskah diperbarui menjadi '{payload.status_baru}'.",
        "id_naskah": str(naskah.id),
        "status_sebelumnya": status_lama,
        "status_baru": payload.status_baru,
        "riwayat": {
            "id": str(audit.id),
            "id_naskah": str(audit.id_naskah),
            "status_sebelumnya": audit.status_sebelumnya,
            "status_baru": audit.status_baru,
            "diubah_oleh": actor_name,
            "keterangan": keterangan_text,
            "waktu_perubahan": audit.waktu_perubahan,
        },
    }


@router.get(
    "/{naskah_id}/riwayat",
    response_model=RiwayatListResponse,
    status_code=status.HTTP_200_OK,
)
def get_riwayat_status_naskah(
    naskah_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mengambil timeline audit log perubahan status naskah secara kronologis."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Naskah dengan ID '{naskah_id}' tidak ditemukan.",
        )

    if current_user.role == "penulis" and naskah.id_penulis != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda tidak memiliki akses ke riwayat naskah ini.",
        )

    daftar_log = (
        db.query(RiwayatStatusNaskah)
        .filter(RiwayatStatusNaskah.id_naskah == naskah_id)
        .order_by(RiwayatStatusNaskah.waktu_perubahan.asc())
        .all()
    )

    riwayat_items = []
    for item in daftar_log:
        raw_name = item.aktor.nama if getattr(item, "aktor", None) else (str(item.diubah_oleh) if item.diubah_oleh else "Sistem")
        raw_role = item.aktor.role if getattr(item, "aktor", None) else ""
        actor_name, keterangan_text = _mask_white_label(
            raw_name, raw_role, item.keterangan or "", current_user.role
        )
        riwayat_items.append({
            "id": str(item.id),
            "id_naskah": str(item.id_naskah),
            "status_sebelumnya": item.status_sebelumnya,
            "status_baru": item.status_baru,
            "diubah_oleh": actor_name,
            "keterangan": keterangan_text,
            "waktu_perubahan": item.waktu_perubahan,
        })

    return {
        "id_naskah": str(naskah.id),
        "judul_naskah": naskah.judul,
        "status_saat_ini": naskah.status,
        "total_riwayat": len(riwayat_items),
        "riwayat": riwayat_items,
    }


def _run_ai_from_storage(naskah_id: str, filename: str) -> None:
    temp_path = materialize_temp_file("private", "naskah", filename)
    if not temp_path:
        return
    try:
        run_ai_evaluation_background(naskah_id, str(temp_path))
    finally:
        try:
            if temp_path.exists() and str(settings.LOCAL_STORAGE_DIR) not in str(temp_path):
                temp_path.unlink()
        except OSError:
            pass


@router.post("", status_code=status.HTTP_201_CREATED)
async def submit_naskah(
    background_tasks: BackgroundTasks,
    judul: str = Form(...),
    deskripsi: str = Form(...),
    kategori_buku: str = Form(...),
    id_jurusan: int = Form(...),
    kategori_penulis: str = Form(...),
    nama_penulis_utama: Optional[str] = Form(None),
    nomor_identitas_penulis: str = Form(...),
    no_wa_penulis: str = Form(...),
    tipe_penulis: str = Form("tunggal"),
    anggota_penulis_json: str = Form("[]"),
    file_naskah: UploadFile = File(...),
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """
    FR-03 & FR-04: Pengajuan Naskah Baru oleh Penulis (beserta Co-Author tanpa wajib akun)
    dan eksekusi asinkron Modul AI Cek Naskah (NLP Lokal + Logika Fuzzy Sugeno Orde Nol).
    """
    jur = db.query(Jurusan).filter(Jurusan.id == id_jurusan).first()
    if not jur:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Jurusan tidak ditemukan.")

    try:
        raw_members = json.loads(anggota_penulis_json or "[]")
        parsed_members: List[AnggotaPenulisInput] = [AnggotaPenulisInput(**m) for m in raw_members]
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Format anggota tim tidak valid: {exc}")

    count_existing = db.query(Naskah).count()
    kode_referensi = f"PNB-{date.today().year}-{count_existing + 1:03d}"

    saved_filename = await save_upload_file(file_naskah, folder="naskah", prefix=kode_referensi)

    naskah = Naskah(
        kode_referensi=kode_referensi,
        id_penulis=current_user.id,
        id_jurusan=id_jurusan,
        kategori_penulis=kategori_penulis,
        nomor_identitas_penulis=nomor_identitas_penulis,
        no_wa_penulis=no_wa_penulis,
        tipe_penulis=tipe_penulis,
        judul=judul,
        kategori_buku=kategori_buku,
        deskripsi=deskripsi,
        file_naskah_mentah=saved_filename,
        status=StatusNaskah.MENUNGGU_PENGECEKAN_AWAL,
        sinopsis=deskripsi,
        ai_catatan="Evaluasi otomatis AI sedang berjalan di latar belakang...",
    )
    db.add(naskah)
    db.flush()

    clean_primary_name = (nama_penulis_utama or "").strip()
    if clean_primary_name:
        db.add(
            AnggotaPenulis(
                id_naskah=naskah.id,
                nama_anggota=clean_primary_name,
                id_jurusan=id_jurusan,
                kategori_anggota=kategori_penulis,
                nomor_identitas=nomor_identitas_penulis,
                urutan_penulis=1,
            )
        )

    for idx, member in enumerate(parsed_members, start=2):
        db.add(
            AnggotaPenulis(
                id_naskah=naskah.id,
                nama_anggota=member.nama_anggota,
                id_jurusan=member.id_jurusan,
                kategori_anggota=member.kategori_anggota,
                nomor_identitas=member.nomor_identitas,
                urutan_penulis=member.urutan_penulis or idx,
            )
        )

    log_initial_submission(db, naskah, current_user.id)
    db.commit()
    db.refresh(naskah)

    background_tasks.add_task(_run_ai_from_storage, naskah.id, saved_filename)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/approve-mou")
async def approve_and_upload_mou(
    naskah_id: str,
    background_tasks: BackgroundTasks,
    file_mou: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(require_roles("admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-05: Admin menyetujui kelayakan awal; unggah MoU manual atau auto-generate PDF otomatis."""
    naskah = (
        db.query(Naskah)
        .options(
            joinedload(Naskah.penulis_utama),
            joinedload(Naskah.jurusan),
            selectinload(Naskah.anggota_penulis),
        )
        .filter(Naskah.id == naskah_id)
        .first()
    )
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.status != StatusNaskah.MENUNGGU_PENGECEKAN_AWAL:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Persetujuan awal tidak diizinkan pada status '{naskah.status}'.",
        )

    old_mou = naskah.file_mou_admin
    saved_mou = None
    has_manual_mou = file_mou is not None and bool((file_mou.filename or "").strip())

    try:
        if has_manual_mou:
            saved_mou = await save_upload_file(
                file_mou,
                folder="mou",
                prefix=f"MOU_Admin_{naskah.kode_referensi}",
            )
            catatan_status = f"Admin PNB menyetujui skrining awal dan mengunggah template MoU ({saved_mou})."
        else:
            pdf_bytes = generate_mou_pdf_bytes(naskah)
            saved_mou = save_bytes_file(
                pdf_bytes,
                ext=".pdf",
                folder="mou",
                prefix=f"MOU_Auto_{naskah.kode_referensi}",
            )
            catatan_status = (
                f"Admin PNB menyetujui skrining awal dan menerbitkan template MoU otomatis ({saved_mou}). "
                "Silakan unduh, tanda tangani, lalu unggah kembali bersama bukti pembayaran."
            )

        naskah.file_mou_admin = saved_mou
        transition_naskah_status(
            db,
            naskah,
            StatusNaskah.MENUNGGU_MOU_PENULIS,
            current_user.id,
            catatan_status,
            actor_role=current_user.role,
        )
        db.commit()
        db.refresh(naskah)
    except Exception:
        db.rollback()
        if saved_mou:
            delete_stored_file("private", "mou", saved_mou)
        raise

    if old_mou and old_mou != saved_mou:
        delete_stored_file("private", "mou", old_mou)

    _notify_author_status_change(
        background_tasks=background_tasks,
        naskah=naskah,
        actor_user=current_user,
        status_baru=StatusNaskah.MENUNGGU_MOU_PENULIS,
        catatan=catatan_status,
    )

    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/request-initial-revision")
def request_initial_revision(
    naskah_id: str,
    payload: RevisiNoteRequest,
    current_user: User = Depends(require_roles("admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-05: Admin PNB meminta perbaikan kelayakan awal & menyimpan catatan ke naskah."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    catatan = payload.catatan_revisi.strip()
    naskah.catatan_penolakan = catatan

    audit = RiwayatStatusNaskah(
        id_naskah=naskah.id,
        status_sebelumnya=naskah.status,
        status_baru=naskah.status,
        diubah_oleh=current_user.id,
        keterangan=f"Admin PNB meminta perbaikan berkas awal: {catatan}",
    )
    db.add(audit)
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/reupload-initial")
async def reupload_initial_naskah(
    naskah_id: str,
    background_tasks: BackgroundTasks,
    file_naskah: UploadFile = File(...),
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """FR-05: Penulis mengunggah ulang file naskah mentah setelah memperbaiki catatan Admin."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    saved_filename = await save_upload_file(
        file_naskah,
        folder="naskah",
        prefix=naskah.kode_referensi,
        overwrite_existing=naskah.file_naskah_mentah,
    )
    naskah.file_naskah_mentah = saved_filename
    naskah.catatan_penolakan = None
    naskah.ai_catatan = "Evaluasi ulang otomatis AI sedang berjalan setelah perbaikan berkas..."

    audit = RiwayatStatusNaskah(
        id_naskah=naskah.id,
        status_sebelumnya=naskah.status,
        status_baru=naskah.status,
        diubah_oleh=current_user.id,
        keterangan=f"Penulis mengunggah ulang berkas naskah perbaikan ({saved_filename}).",
    )
    db.add(audit)
    db.commit()
    db.refresh(naskah)

    background_tasks.add_task(_run_ai_from_storage, naskah.id, saved_filename)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/upload-mou-signed")
async def upload_signed_mou(
    naskah_id: str,
    file_mou_ttd: UploadFile = File(...),
    file_bukti_bayar: Optional[UploadFile] = File(default=None),
    catatan_rekening_pengirim: Optional[str] = Form(default=None),
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """FR-06: Penulis mengunggah MoU bertanda tangan, bukti bayar, & catatan rekening pengirim."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    if naskah.status not in (
        StatusNaskah.MENUNGGU_MOU_PENULIS,
        StatusNaskah.MENUNGGU_VERIFIKASI_MOU_ADMIN,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unggah MoU & bukti pembayaran tidak diizinkan pada status '{naskah.status}'.",
        )

    has_new_receipt = file_bukti_bayar is not None and bool((file_bukti_bayar.filename or "").strip())
    if not has_new_receipt and not naskah.file_bukti_bayar:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bukti pembayaran wajib diunggah bersamaan dengan dokumen MoU bertanda tangan.",
        )

    old_ttd = naskah.file_mou_ttd
    old_receipt = naskah.file_bukti_bayar
    saved_ttd = None
    saved_receipt = None

    try:
        saved_ttd = await save_upload_file(
            file_mou_ttd,
            folder="mou",
            prefix=f"MOU_Signed_{naskah.kode_referensi}",
        )
        naskah.file_mou_ttd = saved_ttd

        if has_new_receipt:
            saved_receipt = await save_upload_file(
                file_bukti_bayar,
                folder="bukti_bayar",
                prefix=f"Bukti_{naskah.kode_referensi}",
            )
            naskah.file_bukti_bayar = saved_receipt

        if catatan_rekening_pengirim is not None:
            cleaned_note = catatan_rekening_pengirim.strip()
            naskah.catatan_rekening_pengirim = cleaned_note or None

        naskah.is_payment_verified = False

        ket_rekening = (
            f" Catatan rekening pengirim: {naskah.catatan_rekening_pengirim}."
            if naskah.catatan_rekening_pengirim
            else ""
        )

        if naskah.status == StatusNaskah.MENUNGGU_MOU_PENULIS:
            transition_naskah_status(
                db,
                naskah,
                StatusNaskah.MENUNGGU_VERIFIKASI_MOU_ADMIN,
                current_user.id,
                (
                    f"Penulis mengunggah MoU bertanda tangan ({saved_ttd}) dan bukti pembayaran "
                    f"({naskah.file_bukti_bayar}).{ket_rekening} Menunggu verifikasi Admin PNB."
                ),
                actor_role=current_user.role,
            )
        else:
            db.add(
                RiwayatStatusNaskah(
                    id_naskah=naskah.id,
                    status_sebelumnya=naskah.status,
                    status_baru=naskah.status,
                    diubah_oleh=current_user.id,
                    keterangan=(
                        f"Penulis memperbarui MoU bertanda tangan ({saved_ttd}) dan bukti pembayaran "
                        f"({naskah.file_bukti_bayar}).{ket_rekening}"
                    ),
                )
            )

        db.commit()
        db.refresh(naskah)
    except Exception:
        db.rollback()
        if saved_ttd:
            delete_stored_file("private", "mou", saved_ttd)
        if saved_receipt:
            delete_stored_file("private", "bukti_bayar", saved_receipt)
        raise

    if old_ttd and old_ttd != saved_ttd:
        delete_stored_file("private", "mou", old_ttd)
    if old_receipt and saved_receipt and old_receipt != saved_receipt:
        delete_stored_file("private", "bukti_bayar", old_receipt)

    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/forward-to-mitra")
def forward_mou_to_mitra(
    naskah_id: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("admin_pnb")),
    db: Session = Depends(get_db),
):
    """Admin PNB memverifikasi MoU ttd & bukti bayar lalu meneruskan naskah ke Mitra."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    kurang = []
    if not naskah.file_mou_ttd:
        kurang.append("dokumen MoU bertanda tangan")
    if not naskah.file_bukti_bayar:
        kurang.append("bukti pembayaran")
    if kurang:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Naskah belum bisa diteruskan ke mitra. Belum diunggah: {' dan '.join(kurang)}.",
        )

    naskah.is_payment_verified = True
    catatan_status = (
        "Admin PNB memverifikasi MoU bertanda tangan serta bukti pembayaran, "
        "lalu meneruskan naskah ke antrean produksi."
    )
    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW,
        current_user.id,
        catatan_status,
        actor_role=current_user.role,
    )
    db.commit()
    db.refresh(naskah)

    _notify_author_status_change(
        background_tasks=background_tasks,
        naskah=naskah,
        actor_user=current_user,
        status_baru=StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW,
        catatan=catatan_status,
    )

    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/upload-draft")
async def upload_draft_production(
    naskah_id: str,
    background_tasks: BackgroundTasks,
    file_draft_layout: UploadFile = File(...),
    file_draft_cover: UploadFile = File(...),
    current_user: User = Depends(require_roles("mitra")),
    db: Session = Depends(get_db),
):
    """
    FR-07, FR-08, FR-09: Mitra mengunggah Draft Layout & Draft Cover.
    - Menimpa berkas lama bila merupakan perbaikan revisi (efisiensi penyimpanan FR-09).
    - Mengubah status menjadi 'Menunggu Feedback Penulis'.
    - Mengirim email notifikasi white-label atas nama PNB Press (FR-08).
    """
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    layout_name = await save_upload_file(
        file_draft_layout,
        folder="draft",
        prefix=f"Draft_Layout_{naskah.kode_referensi}",
        overwrite_existing=naskah.file_draft_layout,
    )
    cover_name = await save_upload_file(
        file_draft_cover,
        folder="draft",
        prefix=f"Draft_Cover_{naskah.kode_referensi}",
        overwrite_existing=naskah.file_draft_cover,
    )
    naskah.file_draft_layout = layout_name
    naskah.file_draft_cover = cover_name

    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.MENUNGGU_FEEDBACK_PENULIS,
        current_user.id,
        "Draft layout dan desain sampul telah diunggah untuk ditinjau Penulis.",
        actor_role=current_user.role,
    )
    db.commit()
    db.refresh(naskah)

    if naskah.penulis_utama and naskah.penulis_utama.email:
        background_tasks.add_task(
            send_white_label_draft_notification,
            naskah.penulis_utama.email,
            naskah.penulis_utama.nama,
            naskah.kode_referensi,
            naskah.judul,
        )

    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/request-revision")
def request_revision(
    naskah_id: str,
    payload: RevisiNoteRequest,
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """FR-09: Penulis mengajukan catatan revisi draft."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    next_rev = len(naskah.revisi_naskah) + 1
    rev = RevisiNaskah(
        id_naskah=naskah.id,
        id_pengirim=current_user.id,
        catatan_revisi=payload.catatan_revisi.strip(),
        revisi_ke=next_rev,
    )
    db.add(rev)

    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.REVISI_DRAFT,
        current_user.id,
        f"Penulis mengajukan Revisi #{next_rev}: {payload.catatan_revisi.strip()}",
        actor_role=current_user.role,
    )
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/acc-draft")
def acc_draft(
    naskah_id: str,
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """FR-09: ACC Draft langsung ke Proses Pengajuan ISBN bila pembayaran sudah diverifikasi Admin."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    if naskah.is_payment_verified:
        target_status = StatusNaskah.PROSES_PENGAJUAN_ISBN
        catatan = (
            "Penulis menyetujui (ACC) finalisasi draft layout & cover. "
            "Pembayaran telah diverifikasi di tahap MoU sehingga langsung masuk Proses Pengajuan ISBN."
        )
    else:
        target_status = StatusNaskah.MENUNGGU_PEMBAYARAN_ADMINISTRASI
        catatan = (
            "Penulis menyetujui (ACC) finalisasi draft layout & cover. "
            "Menunggu verifikasi pembayaran administrasi."
        )

    transition_naskah_status(
        db,
        naskah,
        target_status,
        current_user.id,
        catatan,
        actor_role=current_user.role,
    )
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/upload-payment")
async def upload_payment_receipt(
    naskah_id: str,
    file_bukti_bayar: UploadFile = File(...),
    catatan_rekening_pengirim: Optional[str] = Form(default=None),
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """FR-10: Unggah/perbarui bukti transfer pembayaran administrasi secara terpisah."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    saved_receipt = await save_upload_file(
        file_bukti_bayar,
        folder="bukti_bayar",
        prefix=f"Bukti_{naskah.kode_referensi}",
        overwrite_existing=naskah.file_bukti_bayar,
    )
    naskah.file_bukti_bayar = saved_receipt
    if catatan_rekening_pengirim is not None:
        cleaned_note = catatan_rekening_pengirim.strip()
        naskah.catatan_rekening_pengirim = cleaned_note or None
    naskah.is_payment_verified = False
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/validate-payment")
def validate_payment_and_publish(
    naskah_id: str,
    payload: ValidatePaymentRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-10 & FR-11: Admin PNB memvalidasi pembayaran -> 'Proses Pengajuan ISBN' (+ opsi tayang Pra-ISBN)."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    naskah.is_payment_verified = True
    naskah.is_published = payload.is_published
    catatan_status = payload.catatan or (
        "Pembayaran administrasi valid. Buku ditayangkan ke Katalog Pra-ISBN."
        if payload.is_published
        else "Pembayaran administrasi valid. Masuk tahap pengajuan ISBN."
    )

    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.PROSES_PENGAJUAN_ISBN,
        current_user.id,
        catatan_status,
        actor_role=current_user.role,
    )
    db.commit()
    db.refresh(naskah)

    _notify_author_status_change(
        background_tasks=background_tasks,
        naskah=naskah,
        actor_user=current_user,
        status_baru=StatusNaskah.PROSES_PENGAJUAN_ISBN,
        catatan=catatan_status,
    )

    return _serialize_naskah(naskah, current_user.role)


@router.put("/{naskah_id}/catalog")
def update_catalog_details(
    naskah_id: str,
    payload: CatalogUpdateRequest,
    current_user: User = Depends(require_roles("admin_pnb", "mitra")),
    db: Session = Depends(get_db),
):
    """FR-11: Admin PNB atau Mitra melengkapi Cover Final, Harga, Sinopsis & status tayang katalog."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    if payload.file_cover_final is not None:
        naskah.file_cover_final = payload.file_cover_final
    if payload.sinopsis is not None:
        naskah.sinopsis = payload.sinopsis
    if payload.harga is not None:
        naskah.harga = payload.harga
    if payload.is_published is not None:
        naskah.is_published = payload.is_published

    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/input-isbn")
def input_final_isbn(
    naskah_id: str,
    payload: IsbnInputRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("mitra")),
    db: Session = Depends(get_db),
):
    """FR-12: Mitra menginput nomor ISBN resmi Perpusnas RI -> status 'Selesai / Siap Terbit'."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    naskah.isbn = payload.isbn.strip()
    naskah.is_published = True
    naskah.tanggal_terbit = date.today()
    catatan_status = f"Nomor ISBN resmi Perpusnas RI ({naskah.isbn}) telah direkam. Buku siap terbit."

    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.SELESAI_SIAP_TERBIT,
        current_user.id,
        catatan_status,
        actor_role=current_user.role,
    )
    db.commit()
    db.refresh(naskah)

    _notify_author_status_change(
        background_tasks=background_tasks,
        naskah=naskah,
        actor_user=current_user,
        status_baru=StatusNaskah.SELESAI_SIAP_TERBIT,
        catatan=catatan_status,
    )

    return _serialize_naskah(naskah, current_user.role)


@router.delete("/{naskah_id}")
def delete_naskah(
    naskah_id: str,
    current_user: User = Depends(require_roles("admin_pnb")),
    db: Session = Depends(get_db),
):
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=404, detail="Naskah tidak ditemukan.")

    if getattr(naskah, "is_published", False):
        raise HTTPException(
            status_code=400,
            detail="Naskah yang sudah terbit tidak dapat dihapus.",
        )

    db.delete(naskah)
    db.commit()
    return {
        "status": "success",
        "message": "Naskah berhasil dihapus.",
        "deleted_id": naskah_id,
    }