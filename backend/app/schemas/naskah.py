from datetime import date, datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


StatusNaskahLiteral = Literal[
    "Menunggu Pengecekan Awal",
    "Menunggu MoU Penulis",
    "Menunggu Verifikasi MoU Admin",
    "MoU Diterima, Menunggu Review",
    "Menunggu Feedback Penulis",
    "Revisi Draft",
    "Menunggu Pembayaran Administrasi",
    "Proses Pengajuan ISBN",
    "Selesai / Siap Terbit",
]


class UpdateStatusNaskahRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status_baru: StatusNaskahLiteral = Field(
        ...,
        description="Target status berikutnya pada alur 8 tahap PNB Press",
    )
    keterangan: str = Field(
        ...,
        min_length=3,
        max_length=1000,
        description="Catatan verifikasi, revisi draft, validasi bayar, atau nomor ISBN",
    )


class RiwayatStatusResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    id_naskah: str
    status_sebelumnya: Optional[str] = None
    status_baru: str
    diubah_oleh: Optional[str] = None
    keterangan: Optional[str] = None
    waktu_perubahan: datetime


class UpdateStatusNaskahResponse(BaseModel):
    message: str
    id_naskah: str
    status_sebelumnya: str
    status_baru: str
    riwayat: RiwayatStatusResponse


class RiwayatListResponse(BaseModel):
    id_naskah: str
    judul_naskah: str
    status_saat_ini: str
    total_riwayat: int
    riwayat: List[RiwayatStatusResponse]


class AnggotaPenulisInput(BaseModel):
    nama_anggota: str = Field(..., min_length=2, max_length=150)
    id_jurusan: int
    kategori_anggota: str = Field(..., pattern="^(dosen|mahasiswa|tendik|umum)$")
    nomor_identitas: Optional[str] = None
    urutan_penulis: int = 2


class AnggotaPenulisOut(BaseModel):
    id: str
    nama_anggota: str
    id_jurusan: int
    kategori_anggota: str
    nomor_identitas: Optional[str] = None
    urutan_penulis: int

    class Config:
        from_attributes = True


class RevisiOut(BaseModel):
    id: str
    catatan_revisi: str
    revisi_ke: int
    created_at: datetime

    class Config:
        from_attributes = True


class RiwayatStatusOut(BaseModel):
    id: str
    status_sebelumnya: Optional[str] = None
    status_baru: str
    diubah_oleh: str
    keterangan: Optional[str] = None
    waktu_perubahan: datetime


class NaskahCreateInput(BaseModel):
    """FR-03: Payload form pengajuan naskah baru."""
    judul: str = Field(..., min_length=3, max_length=255)
    deskripsi: str = Field(..., min_length=5)
    kategori_buku: str = Field(..., min_length=2, max_length=100)
    id_jurusan: int
    kategori_penulis: str = Field(..., pattern="^(dosen|mahasiswa|tendik|umum)$")
    nomor_identitas_penulis: str = Field(..., min_length=3, max_length=50)
    no_wa_penulis: str = Field(..., min_length=6, max_length=25)
    tipe_penulis: str = Field(default="tunggal", pattern="^(tunggal|tim)$")
    anggota_penulis: List[AnggotaPenulisInput] = Field(default_factory=list)


class RevisiNoteRequest(BaseModel):
    catatan_revisi: str = Field(..., min_length=5)


class ValidatePaymentRequest(BaseModel):
    is_published: bool = True
    catatan: Optional[str] = None


class CatalogUpdateRequest(BaseModel):
    file_cover_final: Optional[str] = None
    sinopsis: Optional[str] = None
    harga: Optional[float] = None
    is_published: Optional[bool] = None


class IsbnInputRequest(BaseModel):
    isbn: str = Field(..., min_length=10, max_length=30)


class NaskahOut(BaseModel):
    id: str
    kode_referensi: str
    id_penulis: str
    nama_penulis_utama: Optional[str] = None
    id_jurusan: int
    nama_jurusan: Optional[str] = None
    kategori_penulis: str
    nomor_identitas_penulis: str
    no_wa_penulis: str
    tipe_penulis: str
    judul: str
    kategori_buku: str
    deskripsi: str
    file_naskah_mentah: str
    status: str

    ai_jumlah_halaman: Optional[int] = None
    ai_skor_struktur: Optional[float] = None
    ai_skor_kemiripan: Optional[float] = None
    ai_skor_fuzzy: Optional[float] = None
    ai_catatan: Optional[str] = None

    file_mou_admin: Optional[str] = None
    file_mou_ttd: Optional[str] = None
    file_draft_layout: Optional[str] = None
    file_draft_cover: Optional[str] = None
    file_bukti_bayar: Optional[str] = None
    catatan_rekening_pengirim: Optional[str] = None
    is_payment_verified: bool = False
    sudah_bayar: bool = False
    sudah_upload_mou_ttd: bool = False
    siap_ke_mitra: bool = False
    catatan_penolakan: Optional[str] = None

    file_cover_final: Optional[str] = None
    sinopsis: Optional[str] = None
    harga: Optional[float] = None
    isbn: Optional[str] = None
    is_published: bool = False
    tanggal_terbit: Optional[date] = None

    created_at: datetime
    updated_at: datetime
    anggota_penulis: List[AnggotaPenulisOut] = Field(default_factory=list)
    revisi_naskah: List[RevisiOut] = Field(default_factory=list)
    riwayat_status_naskah: List[RiwayatStatusOut] = Field(default_factory=list)

    class Config:
        from_attributes = True