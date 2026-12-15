import csv
import io
from datetime import date, datetime
from decimal import Decimal
from typing import Any, List, Optional
from sqlalchemy.orm import Session
from ..models.models import Jurusan, Naskah


def _format_excel_value(val: Any) -> Any:
    """Konversi tipe data database (Decimal, datetime, Enum, bool, None) agar aman ditulis ke Excel."""
    if val is None:
        return "-"
    if isinstance(val, Decimal):
        return float(val)
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    if hasattr(val, "value"):
        return str(val.value)
    if isinstance(val, bool):
        return "Ya" if val else "Tidak"
    return val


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
            m.status.value if hasattr(m.status, "value") else str(m.status),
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


def generate_xlsx_bytes(items: List[Naskah], db: Optional[Session] = None) -> bytes:
    """FR-15: Ekspor seluruh data penerbitan dari database ke Excel (.xlsx) multi-sheet."""
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

        wb = Workbook()

        title_font = Font(bold=True, size=13, color="1E3A8A")
        header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
        zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=10)
        thin_border = Border(
            left=Side(style="thin", color="CBD5E1"),
            right=Side(style="thin", color="CBD5E1"),
            top=Side(style="thin", color="CBD5E1"),
            bottom=Side(style="thin", color="CBD5E1"),
        )

        def _style_sheet(ws, header_row_idx: int):
            for row in ws.iter_rows(min_row=header_row_idx, max_row=ws.max_row, min_col=1, max_col=ws.max_column):
                for cell in row:
                    cell.border = thin_border
                    if cell.row == header_row_idx:
                        cell.fill = header_fill
                        cell.font = header_font
                        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
                    else:
                        if (cell.row - header_row_idx) % 2 == 0:
                            cell.fill = zebra_fill
                        cell.alignment = Alignment(vertical="top", wrap_text=True)

            for col in ws.columns:
                col_letter = col[0].column_letter
                max_len = 0
                for cell in col:
                    if cell.row >= header_row_idx and cell.value is not None:
                        max_len = max(max_len, len(str(cell.value)))
                ws.column_dimensions[col_letter].width = min(max(max_len + 4, 14), 45)

        # =====================================================================
        # SHEET 1: SEMUA DATA PENERBITAN (Seluruh kolom tabel Naskah + Relasi)
        # =====================================================================
        ws_all = wb.active
        ws_all.title = "Semua Data Penerbitan"

        db_columns = [col.name for col in Naskah.__table__.columns]
        relational_headers = [
            "NAMA JURUSAN",
            "PENULIS UTAMA",
            "EMAIL PENULIS UTAMA",
            "DAFTAR ANGGOTA PENULIS",
        ]
        all_headers = ["NO"] + [col.replace("_", " ").upper() for col in db_columns] + relational_headers

        ws_all.cell(row=1, column=1, value="REKAPITULASI LENGKAP DATA PENERBITAN — PNB PRESS").font = title_font
        ws_all.cell(row=2, column=1, value=f"Total Rekaman Database: {len(items)} Naskah")

        header_row = 4
        ws_all.append([])  # baris 3 kosong
        ws_all.append(all_headers)

        for idx, m in enumerate(items, start=1):
            row_values = [idx]
            for col_name in db_columns:
                row_values.append(_format_excel_value(getattr(m, col_name, None)))

            jurusan_nama = m.jurusan.nama if getattr(m, "jurusan", None) else "Umum"
            penulis_nama = m.penulis_utama.nama if getattr(m, "penulis_utama", None) else "-"
            penulis_email = getattr(m.penulis_utama, "email", "-") if getattr(m, "penulis_utama", None) else "-"
            anggota_list = [
                ang.nama_anggota for ang in getattr(m, "anggota_penulis", []) if getattr(ang, "nama_anggota", None)
            ]
            anggota_str = ", ".join(anggota_list) if anggota_list else "-"

            row_values.extend([jurusan_nama, penulis_nama, penulis_email, anggota_str])
            ws_all.append(row_values)

        _style_sheet(ws_all, header_row)

        # =====================================================================
        # SHEET 2: REKAP PER JURUSAN (Agregasi Database)
        # =====================================================================
        ws_jurusan = wb.create_sheet(title="Rekap Per Jurusan")
        ws_jurusan.cell(row=1, column=1, value="REKAPITULASI PRODUKTIVITAS PENERBITAN PER JURUSAN").font = title_font
        ws_jurusan.append([])
        ws_jurusan.append([
            "No",
            "Kode Jurusan",
            "Nama Jurusan",
            "Total Penulis",
            "Buku Terbit",
            "Naskah Berjalan",
            "Total Naskah",
        ])

        if db is not None:
            jurusan_list = db.query(Jurusan).order_by(Jurusan.id.asc()).all()
        else:
            seen_jurusan = {}
            for m in items:
                if getattr(m, "jurusan", None):
                    seen_jurusan[m.jurusan.id] = m.jurusan
            jurusan_list = list(seen_jurusan.values())

        for idx, jur in enumerate(jurusan_list, start=1):
            j_items = [m for m in items if m.id_jurusan == jur.id]
            j_pub = sum(
                1
                for m in j_items
                if (m.status.value if hasattr(m.status, "value") else str(m.status)) == "SELESAI_SIAP_TERBIT"
                or bool(getattr(m, "is_published", False))
            )
            j_run = len(j_items) - j_pub

            j_authors = set()
            for m in j_items:
                if getattr(m, "penulis_utama", None):
                    j_authors.add(m.penulis_utama.nama)
                for ang in getattr(m, "anggota_penulis", []):
                    if ang.id_jurusan == jur.id:
                        j_authors.add(ang.nama_anggota)

            ws_jurusan.append([idx, jur.kode, jur.nama, len(j_authors), j_pub, j_run, len(j_items)])

        _style_sheet(ws_jurusan, 3)

        # =====================================================================
        # SHEET 3: DATA PENULIS & ANGGOTA
        # =====================================================================
        ws_authors = wb.create_sheet(title="Data Penulis & Anggota")
        ws_authors.cell(row=1, column=1, value="DAFTAR PENULIS UTAMA & ANGGOTA PENULIS").font = title_font
        ws_authors.append([])
        ws_authors.append(["No", "Kode Referensi", "Judul Naskah", "Peran", "Nama Penulis", "Kategori Penulis"])

        seq = 1
        for m in items:
            if getattr(m, "penulis_utama", None):
                ws_authors.append([
                    seq,
                    m.kode_referensi or "-",
                    m.judul or "-",
                    "Penulis Utama",
                    m.penulis_utama.nama,
                    m.kategori_penulis or "-",
                ])
                seq += 1

            for ang in getattr(m, "anggota_penulis", []):
                ws_authors.append([
                    seq,
                    m.kode_referensi or "-",
                    m.judul or "-",
                    "Anggota Penulis",
                    ang.nama_anggota,
                    m.kategori_penulis or "-",
                ])
                seq += 1

        _style_sheet(ws_authors, 3)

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
        lines = ["REKAPITULASI LAPORAN PNB PRESS\n", " | ".join(HEADERS), "-" * 90]
        for row in _rows_for_export(items):
            lines.append(" | ".join(row))
        return "\n".join(lines).encode("utf-8")