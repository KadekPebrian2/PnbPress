import hashlib
import hmac
import re
import time
import uuid
from pathlib import Path
from typing import Dict, Optional, Set

from fastapi import HTTPException, UploadFile, status
from ..core.config import settings

PRIVATE_FOLDERS = {"naskah", "mou", "draft", "bukti_bayar"}
PUBLIC_FOLDERS = {"cover_final"}

# Whitelist ekstensi berkas yang diizinkan per folder (proteksi upload malware/XSS)
ALLOWED_EXTENSIONS: Dict[str, Set[str]] = {
    "naskah": {".pdf", ".docx"},
    "mou": {".pdf"},
    "draft": {".pdf", ".jpg", ".jpeg", ".png"},
    "bukti_bayar": {".pdf", ".jpg", ".jpeg", ".png"},
    "cover_final": {".jpg", ".jpeg", ".png", ".webp"},
}

# Batas ukuran maksimum per folder (dalam bytes) untuk mencegah DoS disk/RAM
MAX_FILE_BYTES: Dict[str, int] = {
    "naskah": 50 * 1024 * 1024,       # 50 MB
    "mou": 10 * 1024 * 1024,          # 10 MB
    "draft": 25 * 1024 * 1024,        # 25 MB
    "bukti_bayar": 10 * 1024 * 1024,  # 10 MB
    "cover_final": 5 * 1024 * 1024,   # 5 MB
}


def validate_file_magic_bytes(ext: str, content: bytes) -> bool:
    """
    Verifikasi header magic bytes agar penyerang tidak bisa menyamarkan skrip (.html/.exe)
    dengan mengganti ekstensi menjadi .pdf / .jpg / .docx.
    """
    if len(content) < 4:
        return False
    if ext == ".pdf":
        return content.startswith(b"%PDF-")
    if ext == ".docx":
        return content.startswith(b"PK\x03\x04")
    if ext in {".jpg", ".jpeg"}:
        return content.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    return False


def ensure_storage_dirs() -> None:
    """Inisialisasi folder privat dan publik sesuai arsitektur penyimpanan PRD 5.1."""
    for folder in PRIVATE_FOLDERS:
        (settings.LOCAL_STORAGE_DIR / "private" / folder).mkdir(parents=True, exist_ok=True)
    for folder in PUBLIC_FOLDERS:
        (settings.LOCAL_STORAGE_DIR / "public" / folder).mkdir(parents=True, exist_ok=True)


async def save_upload_file(
    upload: UploadFile,
    folder: str,
    prefix: str,
    overwrite_existing: Optional[str] = None,
) -> str:
    """
    Simpan berkas ke folder privat atau publik dengan validasi keamanan ketat:
    1. Validasi ekstensi & ukuran maksimal
    2. Validasi magic bytes
    3. Sanitasi nama berkas agar aman dari path traversal
    4. Penimpaan berkas lama opsional (FR-09 efisiensi penyimpanan revisi draft)
    """
    if folder not in PRIVATE_FOLDERS and folder not in PUBLIC_FOLDERS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Folder penyimpanan tidak valid.")

    raw_name = Path(upload.filename or "").name
    ext = Path(raw_name).suffix.lower()
    allowed_exts = ALLOWED_EXTENSIONS.get(folder, set())
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Format berkas '{ext or 'kosong'}' tidak diizinkan. Gunakan: {', '.join(sorted(allowed_exts))}",
        )

    max_bytes = MAX_FILE_BYTES.get(folder, 10 * 1024 * 1024)
    content = await upload.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Berkas unggahan kosong.")
    if len(content) > max_bytes:
        max_mb = max_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Ukuran berkas melebihi batas maksimal ({max_mb} MB).",
        )

    if not validate_file_magic_bytes(ext, content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Isi berkas tidak sesuai dengan format {ext} yang valid.",
        )

    ensure_storage_dirs()
    scope = "public" if folder in PUBLIC_FOLDERS else "private"
    target_dir = settings.LOCAL_STORAGE_DIR / scope / folder

    # Hapus berkas versi lama jika diminta (efisiensi penyimpanan revisi FR-09)
    if overwrite_existing:
        old_path = target_dir / Path(overwrite_existing).name
        if old_path.exists() and old_path.is_file():
            try:
                old_path.unlink()
            except OSError:
                pass

    safe_prefix = re.sub(r"[^a-zA-Z0-9_-]", "_", prefix)
    filename = f"{safe_prefix}_{uuid.uuid4().hex[:8]}{ext}"
    dest = target_dir / filename
    dest.write_bytes(content)
    return filename


def get_file_path(scope: str, folder: str, filename: str) -> Path:
    """Ambil path lokal aman (cegah directory traversal)."""
    if scope not in {"private", "public"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Scope storage tidak valid.")
    if folder not in PRIVATE_FOLDERS and folder not in PUBLIC_FOLDERS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Folder storage tidak valid.")

    safe_name = Path(filename).name
    if safe_name != filename or ".." in filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Nama berkas tidak valid.")

    path = settings.LOCAL_STORAGE_DIR / scope / folder / safe_name
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dokumen tidak ditemukan.")
    return path


def generate_signed_token(scope: str, folder: str, filename: str, user_id: str, expires_in: Optional[int] = None) -> str:
    """Buat token Signed URL HMAC-SHA256 berbatas waktu (PRD Sec 5.4 Keamanan Dokumen Privat)."""
    ttl = expires_in or settings.SIGNED_URL_EXPIRE_SECONDS
    exp = int(time.time()) + ttl
    payload = f"{scope}|{folder}|{Path(filename).name}|{user_id}|{exp}"
    sig = hmac.new(
        settings.SIGNED_URL_SECRET.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"{exp}.{sig}"


def verify_signed_token(token: str, scope: str, folder: str, filename: str, user_id: str) -> bool:
    """Verifikasi tanda tangan HMAC-SHA256 dan masa berlaku Signed URL (constant-time)."""
    try:
        exp_str, sig = token.split(".", 1)
        exp = int(exp_str)
    except ValueError:
        return False

    if int(time.time()) > exp:
        return False

    payload = f"{scope}|{folder}|{Path(filename).name}|{user_id}|{exp}"
    expected_sig = hmac.new(
        settings.SIGNED_URL_SECRET.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(sig, expected_sig)
