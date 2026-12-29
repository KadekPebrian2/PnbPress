-- =====================================================================
-- SKRIP SQL POSTGRESQL — SISTEM INFORMASI PENERBITAN PNB PRESS
-- Berdasarkan PRD Bagian 5.2 & 5.3 (PostgreSQL Cloud: Supabase / Neon)
-- =====================================================================

-- Aktifkan ekstensi UUID jika belum aktif
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tabel Pengguna (5 Aktor: penulis, admin_pnb, mitra, direktur; guest tanpa login)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('penulis', 'admin_pnb', 'mitra', 'direktur')),
    picture TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 2. Tabel Master Jurusan (Politeknik Negeri Bali + Umum / Eksternal)
CREATE TABLE IF NOT EXISTS jurusan (
    id SERIAL PRIMARY KEY,
    kode VARCHAR(20) UNIQUE NOT NULL,
    nama VARCHAR(100) NOT NULL
);

-- Seed Data Master Jurusan Politeknik Negeri Bali + Umum
INSERT INTO jurusan (kode, nama) VALUES
    ('TI', 'Teknologi Informasi'),
    ('TE', 'Teknik Elektro'),
    ('TM', 'Teknik Mesin'),
    ('TS', 'Teknik Sipil'),
    ('AK', 'Akuntansi'),
    ('AB', 'Administrasi Bisnis'),
    ('PAR', 'Pariwisata'),
    ('UMUM', 'Umum / Eksternal')
ON CONFLICT (kode) DO NOTHING;

-- 3. Tabel Naskah & Katalog Buku
CREATE TABLE IF NOT EXISTS naskah (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kode_referensi VARCHAR(30) UNIQUE NOT NULL,
    id_penulis UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    id_jurusan INT NOT NULL REFERENCES jurusan(id) ON DELETE RESTRICT,
    kategori_penulis VARCHAR(20) NOT NULL CHECK (kategori_penulis IN ('dosen', 'mahasiswa', 'tendik', 'umum')),
    nomor_identitas_penulis VARCHAR(50) NOT NULL,
    no_wa_penulis VARCHAR(25) NOT NULL,
    tipe_penulis VARCHAR(15) NOT NULL DEFAULT 'tunggal' CHECK (tipe_penulis IN ('tunggal', 'tim')),
    judul VARCHAR(255) NOT NULL,
    kategori_buku VARCHAR(100) NOT NULL,
    deskripsi TEXT NOT NULL,
    file_naskah_mentah TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Menunggu Pengecekan Awal',

    -- Hasil Analisis AI (NLP Lokal & Logika Fuzzy Sugeno Orde Nol)
    ai_jumlah_halaman INT,
    ai_skor_struktur NUMERIC(5,2),
    ai_skor_kemiripan NUMERIC(5,2),
    ai_skor_fuzzy NUMERIC(5,2),
    ai_catatan TEXT,

    -- Dokumen Alur Penerbitan
    file_mou_admin TEXT,
    file_mou_ttd TEXT,
    file_draft_layout TEXT,
    file_draft_cover TEXT,
    file_bukti_bayar TEXT,
    catatan_rekening_pengirim TEXT,
    is_payment_verified BOOLEAN NOT NULL DEFAULT FALSE,
    catatan_penolakan TEXT,

    -- Data Katalog Publik & ISBN
    file_cover_final TEXT,
    sinopsis TEXT,
    harga NUMERIC(12,2),
    isbn VARCHAR(30) UNIQUE,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    tanggal_terbit DATE,

    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 4. Tabel Anggota Tim Penulis (Co-Author — tanpa wajib akun)
CREATE TABLE IF NOT EXISTS anggota_penulis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_naskah UUID NOT NULL REFERENCES naskah(id) ON DELETE CASCADE,
    nama_anggota VARCHAR(150) NOT NULL,
    id_jurusan INT NOT NULL REFERENCES jurusan(id) ON DELETE RESTRICT,
    kategori_anggota VARCHAR(20) NOT NULL CHECK (kategori_anggota IN ('dosen', 'mahasiswa', 'tendik', 'umum')),
    nomor_identitas VARCHAR(50),
    urutan_penulis INT NOT NULL DEFAULT 2,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 5. Tabel Riwayat Catatan Revisi
CREATE TABLE IF NOT EXISTS revisi_naskah (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_naskah UUID NOT NULL REFERENCES naskah(id) ON DELETE CASCADE,
    id_pengirim UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    catatan_revisi TEXT NOT NULL,
    revisi_ke INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 6. Tabel Audit Log Perubahan Status (State Machine)
CREATE TABLE IF NOT EXISTS riwayat_status_naskah (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_naskah UUID NOT NULL REFERENCES naskah(id) ON DELETE CASCADE,
    status_sebelumnya VARCHAR(100),
    status_baru VARCHAR(100) NOT NULL,
    diubah_oleh UUID REFERENCES users(id) ON DELETE RESTRICT,
    keterangan TEXT,
    waktu_perubahan TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Indeks untuk optimasi query filter dashboard & katalog
CREATE INDEX IF NOT EXISTS idx_naskah_status ON naskah(status);
CREATE INDEX IF NOT EXISTS idx_naskah_jurusan ON naskah(id_jurusan);
CREATE INDEX IF NOT EXISTS idx_naskah_published ON naskah(is_published);
CREATE INDEX IF NOT EXISTS idx_anggota_naskah ON anggota_penulis(id_naskah);
CREATE INDEX IF NOT EXISTS idx_riwayat_naskah ON riwayat_status_naskah(id_naskah);
