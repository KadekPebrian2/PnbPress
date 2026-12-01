from datetime import date
from sqlalchemy.orm import Session

from .core.security import hash_password
from .models.models import AnggotaPenulis, Jurusan, Naskah, RiwayatStatusNaskah, User
from .services.state_machine import StatusNaskah

DEFAULT_JURUSAN = [
    ("TI", "Teknologi Informasi"),
    ("TE", "Teknik Elektro"),
    ("TM", "Teknik Mesin"),
    ("TS", "Teknik Sipil"),
    ("AK", "Akuntansi"),
    ("AB", "Administrasi Bisnis"),
    ("PAR", "Pariwisata"),
    ("UMUM", "Umum / Eksternal"),
]

DEFAULT_USERS = [
    ("Dr. Ir. I Made Kertayasa, M.T.", "penulis@pnb.ac.id", "123456", "penulis"),
    ("Admin PNB Press", "admin@pnb.ac.id", "123456", "admin_pnb"),
    ("Tim Produksi Deepublish", "mitra@deepublish.co.id", "123456", "mitra"),
    ("Direktur Politeknik Negeri Bali", "direktur@pnb.ac.id", "123456", "direktur"),
]


def seed_initial_data(db: Session) -> None:
    """Inisialisasi 8 Jurusan PNB, akun dummy 4 peran internal/penulis, dan contoh naskah awal."""
    # 1. Seed 8 Jurusan
    for idx, (kode, nama) in enumerate(DEFAULT_JURUSAN, start=1):
        exists = db.query(Jurusan).filter(Jurusan.kode == kode).first()
        if not exists:
            db.add(Jurusan(id=idx, kode=kode, nama=nama))
    db.flush()

    # 2. Seed Users
    users_by_email = {}
    for nama, email, pw, role in DEFAULT_USERS:
        u = db.query(User).filter(User.email == email).first()
        if not u:
            u = User(nama=nama, email=email, password_hash=hash_password(pw), role=role)
            db.add(u)
            db.flush()
        users_by_email[email] = u

    # 3. Seed Sample Naskah jika tabel masih kosong
    if db.query(Naskah).count() == 0:
        penulis = users_by_email["penulis@pnb.ac.id"]
        admin = users_by_email["admin@pnb.ac.id"]
        mitra = users_by_email["mitra@deepublish.co.id"]

        sample_1 = Naskah(
            kode_referensi="PNB-2025-014",
            id_penulis=penulis.id,
            id_jurusan=3,
            kategori_penulis="dosen",
            nomor_identitas_penulis="NIDN 0014087801",
            no_wa_penulis="081238991200",
            tipe_penulis="tim",
            judul="Termodinamika Terapan untuk Pembangkit Listrik Tenaga Surya",
            kategori_buku="Buku Ajar",
            deskripsi="Buku ajar komprehensif mengenai analisis siklus Rankine organik dan simulasi numerik termal.",
            file_naskah_mentah="Termodinamika_Terapan_PLTS_v1.docx",
            status=StatusNaskah.MENUNGGU_FEEDBACK_PENULIS,
            ai_jumlah_halaman=182,
            ai_skor_struktur=100.0,
            ai_skor_kemiripan=11.4,
            ai_skor_fuzzy=90.0,
            ai_catatan="Direkomendasikan Lolos (Skor Fuzzy Sugeno: 90/100). Struktur lengkap (6/6 bagian).",
            file_mou_admin="MOU_PNB_PRESS_2025_014.pdf",
            file_mou_ttd="MOU_PNB_PRESS_2025_014_Signed.pdf",
            file_draft_layout="Draft_Layout_Termodinamika_Terapan_rev1.pdf",
            file_draft_cover="Draft_Cover_Termodinamika_Terapan_3D.jpg",
            sinopsis="Membahas prinsip perpindahan panas lanjut dan termodinamika terapan pada sistem solar thermal di daerah tropis.",
            harga=95000,
            is_published=False,
        )
        db.add(sample_1)
        db.flush()
        db.add(
            AnggotaPenulis(
                id_naskah=sample_1.id,
                nama_anggota="Ir. Ketut Dharma, M.T.",
                id_jurusan=3,
                kategori_anggota="dosen",
                nomor_identitas="NIDN 0021048102",
                urutan_penulis=2,
            )
        )
        db.add(
            RiwayatStatusNaskah(
                id_naskah=sample_1.id,
                status_sebelumnya=None,
                status_baru=StatusNaskah.MENUNGGU_PENGECEKAN_AWAL,
                diubah_oleh=penulis.id,
                keterangan="Pengajuan naskah baru & skrining AI selesai.",
            )
        )
        db.add(
            RiwayatStatusNaskah(
                id_naskah=sample_1.id,
                status_sebelumnya=StatusNaskah.MOU_DITERIMA_MENUNGGU_REVIEW,
                status_baru=StatusNaskah.MENUNGGU_FEEDBACK_PENULIS,
                diubah_oleh=mitra.id,
                keterangan="Draft layout dan desain sampul telah diunggah untuk ditinjau Penulis.",
            )
        )

        sample_2 = Naskah(
            kode_referensi="PNB-2025-021",
            id_penulis=penulis.id,
            id_jurusan=1,
            kategori_penulis="dosen",
            nomor_identitas_penulis="NIDN 0009117503",
            no_wa_penulis="081338112233",
            tipe_penulis="tunggal",
            judul="Rekayasa Perangkat Lunak Vokasi: Desain Arsitektur Modern & Microservices",
            kategori_buku="Buku Ajar",
            deskripsi="Panduan implementasi perangkat lunak industri berbasis kontainer dan arsitektur microservices.",
            file_naskah_mentah="RPL_Vokasi_Modern.pdf",
            status=StatusNaskah.SELESAI_SIAP_TERBIT,
            ai_jumlah_halaman=240,
            ai_skor_struktur=100.0,
            ai_skor_kemiripan=9.2,
            ai_skor_fuzzy=90.0,
            ai_catatan="Direkomendasikan Lolos (Skor Fuzzy Sugeno: 90/100). Struktur lengkap.",
            file_mou_admin="MOU_PNB_PRESS_2025_021.pdf",
            file_mou_ttd="MOU_PNB_PRESS_2025_021_Signed.pdf",
            file_cover_final="https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=600&auto=format&fit=crop&q=80",
            sinopsis="Buku ajar unggulan untuk mahasiswa Teknologi Informasi mengenai arsitektur microservices dan deployment modern.",
            harga=110000,
            isbn="978-623-8821-44-1",
            is_published=True,
            tanggal_terbit=date(2025, 2, 10),
        )
        db.add(sample_2)
        db.flush()
        db.add(
            RiwayatStatusNaskah(
                id_naskah=sample_2.id,
                status_sebelumnya=StatusNaskah.PROSES_PENGAJUAN_ISBN,
                status_baru=StatusNaskah.SELESAI_SIAP_TERBIT,
                diubah_oleh=admin.id,
                keterangan="ISBN resmi Perpusnas RI diterbitkan dan buku tayang di Katalog Publik.",
            )
        )

    db.commit()
