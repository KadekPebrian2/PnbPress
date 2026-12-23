from typing import Optional
from urllib.parse import quote
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload, selectinload

from ..core.config import settings
from ..core.database import get_db
from ..models.models import Jurusan, Naskah

router = APIRouter(tags=["Publik & Master Data (FR-11, FR-12, FR-13)"])


@router.get("/jurusan")
def list_jurusan(db: Session = Depends(get_db)):
    """Daftar 8 Jurusan Politeknik Negeri Bali + Umum/Eksternal (PRD 5.2.2)."""
    rows = db.query(Jurusan).order_by(Jurusan.id.asc()).all()
    return [{"id": j.id, "kode": j.kode, "nama": j.nama} for j in rows]


@router.get("/katalog")
def list_public_katalog(
    kategori: Optional[str] = Query(default=None),
    id_jurusan: Optional[int] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    """
    FR-11, FR-12, FR-13: Katalog Buku Publik (Tanpa Login).
    Menampilkan buku yang berstatus tayang (is_published=True) atau Selesai/Siap Terbit,
    lengkap dengan tautan otomatis 'Beli via WA'.
    """
    query = (
        db.query(Naskah)
        .options(
            joinedload(Naskah.penulis_utama),
            joinedload(Naskah.jurusan),
            selectinload(Naskah.anggota_penulis),
        )
        .filter(
            (Naskah.is_published == True) | (Naskah.status == "Selesai / Siap Terbit")  # noqa: E712
        )
    )

    if kategori and kategori != "Semua Kategori":
        query = query.filter(Naskah.kategori_buku == kategori)
    if id_jurusan:
        query = query.filter(Naskah.id_jurusan == id_jurusan)

    books = query.order_by(Naskah.updated_at.desc()).all()

    results = []
    search_lower = q.strip().lower() if q else None
    for b in books:
        primary_entry = next(
            (a for a in (b.anggota_penulis or []) if getattr(a, "urutan_penulis", 2) == 1),
            None,
        )
        penulis_nama = (
            primary_entry.nama_anggota
            if primary_entry and getattr(primary_entry, "nama_anggota", None)
            else (b.penulis_utama.nama if b.penulis_utama else "Penulis PNB")
        )
        jurusan_nama = b.jurusan.nama if b.jurusan else "Umum"

        if search_lower:
            haystack = f"{b.judul} {penulis_nama} {b.kode_referensi} {b.isbn or ''}".lower()
            if search_lower not in haystack:
                continue

        harga_val = float(b.harga or 85000)
        wa_msg = (
            f'Halo PNB Press, saya tertarik membeli buku "{b.judul}" '
            f"dengan Kode Referensi: {b.kode_referensi} "
            f"{f'(ISBN: {b.isbn}) ' if b.isbn else ''}"
            f"seharga Rp {int(harga_val):,}".replace(",", ".")
            + ". Mohon informasi ketersediaan stok dan cara pemesanannya."
        )
        wa_link = f"https://wa.me/{settings.WHATSAPP_CS_NUMBER}?text={quote(wa_msg)}"

        results.append({
            "id": b.id,
            "kode_referensi": b.kode_referensi,
            "judul": b.judul,
            "kategori_buku": b.kategori_buku,
            "id_jurusan": b.id_jurusan,
            "nama_jurusan": jurusan_nama,
            "nama_penulis_utama": penulis_nama,
            "sinopsis": b.sinopsis or b.deskripsi,
            "harga": harga_val,
            "isbn": b.isbn,
            "status": b.status,
            "is_published": b.is_published,
            "file_cover_final": b.file_cover_final,
            "tanggal_terbit": b.tanggal_terbit.isoformat() if b.tanggal_terbit else None,
            "whatsapp_buy_link": wa_link,
        })

    return {"total": len(results), "items": results}
