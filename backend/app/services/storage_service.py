import hashlib
import hmac
import mimetypes
import re
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Dict, Optional, Set, Tuple

from fastapi import HTTPException, UploadFile, status
from ..core.config import settings

PRIVATE_FOLDERS = {"naskah", "mou", "draft", "bukti_bayar"}
PUBLIC_FOLDERS = {"cover_final"}

ALLOWED_EXTENSIONS: Dict[str, Set[str]] = {
    "naskah": {".pdf", ".docx"},
    "mou": {".pdf"},
    "draft": {".pdf", ".jpg", ".jpeg", ".png"},
    "bukti_bayar": {".pdf", ".jpg", ".jpeg", ".png"},
    "cover_final": {".jpg", ".jpeg", ".png", ".webp"},
}

MAX_FILE_BYTES: Dict[str, int] = {
    "naskah": 50 * 1024 * 1024,       # 50 MB
    "mou": 10 * 1024 * 1024,          # 10 MB
    "draft": 25 * 1024 * 1024,        # 25 MB
    "bukti_bayar": 10 * 1024 * 1024,  # 10 MB
    "cover_final": 5 * 1024 * 1024,   # 5 MB
}

MIME_BY_EXT: Dict[str, str] = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def is_supabase_storage_enabled() -> bool:
    return (
        settings.STORAGE_MODE == "supabase"
        and bool(settings.SUPABASE_URL)
        and bool(settings.SUPABASE_SERVICE_KEY)
    )


def _get_supabase_bucket(scope: str) -> str:
    return settings.SUPABASE_PUBLIC_BUCKET if scope == "public" else settings.SUPABASE_PRIVATE_BUCKET


def _supabase_upload_bytes(bucket: str, object_path: str, content: bytes, content_type: str) -> None:
    encoded_path = urllib.parse.quote(object_path, safe="/")
    url = f"{settings.SUPABASE_URL}/storage/v1/object/{bucket}/{encoded_path}"
    req = urllib.request.Request(
        url=url,
        data=content,
        method="POST",
        headers={
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
            "apikey": settings.SUPABASE_SERVICE_KEY,
            "Content-Type": content_type,
            "x-upsert": "true",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            resp.read()
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gagal mengunggah berkas ke Supabase Storage ({bucket}): {err_body or exc.reason}",
        )
    except urllib.error.URLError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Koneksi ke Supabase Storage gagal: {exc.reason}",
        )


