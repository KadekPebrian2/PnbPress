from datetime import datetime, timedelta, timezone
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..models.models import Naskah

_BULAN_ID = [
    "",
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
]


def _esc(value: object) -> str:
    return escape(str(value if value not in (None, "") else "-"))


def _tanggal_indonesia() -> str:
    wita = datetime.now(timezone(timedelta(hours=8)))
    return f"{wita.day} {_BULAN_ID[wita.month]} {wita.year}"


def generate_mou_pdf_bytes(naskah: Naskah) -> bytes:
    """Buat dokumen PDF Template MoU otomatis dari data naskah menggunakan ReportLab."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=1.8 * cm,
        bottomMargin=1.8 * cm,
        title=f"MoU Penerbitan - {naskah.kode_referensi}",
    )

    styles = getSampleStyleSheet()
    style_kop_judul = ParagraphStyle(
        "KopJudul",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15,
        textColor=colors.HexColor("#0f2b5b"),
        alignment=TA_CENTER,
        spaceAfter=2,
    )
    style_kop_sub = ParagraphStyle(
        "KopSub",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#475569"),
        alignment=TA_CENTER,
        spaceAfter=8,
    )
    style_judul = ParagraphStyle(
        "JudulMoU",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12.5,
        textColor=colors.HexColor("#0f172a"),
        alignment=TA_CENTER,
        spaceBefore=6,
        spaceAfter=2,
    )
    style_nomor = ParagraphStyle(
        "NomorMoU",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#334155"),
        alignment=TA_CENTER,
        spaceAfter=14,
    )
    style_body = ParagraphStyle(
        "BodyMoU",
        parent=styles["Normal"],
        fontSize=10,
        leading=14.5,
        alignment=TA_JUSTIFY,
        spaceAfter=8,
    )
    style_sub = ParagraphStyle(
        "SubJudulMoU",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=10,
        textColor=colors.HexColor("#0f2b5b"),
        spaceBefore=8,
        spaceAfter=4,
    )
    style_cell = ParagraphStyle(
        "CellMoU",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
    )
    style_ttd = ParagraphStyle(
        "TtdMoU",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        alignment=TA_CENTER,
    )

    nama_penulis = naskah.penulis_utama.nama if naskah.penulis_utama else "Penulis PNB"
    email_penulis = naskah.penulis_utama.email if naskah.penulis_utama else "-"
    nama_jurusan = naskah.jurusan.nama if naskah.jurusan else "Umum / Eksternal"
    tanggal_str = _tanggal_indonesia()
    nomor_surat = f"MoU/{naskah.kode_referensi}"

    story = [
        Paragraph("PNB PRESS", style_kop_judul),
        Paragraph(
            "Unit Penerbitan Politeknik Negeri Bali<br/>"
            "Gedung P3M, Kampus Bukit Jimbaran, Kuta Selatan, Badung, Bali - 80364 | press@pnb.ac.id",
            style_kop_sub,
        ),
        HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#0f2b5b"), spaceAfter=10),
        Paragraph("SURAT PERJANJIAN KERJASAMA PENERBITAN BUKU (MoU)", style_judul),
        Paragraph(f"Nomor: {_esc(nomor_surat)}", style_nomor),
        Paragraph(
            f"Pada hari ini, tanggal <b>{_esc(tanggal_str)}</b>, dibuat dan disepakati "
            "perjanjian kerjasama penerbitan buku antara:",
            style_body,
        ),
        Paragraph("1. Pihak Pertama (Penerbit)", style_sub),
        Paragraph(
            "<b>PNB Press — Politeknik Negeri Bali</b>, berkedudukan di Gedung P3M, Kampus Bukit Jimbaran, "
            "selanjutnya disebut sebagai <b>Penerbit</b>.",
            style_body,
        ),
        Paragraph("2. Pihak Kedua (Penulis Utama / Koresponden)", style_sub),
    ]

    identitas_rows = [
        [Paragraph("<b>Nama Lengkap</b>", style_cell), Paragraph(":", style_cell), Paragraph(_esc(nama_penulis), style_cell)],
        [Paragraph("<b>Kategori / Jurusan</b>", style_cell), Paragraph(":", style_cell), Paragraph(f"{_esc(naskah.kategori_penulis)} / {_esc(nama_jurusan)}", style_cell)],
        [Paragraph("<b>NIP / NIM / NIK</b>", style_cell), Paragraph(":", style_cell), Paragraph(_esc(naskah.nomor_identitas_penulis), style_cell)],
        [Paragraph("<b>Email / No. WhatsApp</b>", style_cell), Paragraph(":", style_cell), Paragraph(f"{_esc(email_penulis)} / {_esc(naskah.no_wa_penulis)}", style_cell)],
    ]
    tbl_penulis = Table(identitas_rows, colWidths=[4.6 * cm, 0.5 * cm, 11.9 * cm])
    tbl_penulis.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ("TOPPADDING", (0, 0), (-1, -1), 2),
        ])
    )
    story.append(tbl_penulis)
    story.append(Spacer(1, 6))

    if naskah.anggota_penulis:
        story.append(Paragraph("Daftar Penulis Pendamping (Co-Author)", style_sub))
        member_rows = [[
            Paragraph("<b>No</b>", style_cell),
            Paragraph("<b>Nama Anggota</b>", style_cell),
            Paragraph("<b>Kategori</b>", style_cell),
            Paragraph("<b>NIP / NIM / NIK</b>", style_cell),
        ]]
        for idx, member in enumerate(naskah.anggota_penulis, start=1):
            member_rows.append([
                Paragraph(str(idx), style_cell),
                Paragraph(_esc(member.nama_anggota), style_cell),
                Paragraph(_esc(member.kategori_anggota), style_cell),
                Paragraph(_esc(member.nomor_identitas), style_cell),
            ])
        tbl_members = Table(member_rows, colWidths=[1.2 * cm, 6.8 * cm, 3.2 * cm, 5.8 * cm])
        tbl_members.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#94a3b8")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ])
        )
        story.append(tbl_members)
        story.append(Spacer(1, 6))

    story.append(Paragraph("3. Objek Naskah Buku", style_sub))
    naskah_rows = [
        [Paragraph("<b>Kode Referensi</b>", style_cell), Paragraph(":", style_cell), Paragraph(_esc(naskah.kode_referensi), style_cell)],
        [Paragraph("<b>Judul Buku</b>", style_cell), Paragraph(":", style_cell), Paragraph(_esc(naskah.judul), style_cell)],
        [Paragraph("<b>Kategori Buku</b>", style_cell), Paragraph(":", style_cell), Paragraph(_esc(naskah.kategori_buku), style_cell)],
        [Paragraph("<b>Deskripsi Singkat</b>", style_cell), Paragraph(":", style_cell), Paragraph(_esc(naskah.deskripsi), style_cell)],
    ]
    tbl_naskah = Table(naskah_rows, colWidths=[4.6 * cm, 0.5 * cm, 11.9 * cm])
    tbl_naskah.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ("TOPPADDING", (0, 0), (-1, -1), 2),
        ])
    )
    story.append(tbl_naskah)
    story.append(Spacer(1, 8))

    story.extend([
        Paragraph("4. Ketentuan Pokok Kerjasama", style_sub),
        Paragraph(
            "a) Penulis menjamin bahwa naskah merupakan karya asli dan bebas dari pelanggaran hak cipta.",
            style_body,
        ),
        Paragraph(
            "b) Naskah akan masuk ke tahap produksi (editing, layouting, dan desain sampul) setelah Penulis "
            "mengunggah dokumen MoU ini yang telah ditandatangani beserta bukti pembayaran administrasi "
            "dan keduanya telah diverifikasi oleh Admin PNB Press.",
            style_body,
        ),
        Paragraph(
            "c) Setelah draft layout dan sampul disetujui (ACC) oleh Penulis, naskah langsung diproses "
            "ke tahap pengajuan ISBN ke Perpusnas RI hingga terbit di Katalog PNB Press.",
            style_body,
        ),
        Paragraph(
            "Demikian perjanjian kerjasama ini dibuat untuk ditandatangani secara basah atau tanda tangan "
            "elektronik (TTE) dan diunggah kembali dalam format PDF melalui Portal Penulis PNB Press.",
            style_body,
        ),
        Spacer(1, 20),
    ])

    ttd_table = Table(
        [
            [
                Paragraph("Pihak Pertama,<br/><b>Sekretariat Redaksi PNB Press</b>", style_ttd),
                Paragraph(f"Jimbaran, {_esc(tanggal_str)}<br/>Pihak Kedua, <b>Penulis Utama</b>", style_ttd),
            ],
            [Spacer(1, 52), Spacer(1, 52)],
            [
                Paragraph("( ___________________________ )", style_ttd),
                Paragraph(f"( <b>{_esc(nama_penulis)}</b> )", style_ttd),
            ],
        ],
        colWidths=[8.5 * cm, 8.5 * cm],
    )
    ttd_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ])
    )
    story.append(ttd_table)

    doc.build(story)
    return buffer.getvalue()