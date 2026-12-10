from datetime import datetime, timezone
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from ..models.models import Naskah, RiwayatStatusNaskah


class StatusNaskah:
    MENUNGGU_PENGECEKAN_AWAL = "Menunggu Pengecekan Awal"
    MENUNGGU_MOU_PENULIS = "Menunggu MoU Penulis"
    MENUNGGU_VERIFIKASI_MOU_ADMIN = "Menunggu Verifikasi MoU Admin"
    MOU_DITERIMA_MENUNGGU_REVIEW = "MoU Diterima, Menunggu Review"
    MENUNGGU_FEEDBACK_PENULIS = "Menunggu Feedback Penulis"
    REVISI_DRAFT = "Revisi Draft"
    MENUNGGU_PEMBAYARAN_ADMINISTRASI = "Menunggu Pembayaran Administrasi"
    PROSES_PENGAJUAN_ISBN = "Proses Pengajuan ISBN"
    SELESAI_SIAP_TERBIT = "Selesai / Siap Terbit"


# Transisi status yang valid sesuai PRD + verifikasi MoU Admin sebelum ke Mitra
ALLOWED_TRANSITIONS = {
    StatusNaskah.MENUNGGU_PENGECEKAN_AWAL: {StatusNaskah.MENUNGGU_MOU_PENULIS},
    StatusNaskah.MENUNGGU_MOU_PENULIS: {StatusNaskah.MENUNGGU_VERIFIKASI_MOU_ADMIN},
    StatusNaskah.MENUNGGU_VERIFIKASI_MOU_ADMIN: {
        StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW,
        StatusNaskah.MENUNGGU_MOU_PENULIS,
    },
    StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW: {StatusNaskah.MENUNGGU_FEEDBACK_PENULIS},
    StatusNaskah.MENUNGGU_FEEDBACK_PENULIS: {
        StatusNaskah.REVISI_DRAFT,
        StatusNaskah.MENUNGGU_PEMBAYARAN_ADMINISTRASI,
        StatusNaskah.Menunggu_FEEDBACK_PENULIS if hasattr(StatusNaskah, "Menunggu_FEEDBACK_PENULIS") else StatusNaskah.MENUNGGU_FEEDBACK_PENULIS,
    },
    StatusNaskah.REVISI_DRAFT: {StatusNaskah.MENUNGGU_FEEDBACK_PENULIS},
    StatusNaskah.MENUNGGU_PEMBAYARAN_ADMINISTRASI: {StatusNaskah.PROSES_PENGAJUAN_ISBN},
    StatusNaskah.PROSES_PENGAJUAN_ISBN: {StatusNaskah.SELESAI_SIAP_TERBIT},
    StatusNaskah.SELESAI_SIAP_TERBIT: set(),
}

# Peran yang berwenang melakukan transisi ke status tujuan
ALLOWED_ROLES_FOR_TARGET = {
    StatusNaskah.MENUNGGU_MOU_PENULIS: {"admin_pnb"},
    StatusNaskah.MENUNGGU_VERIFIKASI_MOU_ADMIN: {"penulis"},
    StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW: {"admin_pnb"},
    StatusNaskah.MENUNGGU_FEEDBACK_PENULIS: {"mitra", "admin_pnb"},
    StatusNaskah.REVISI_DRAFT: {"penulis"},
    StatusNaskah.MENUNGGU_PEMBAYARAN_ADMINISTRASI: {"penulis", "admin_pnb"},
    StatusNaskah.PROSES_PENGAJUAN_ISBN: {"admin_pnb"},
    StatusNaskah.SELESAI_SIAP_TERBIT: {"mitra", "admin_pnb"},
}


def transition_naskah_status(
    db: Session,
    naskah: Naskah,
    new_status: str,
    actor_user_id: str,
    keterangan: str,
    actor_role: Optional[str] = None,
) -> RiwayatStatusNaskah:
    """Validasi perpindahan status alur 8 tahap, cek peran, dan catat otomatis ke riwayat_status_naskah."""
    current = naskah.status
    allowed = ALLOWED_TRANSITIONS.get(current, set())
    if new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Transisi status tidak valid dari '{current}' ke '{new_status}'.",
        )

    if actor_role:
        allowed_roles = ALLOWED_ROLES_FOR_TARGET.get(new_status, set())
        if allowed_roles and actor_role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Peran '{actor_role}' tidak berwenang mengubah status ke '{new_status}'.",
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