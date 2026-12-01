from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from ..models.models import Naskah, RiwayatStatusNaskah


class StatusNaskah:
    MENUNGGU_PENGECEKAN_AWAL = "Menunggu Pengecekan Awal"
    MENUNGGU_MOU_PENULIS = "Menunggu MoU Penulis"
    MOU_DITERIMA_MENUNGGU_REVIEW = "MoU Diterima, Menunggu Review"
    MENUNGGU_FEEDBACK_PENULIS = "Menunggu Feedback Penulis"
    REVISI_DRAFT = "Revisi Draft"
    MENUNGGU_PEMBAYARAN_ADMINISTRASI = "Menunggu Pembayaran Administrasi"
    PROSES_PENGAJUAN_ISBN = "Proses Pengajuan ISBN"
    SELESAI_SIAP_TERBIT = "Selesai / Siap Terbit"


# Transisi status yang valid sesuai PRD Section 3.7 (State Machine)
ALLOWED_TRANSITIONS = {
    StatusNaskah.MENUNGGU_PENGECEKAN_AWAL: {StatusNaskah.MENUNGGU_MOU_PENULIS},
    StatusNaskah.MENUNGGU_MOU_PENULIS: {StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW},
    StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW: {StatusNaskah.MENUNGGU_FEEDBACK_PENULIS},
    StatusNaskah.MENUNGGU_FEEDBACK_PENULIS: {
        StatusNaskah.REVISI_DRAFT,
        StatusNaskah.MENUNGGU_PEMBAYARAN_ADMINISTRASI,
        StatusNaskah.MENUNGGU_FEEDBACK_PENULIS,  # Pembaruan draft oleh Mitra
    },
    StatusNaskah.REVISI_DRAFT: {StatusNaskah.MENUNGGU_FEEDBACK_PENULIS},
    StatusNaskah.MENUNGGU_PEMBAYARAN_ADMINISTRASI: {StatusNaskah.PROSES_PENGAJUAN_ISBN},
    StatusNaskah.PROSES_PENGAJUAN_ISBN: {StatusNaskah.SELESAI_SIAP_TERBIT},
    StatusNaskah.SELESAI_SIAP_TERBIT: set(),
}


def transition_naskah_status(
    db: Session,
    naskah: Naskah,
    new_status: str,
    actor_user_id: str,
    keterangan: str,
) -> RiwayatStatusNaskah:
    """Validasi perpindahan status alur 8 tahap dan catat otomatis ke riwayat_status_naskah."""
    current = naskah.status
    allowed = ALLOWED_TRANSITIONS.get(current, set())
    if new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Transisi status tidak valid dari '{current}' ke '{new_status}'.",
        )

    audit = RiwayatStatusNaskah(
        id_naskah=naskah.id,
        status_sebelumnya=current,
        status_baru=new_status,
        diubah_oleh=actor_user_id,
        keterangan=keterangan,
        waktu_perubahan=datetime.now(timezone.utc),
    )
    naskah.status = new_status
    naskah.updated_at = datetime.now(timezone.utc)
    db.add(audit)
    return audit


def log_initial_submission(db: Session, naskah: Naskah, actor_user_id: str) -> RiwayatStatusNaskah:
    """Catat log pertama saat naskah diajukan oleh Penulis."""
    audit = RiwayatStatusNaskah(
        id_naskah=naskah.id,
        status_sebelumnya=None,
        status_baru=StatusNaskah.MENUNGGU_PENGECEKAN_AWAL,
        diubah_oleh=actor_user_id,
        keterangan="Pengajuan naskah baru & inisiasi skrining otomatis AI",
        waktu_perubahan=datetime.now(timezone.utc),
    )
    db.add(audit)
    return audit
