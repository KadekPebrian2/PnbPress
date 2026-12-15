from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.security import require_roles
from ..models.models import Jurusan, Naskah, User
from ..schemas.director import AuthorCategoryDistribution, DirectorDashboardStats, JurusanRankingItem
from ..services.export_service import generate_csv_bytes, generate_pdf_bytes, generate_xlsx_bytes
from ..services.state_machine import StatusNaskah

router = APIRouter(prefix="/director", tags=["Dashboard Eksekutif Direktur (FR-14, FR-15)"])


def _filter_naskah(
    db: Session,
    id_jurusan: Optional[int] = None,
    kategori_penulis: Optional[str] = None,
    tahun: Optional[str] = None,
):
    query = db.query(Naskah)
    if id_jurusan:
        query = query.filter(Naskah.id_jurusan == id_jurusan)
    if kategori_penulis and kategori_penulis != "Semua":
        query = query.filter(Naskah.kategori_penulis == kategori_penulis)

    items = query.order_by(Naskah.created_at.desc()).all()
    if tahun and tahun != "Semua":
        filtered = []
        for m in items:
            ref_date = m.tanggal_terbit.isoformat() if m.tanggal_terbit else (m.created_at.isoformat() if m.created_at else "")
            if ref_date.startswith(tahun):
                filtered.append(m)
        items = filtered
    return items


@router.get("/stats", response_model=DirectorDashboardStats)
def get_director_stats(
    current_user: User = Depends(require_roles("direktur", "admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-14: Statistik utama, proporsi kategori penulis, & pemeringkatan produktivitas 8 jurusan PNB."""
    manuscripts = db.query(Naskah).all()
    jurusan_list = db.query(Jurusan).order_by(Jurusan.id.asc()).all()

    published = [m for m in manuscripts if m.status == StatusNaskah.SELESAI_SIAP_TERBIT or m.is_published]
    running = [m for m in manuscripts if m.status != StatusNaskah.SELESAI_SIAP_TERBIT]

    authors_set = set()
    dist = {"dosen": 0, "mahasiswa": 0, "tendik": 0, "umum": 0}
    for m in manuscripts:
        if m.penulis_utama:
            authors_set.add(m.penulis_utama.nama)
        for ang in m.anggota_penulis:
            authors_set.add(ang.nama_anggota)
        if m.kategori_penulis in dist:
            dist[m.kategori_penulis] += 1

    ranking = []
    for jur in jurusan_list:
        j_items = [m for m in manuscripts if m.id_jurusan == jur.id]
        j_pub = sum(1 for m in j_items if m.status == StatusNaskah.SELESAI_SIAP_TERBIT or m.is_published)
        j_run = sum(1 for m in j_items if m.status != StatusNaskah.SELESAI_SIAP_TERBIT)

        j_authors = set()
        for m in j_items:
            if m.penulis_utama:
                j_authors.add(m.penulis_utama.nama)
            for ang in m.anggota_penulis:
                if ang.id_jurusan == jur.id:
                    j_authors.add(ang.nama_anggota)

        skor = j_pub * 20 + j_run * 5 + len(j_authors) * 10
        ranking.append(
            JurusanRankingItem(
                id=jur.id,
                kode=jur.kode,
                nama=jur.nama,
                total_penulis=len(j_authors),
                total_buku_terbit=j_pub,
                naskah_berjalan=j_run,
                total_naskah=len(j_items),
                skor_produktivitas=skor,
            )
        )

    ranking.sort(key=lambda r: r.skor_produktivitas, reverse=True)
    top_dept = ranking[0].nama if ranking else "Teknologi Informasi"

    return DirectorDashboardStats(
        total_penulis_terbit=len(authors_set),
        total_buku_terbit=len(published),
        total_naskah_berjalan=len(running),
        jurusan_terproduktif=top_dept,
        distribusi_penulis=AuthorCategoryDistribution(**dist),
        peringkat_jurusan=ranking,
    )


@router.get("/report")
def get_director_report(
    id_jurusan: Optional[int] = Query(default=None),
    kategori_penulis: Optional[str] = Query(default=None),
    tahun: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("direktur", "admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-15: Data laporan multidimensi terfilter berdasarkan Jurusan, Status Penulis, & Tahun."""
    items = _filter_naskah(db, id_jurusan=id_jurusan, kategori_penulis=kategori_penulis, tahun=tahun)
    return {
        "total": len(items),
        "items": [
            {
                "id": m.id,
                "kode_referensi": m.kode_referensi,
                "judul": m.judul,
                "jurusan": m.jurusan.nama if m.jurusan else "Umum",
                "penulis": m.penulis_utama.nama if m.penulis_utama else "-",
                "kategori_penulis": m.kategori_penulis,
                "kategori_buku": m.kategori_buku,
                "status": m.status,
                "isbn": m.isbn,
                "harga": float(m.harga or 85000),
                "tanggal_terbit": m.tanggal_terbit.isoformat() if m.tanggal_terbit else None,
            }
            for m in items
        ],
    }


@router.get("/export/csv")
def export_report_csv(
    id_jurusan: Optional[int] = Query(default=None),
    kategori_penulis: Optional[str] = Query(default=None),
    tahun: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("direktur", "admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-15: Ekspor laporan langsung ke format CSV (Excel-ready UTF-8 BOM)."""
    items = _filter_naskah(db, id_jurusan=id_jurusan, kategori_penulis=kategori_penulis, tahun=tahun)
    content = generate_csv_bytes(items)
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="Rekap_PNB_Press.csv"'},
    )


@router.get("/export/xlsx")
def export_report_xlsx(
    id_jurusan: Optional[int] = Query(default=None),
    kategori_penulis: Optional[str] = Query(default=None),
    tahun: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("direktur", "admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-15: Ekspor seluruh data penerbitan langsung ke format Excel (.xlsx)."""
    items = _filter_naskah(db, id_jurusan=id_jurusan, kategori_penulis=kategori_penulis, tahun=tahun)
    content = generate_xlsx_bytes(items, db=db)
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="Rekap_PNB_Press.xlsx"'},
    )


@router.get("/export/pdf")
def export_report_pdf(
    id_jurusan: Optional[int] = Query(default=None),
    kategori_penulis: Optional[str] = Query(default=None),
    tahun: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("direktur", "admin_pnb")),
    db: Session = Depends(get_db),
):
    """FR-15: Ekspor laporan langsung ke format PDF (.pdf)."""
    items = _filter_naskah(db, id_jurusan=id_jurusan, kategori_penulis=kategori_penulis, tahun=tahun)
    content = generate_pdf_bytes(items)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="Rekap_PNB_Press.pdf"'},
    )
