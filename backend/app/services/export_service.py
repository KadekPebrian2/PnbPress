import csv
import io
from typing import List
from ..models.models import Naskah


def _rows_for_export(items: List[Naskah]) -> List[List[str]]:
    rows = []
    for m in items:
        penulis_nama = m.penulis_utama.nama if m.penulis_utama else "-"
        jurusan_nama = m.jurusan.nama if m.jurusan else "Umum"
        rows.append([
            m.kode_referensi,
            m.judul,
            m.kategori_buku,
            jurusan_nama,
            penulis_nama,
            m.kategori_penulis,
            m.status,
            m.isbn or "-",
            str(float(m.harga or 85000)),
            m.tanggal_terbit.isoformat() if m.tanggal_terbit else "-",
        ])
    return rows


HEADERS = [
    "Kode Ref",
    "Judul Buku",
    "Kategori",
    "Jurusan",
    "Penulis Utama",
    "Kategori Penulis",
    "Status Alur",
    "ISBN",
    "Harga (Rp)",
    "Tanggal Terbit",
]


def generate_csv_bytes(items: List[Naskah]) -> bytes:
    """Ekspor rekapitulasi laporan penerbitan ke CSV UTF-8 BOM (kompatibel Excel)."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(HEADERS)
    writer.writerows(_rows_for_export(items))
    return ("\ufeff" + buf.getvalue()).encode("utf-8")


def generate_xlsx_bytes(items: List[Naskah]) -> bytes:
    """Ekspor rekapitulasi laporan ke Excel (.xlsx) menggunakan openpyxl."""
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font

        wb = Workbook()
        ws = wb.active
        ws.title = "Rekap PNB Press"
        ws.append(HEADERS)
        for cell in ws[1]:
            cell.font = Font(bold=True)
        for row in _rows_for_export(items):
            ws.append(row)

        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()
    except ImportError:
        return generate_csv_bytes(items)


def generate_pdf_bytes(items: List[Naskah]) -> bytes:
    """Ekspor laporan eksekutif ke format PDF menggunakan reportlab."""
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet

        out = io.BytesIO()
        doc = SimpleDocTemplate(out, pagesize=landscape(A4), leftMargin=24, rightMargin=24, topMargin=28, bottomMargin=28)
        styles = getSampleStyleSheet()

        elements = [
            Paragraph("Rekapitulasi Laporan Penerbitan PNB Press — Politeknik Negeri Bali", styles["Title"]),
            Spacer(1, 12),
        ]

        data = [HEADERS[:8]] + [r[:8] for r in _rows_for_export(items)]
        table = Table(data, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ]))
        elements.append(table)
        doc.build(elements)
        return out.getvalue()
    except ImportError:
        # Fallback sederhana jika reportlab belum terpasang
        lines = ["REKAPITULASI LAPORAN PNB PRESS\n", " | ".join(HEADERS), "-" * 90]
        for row in _rows_for_export(items):
            lines.append(" | ".join(row))
        return "\n".join(lines).encode("utf-8")