def _supabase_delete_object(bucket: str, object_path: str) -> None:
    encoded_path = urllib.parse.quote(object_path, safe="/")
    url = f"{settings.SUPABASE_URL}/storage/v1/object/{bucket}/{encoded_path}"
    req = urllib.request.Request(
        url=url,
        method="DELETE",
        headers={
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
            "apikey": settings.SUPABASE_SERVICE_KEY,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            resp.read()
    except Exception:
        pass


def delete_stored_file(scope: str, folder: str, filename: str) -> None:
    """Hapus berkas dari Supabase Storage atau storage lokal (untuk rollback/cleanup)."""
    if not filename or scope not in {"private", "public"}:
        return
    if folder not in PRIVATE_FOLDERS and folder not in PUBLIC_FOLDERS:
        return

    safe_name = Path(filename).name
    if is_supabase_storage_enabled():
        _supabase_delete_object(_get_supabase_bucket(scope), f"{folder}/{safe_name}")
        return

    target = settings.LOCAL_STORAGE_DIR / scope / folder / safe_name
    if target.exists() and target.is_file():
        try:
            target.unlink()
        except OSError:
            pass


def download_supabase_bytes(scope: str, folder: str, filename: str) -> Optional[Tuple[bytes, str]]:
    """Ambil bytes berkas dari Supabase Storage Bucket. Mengembalikan None jika tidak ditemukan."""
    if not is_supabase_storage_enabled():
        return None

    safe_name = Path(filename).name
    if safe_name != filename or ".." in filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Nama berkas tidak valid.")

    bucket = _get_supabase_bucket(scope)
    object_path = f"{folder}/{safe_name}"
    encoded_path = urllib.parse.quote(object_path, safe="/")
    url = f"{settings.SUPABASE_URL}/storage/v1/object/{bucket}/{encoded_path}"

    req = urllib.request.Request(
        url=url,
        method="GET",
        headers={
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
            "apikey": settings.SUPABASE_SERVICE_KEY,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
            ext = Path(safe_name).suffix.lower()
            content_type = resp.headers.get("Content-Type") or MIME_BY_EXT.get(ext, "application/octet-stream")
            return data, content_type
    except urllib.error.HTTPError as exc:
        if exc.code in (400, 404):
            return None
        err_body = exc.read().decode("utf-8", errors="ignore")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gagal mengunduh berkas dari Supabase Storage: {err_body or exc.reason}",
        )
    except urllib.error.URLError:
        return None


def materialize_temp_file(scope: str, folder: str, filename: str) -> Optional[Path]:
    """
    Siapkan file lokal sementara (di folder Temp OS, bukan folder proyek)
    agar modul AI dapat membaca teks naskah dari Supabase Storage.
    """
    safe_name = Path(filename).name
    if is_supabase_storage_enabled():
        sb_file = download_supabase_bytes(scope, folder, safe_name)
        if sb_file is not None:
            content, _ = sb_file
            ext = Path(safe_name).suffix.lower()
            tmp = tempfile.NamedTemporaryFile(delete=False, suffix=ext)
            try:
                tmp.write(content)
                tmp.flush()
            finally:
                tmp.close()
            return Path(tmp.name)

    local_path = settings.LOCAL_STORAGE_DIR / scope / folder / safe_name
    if local_path.exists() and local_path.is_file():
        return local_path
    return None


def validate_file_magic_bytes(ext: str, content: bytes) -> bool:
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
    for folder in PRIVATE_FOLDERS:
        (settings.LOCAL_STORAGE_DIR / "private" / folder).mkdir(parents=True, exist_ok=True)
    for folder in PUBLIC_FOLDERS:
        (settings.LOCAL_STORAGE_DIR / "public" / folder).mkdir(parents=True, exist_ok=True)


def save_bytes_file(
    content: bytes,
    ext: str,
    folder: str,
    prefix: str,
    overwrite_existing: Optional[str] = None,
) -> str:
    """Simpan berkas hasil generate server (misal PDF MoU otomatis) ke Supabase atau lokal."""
    if folder not in PRIVATE_FOLDERS and folder not in PUBLIC_FOLDERS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Folder penyimpanan tidak valid.")

    ext = ext.lower()
    allowed_exts = ALLOWED_EXTENSIONS.get(folder, set())
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Format berkas '{ext}' tidak diizinkan untuk folder '{folder}'.",
        )
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Berkas hasil generate kosong.")

    max_bytes = MAX_FILE_BYTES.get(folder, 10 * 1024 * 1024)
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

    scope = "public" if folder in PUBLIC_FOLDERS else "private"
    safe_prefix = re.sub(r"[^a-zA-Z0-9_-]", "_", prefix)
    filename = f"{safe_prefix}_{uuid.uuid4().hex[:8]}{ext}"

    if is_supabase_storage_enabled():
        mime_type = MIME_BY_EXT.get(ext) or mimetypes.guess_type(filename)[0] or "application/octet-stream"
        _supabase_upload_bytes(_get_supabase_bucket(scope), f"{folder}/{filename}", content, mime_type)
        if overwrite_existing and Path(overwrite_existing).name != filename:
            _supabase_delete_object(_get_supabase_bucket(scope), f"{folder}/{Path(overwrite_existing).name}")
        return filename

    ensure_storage_dirs()
    target_dir = settings.LOCAL_STORAGE_DIR / scope / folder
    dest = target_dir / filename
    dest.write_bytes(content)
    if overwrite_existing and Path(overwrite_existing).name != filename:
        old_path = target_dir / Path(overwrite_existing).name
        if old_path.exists() and old_path.is_file():
            try:
                old_path.unlink()
            except OSError:
                pass
    return filename


async def save_upload_file(
    upload: UploadFile,
    folder: str,
    prefix: str,
    overwrite_existing: Optional[str] = None,
) -> str:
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

    scope = "public" if folder in PUBLIC_FOLDERS else "private"
    safe_prefix = re.sub(r"[^a-zA-Z0-9_-]", "_", prefix)
    filename = f"{safe_prefix}_{uuid.uuid4().hex[:8]}{ext}"

    # Mode Supabase: unggah baru dulu, baru hapus file lama setelah sukses
    if is_supabase_storage_enabled():
        mime_type = MIME_BY_EXT.get(ext) or mimetypes.guess_type(filename)[0] or "application/octet-stream"
        _supabase_upload_bytes(_get_supabase_bucket(scope), f"{folder}/{filename}", content, mime_type)
        if overwrite_existing and Path(overwrite_existing).name != filename:
            old_name = Path(overwrite_existing).name
            _supabase_delete_object(_get_supabase_bucket(scope), f"{folder}/{old_name}")
        return filename

    # Fallback mode lokal (hanya jika STORAGE_MODE=local)
    ensure_storage_dirs()
    target_dir = settings.LOCAL_STORAGE_DIR / scope / folder
    dest = target_dir / filename
    dest.write_bytes(content)
    if overwrite_existing and Path(overwrite_existing).name != filename:
        old_path = target_dir / Path(overwrite_existing).name
        if old_path.exists() and old_path.is_file():
            try:
                old_path.unlink()
            except OSError:
                pass
    return filename


def get_file_path(scope: str, folder: str, filename: str) -> Path:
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