import json
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.database import get_db
from ..core.security import get_current_user, require_roles
from ..models.models import AnggotaPenulis, Jurusan, Naskah, RevisiNaskah, User
from ..schemas.naskah import (
    AnggotaPenulisInput,
    CatalogUpdateRequest,
    IsbnInputRequest,
    NaskahOut,
    RevisiNoteRequest,
    ValidatePaymentRequest,
)
from ..services.ai_engine import run_ai_evaluation_background
from ..services.email_service import send_white_label_draft_notification
from ..services.state_machine import StatusNaskah, log_initial_submission, transition_naskah_status
from ..services.storage_service import save_upload_file

router = APIRouter(prefix="/naskah", tags=["Alur 8 Status Penerbitan (FR-03 s/d FR-12)"])


def _serialize_naskah(n: Naskah, viewer_role: str) -> dict:
    """Serialisasi naskah; sembunyikan identitas Mitra jika dilihat oleh Penulis (White-Label FR-08)."""
    riwayat = []
    for log in n.riwayat_status_naskah:
        actor_name = log.aktor.nama if log.aktor else "Sistem"
        actor_role = log.aktor.role if log.aktor else ""
        keterangan_text = log.keterangan or ""
        if viewer_role == "penulis":
            if actor_role == "mitra" or "mitra" in actor_name.lower() or "deepublish" in actor_name.lower():
                actor_name = "Tim Produksi PNB Press"
            keterangan_text = (
                keterangan_text.replace("Mitra Deepublish", "Tim Produksi PNB Press")
                .replace("Deepublish", "Tim Produksi PNB Press")
                .replace("Mitra", "Tim Produksi PNB Press")
            )

        riwayat.append({
            "id": log.id,
            "status_sebelumnya": log.status_sebelumnya,
            "status_baru": log.status_baru,
            "diubah_oleh": actor_name,
            "keterangan": keterangan_text,
            "waktu_perubahan": log.waktu_perubahan,
        })

    return {
        "id": n.id,
        "kode_referensi": n.kode_referensi,
        "id_penulis": n.id_penulis,
        "nama_penulis_utama": n.penulis_utama.nama if n.penulis_utama else "Penulis PNB",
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
        "catatan_penolakan": n.catatan_penolakan,
        "file_cover_final": n.file_cover_final,
        "sinopsis": n.sinopsis,
        "harga": float(n.harga or 85000),
        "isbn": n.isbn,
        "is_published": n.is_published,
        "tanggal_terbit": n.tanggal_terbit,
        "created_at": n.created_at,
        "updated_at": n.updated_at,
        "anggota_penulis": n.anggota_penulis,
        "revisi_naskah": n.revisi_naskah,
        "riwayat_status_naskah": riwayat,
    }


@router.get("")
def list_naskah(
    status_filter: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Ambil daftar naskah sesuai RBAC: Penulis melihat naskahnya sendiri; Admin/Mitra/Direktur melihat keseluruhan."""
    query = db.query(Naskah)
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


@router.post("", status_code=status.HTTP_201_CREATED)
async def submit_naskah(
    background_tasks: BackgroundTasks,
    judul: str = Form(...),
    deskripsi: str = Form(...),
    kategori_buku: str = Form(...),
    id_jurusan: int = Form(...),
    kategori_penulis: str = Form(...),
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

    # Jadwalkan Modul AI (NLP + Fuzzy Sugeno) secara asinkron (PRD Sec 5.4)
    stored_path = str(settings.LOCAL_STORAGE_DIR / "private" / "naskah" / saved_filename)
    background_tasks.add_task(run_ai_evaluation_background, naskah.id, stored_path)

    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/approve-mou")
async def approve_and_upload_mou(
    naskah_id: str,
    file_mou: UploadFile = File(...),
    current_user: User = Depends(require_roles("admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-05: Admin menyetujui kelayakan awal (setelah review hasil AI) & unggah MoU resmi."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    saved_mou = await save_upload_file(file_mou, folder="mou", prefix=f"MOU_Admin_{naskah.kode_referensi}")
    naskah.file_mou_admin = saved_mou
    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.MENUNGGU_MOU_PENULIS,
        current_user.id,
        f"Admin PNB menyetujui skrining awal dan mengunggah template MoU ({saved_mou}).",
    )
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/upload-mou-signed")
async def upload_signed_mou(
    naskah_id: str,
    file_mou_ttd: UploadFile = File(...),
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """FR-06: Penulis mengunggah MoU yang telah ditandatangani (basah/TTE)."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    saved_ttd = await save_upload_file(file_mou_ttd, folder="mou", prefix=f"MOU_Signed_{naskah.kode_referensi}")
    naskah.file_mou_ttd = saved_ttd
    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW,
        current_user.id,
        f"Penulis mengunggah MoU bertanda tangan ({saved_ttd}). Masuk antrean produksi.",
    )
    db.commit()
    db.refresh(naskah)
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
    """FR-09: Penulis menyetujui (ACC) draft -> status 'Menunggu Pembayaran Administrasi'."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.MENUNGGU_PEMBAYARAN_ADMINISTRASI,
        current_user.id,
        "Penulis menyetujui (ACC) finalisasi draft layout & cover.",
    )
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/upload-payment")
async def upload_payment_receipt(
    naskah_id: str,
    file_bukti_bayar: UploadFile = File(...),
    current_user: User = Depends(require_roles("penulis")),
    db: Session = Depends(get_db),
):
    """FR-10: Penulis mengunggah bukti transfer pembayaran administrasi."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")
    if naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan pemilik naskah.")

    saved_receipt = await save_upload_file(file_bukti_bayar, folder="bukti_bayar", prefix=f"Bukti_{naskah.kode_referensi}")
    naskah.file_bukti_bayar = saved_receipt
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)


@router.post("/{naskah_id}/validate-payment")
def validate_payment_and_publish(
    naskah_id: str,
    payload: ValidatePaymentRequest,
    current_user: User = Depends(require_roles("admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-10 & FR-11: Admin PNB memvalidasi pembayaran -> 'Proses Pengajuan ISBN' (+ opsi tayang Pra-ISBN)."""
    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    naskah.is_published = payload.is_published
    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.PROSES_PENGAJUAN_ISBN,
        current_user.id,
        payload.catatan or (
            "Pembayaran administrasi valid. Buku ditayangkan ke Katalog Pra-ISBN."
            if payload.is_published
            else "Pembayaran administrasi valid. Masuk tahap pengajuan ISBN."
        ),
    )
    db.commit()
    db.refresh(naskah)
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
    transition_naskah_status(
        db,
        naskah,
        StatusNaskah.SELESAI_SIAP_TERBIT,
        current_user.id,
        f"Nomor ISBN resmi Perpusnas RI ({naskah.isbn}) telah direkam. Buku siap terbit.",
    )
    db.commit()
    db.refresh(naskah)
    return _serialize_naskah(naskah, current_user.role)
