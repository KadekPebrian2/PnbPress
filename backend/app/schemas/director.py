from typing import List
from pydantic import BaseModel


class JurusanRankingItem(BaseModel):
    id: int
    kode: str
    nama: str
    total_penulis: int
    total_buku_terbit: int
    naskah_berjalan: int
    total_naskah: int
    skor_produktivitas: int


class AuthorCategoryDistribution(BaseModel):
    dosen: int
    mahasiswa: int
    tendik: int
    umum: int


class DirectorDashboardStats(BaseModel):
    """FR-14: Statistik utama & pemeringkatan 8 jurusan Politeknik Negeri Bali."""
    total_penulis_terbit: int
    total_buku_terbit: int
    total_naskah_berjalan: int
    jurusan_terproduktif: str
    distribusi_penulis: AuthorCategoryDistribution
    peringkat_jurusan: List[JurusanRankingItem]
