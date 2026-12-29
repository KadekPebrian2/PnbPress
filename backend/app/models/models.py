import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import relationship
from ..core.database import Base


def _uuid_str() -> str:
    return str(uuid.uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Tabel Pengguna (PRD 5.2.1): penulis, admin_pnb, mitra, direktur."""

    __tablename__ = "users"

    id = Column(Uuid(as_uuid=False), primary_key=True, default=_uuid_str)
    nama = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(Text, nullable=False)
    role = Column(String(20), nullable=False)  # penulis | admin_pnb | mitra | direktur
    picture = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    naskah_list = relationship("Naskah", back_populates="penulis_utama")


class Jurusan(Base):
    """Tabel Master Jurusan PNB + Umum/Eksternal (PRD 5.2.2)."""

    __tablename__ = "jurusan"

    id = Column(Integer, primary_key=True, autoincrement=True)
    kode = Column(String(20), unique=True, nullable=False)
    nama = Column(String(100), nullable=False)

    naskah_list = relationship("Naskah", back_populates="jurusan")


class Naskah(Base):
    """Tabel Naskah & Katalog Buku (PRD 5.2.3) dengan 8 siklus status."""

    __tablename__ = "naskah"

    id = Column(Uuid(as_uuid=False), primary_key=True, default=_uuid_str)
    kode_referensi = Column(String(30), unique=True, nullable=False, index=True)
    id_penulis = Column(Uuid(as_uuid=False), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    id_jurusan = Column(Integer, ForeignKey("jurusan.id", ondelete="RESTRICT"), nullable=False, index=True)

    kategori_penulis = Column(String(20), nullable=False)  # dosen | mahasiswa | tendik | umum
    nomor_identitas_penulis = Column(String(50), nullable=False)
    no_wa_penulis = Column(String(25), nullable=False)
    tipe_penulis = Column(String(15), nullable=False, default="tunggal")  # tunggal | tim

    judul = Column(String(255), nullable=False)
    kategori_buku = Column(String(100), nullable=False)
    deskripsi = Column(Text, nullable=False)
    file_naskah_mentah = Column(Text, nullable=False)
    status = Column(String(50), nullable=False, default="Menunggu Pengecekan Awal", index=True)

    # Hasil Analisis AI (FR-04: NLP Lokal + Logika Fuzzy Sugeno Orde Nol)
    ai_jumlah_halaman = Column(Integer, nullable=True)
    ai_skor_struktur = Column(Float, nullable=True)
    ai_skor_kemiripan = Column(Float, nullable=True)
    ai_skor_fuzzy = Column(Float, nullable=True)
    ai_catatan = Column(Text, nullable=True)

    # Dokumen Alur Penerbitan (Privat)
    file_mou_admin = Column(Text, nullable=True)
    file_mou_ttd = Column(Text, nullable=True)
    file_draft_layout = Column(Text, nullable=True)
    file_draft_cover = Column(Text, nullable=True)
    file_bukti_bayar = Column(Text, nullable=True)
    catatan_rekening_pengirim = Column(Text, nullable=True)
    is_payment_verified = Column(Boolean, nullable=False, default=False)
    catatan_penolakan = Column(Text, nullable=True)

    # Data Katalog Publik & ISBN
    file_cover_final = Column(Text, nullable=True)
    sinopsis = Column(Text, nullable=True)
    harga = Column(Numeric(12, 2), nullable=True, default=85000)
    isbn = Column(String(30), unique=True, nullable=True)
    is_published = Column(Boolean, nullable=False, default=False, index=True)
    tanggal_terbit = Column(Date, nullable=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)

    penulis_utama = relationship("User", back_populates="naskah_list")
    jurusan = relationship("Jurusan", back_populates="naskah_list")
    anggota_penulis = relationship(
        "AnggotaPenulis",
        back_populates="naskah",
        cascade="all, delete-orphan",
        order_by="AnggotaPenulis.urutan_penulis",
    )
    revisi_naskah = relationship(
        "RevisiNaskah",
        back_populates="naskah",
        cascade="all, delete-orphan",
        order_by="RevisiNaskah.revisi_ke",
    )
    riwayat_status_naskah = relationship(
        "RiwayatStatusNaskah",
        back_populates="naskah",
        cascade="all, delete-orphan",
        order_by="RiwayatStatusNaskah.waktu_perubahan",
    )


class AnggotaPenulis(Base):
    """Tabel Anggota Tim Penulis / Co-Author (PRD 5.2.4) tanpa wajib punya akun."""

    __tablename__ = "anggota_penulis"

    id = Column(Uuid(as_uuid=False), primary_key=True, default=_uuid_str)
    id_naskah = Column(Uuid(as_uuid=False), ForeignKey("naskah.id", ondelete="CASCADE"), nullable=False, index=True)
    nama_anggota = Column(String(150), nullable=False)
    id_jurusan = Column(Integer, ForeignKey("jurusan.id", ondelete="RESTRICT"), nullable=False)
    kategori_anggota = Column(String(20), nullable=False)  # dosen | mahasiswa | tendik | umum
    nomor_identitas = Column(String(50), nullable=True)
    urutan_penulis = Column(Integer, nullable=False, default=2)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    naskah = relationship("Naskah", back_populates="anggota_penulis")


class RevisiNaskah(Base):
    """Tabel Riwayat Catatan Revisi Draft (PRD 5.2.5)."""

    __tablename__ = "revisi_naskah"

    id = Column(Uuid(as_uuid=False), primary_key=True, default=_uuid_str)
    id_naskah = Column(Uuid(as_uuid=False), ForeignKey("naskah.id", ondelete="CASCADE"), nullable=False)
    id_pengirim = Column(Uuid(as_uuid=False), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    catatan_revisi = Column(Text, nullable=False)
    revisi_ke = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    naskah = relationship("Naskah", back_populates="revisi_naskah")


class RiwayatStatusNaskah(Base):
    """Tabel Audit Log Perubahan Status State Machine (PRD 5.2.6)."""

    __tablename__ = "riwayat_status_naskah"

    id = Column(Uuid(as_uuid=False), primary_key=True, default=_uuid_str)
    id_naskah = Column(Uuid(as_uuid=False), ForeignKey("naskah.id", ondelete="CASCADE"), nullable=False, index=True)
    status_sebelumnya = Column(String(100), nullable=True)
    status_baru = Column(String(100), nullable=False)
    diubah_oleh = Column(Uuid(as_uuid=False), ForeignKey("users.id", ondelete="RESTRICT"), nullable=True)
    keterangan = Column(Text, nullable=True)
    waktu_perubahan = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    naskah = relationship("Naskah", back_populates="riwayat_status_naskah")
    aktor = relationship("User")