import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Callable, Deque, Dict, Optional

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db

bearer_scheme = HTTPBearer(auto_error=False)

# Penyimpanan sliding-window rate limiter di memori (proteksi brute-force login & spam)
_RATE_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)
_RATE_LOCK = Lock()


def check_rate_limit(bucket_key: str, max_requests: int = 10, window_seconds: int = 60) -> None:
    """
    Batasi jumlah permintaan dalam rentang waktu tertentu untuk mencegah brute-force
    pada endpoint login/registrasi dan penyalahgunaan AI API.
    """
    now = time.time()
    with _RATE_LOCK:
        q = _RATE_BUCKETS[bucket_key]
        while q and (now - q[0]) > window_seconds:
            q.popleft()
        if len(q) >= max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Terlalu banyak percobaan. Silakan coba lagi dalam {window_seconds} detik.",
            )
        q.append(now)


def get_client_ip(request: Request) -> str:
    """Ambil IP klien secara aman untuk pencatatan rate limit."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def validate_password_strength(password: str) -> None:
    """Pastikan kata sandi memenuhi batas panjang aman minimum."""
    if len(password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kata sandi minimal terdiri dari 6 karakter.",
        )


def hash_password(password: str) -> str:
    """
    Hash password menggunakan PBKDF2-HMAC-SHA256 (120.000 iterasi) + salt acak 16-byte.
    Tidak pernah menyimpan kata sandi dalam bentuk plain-text.
    """
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verifikasi kata sandi menggunakan perbandingan constant-time (anti timing-attack)."""
    if not password_hash:
        return False
    if password_hash.startswith("pbkdf2_sha256$"):
        try:
            _, salt, expected_hex = password_hash.split("$", 2)
            dk = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt.encode("utf-8"), 120_000)
            return hmac.compare_digest(dk.hex(), expected_hex)
        except ValueError:
            return False
    return False


def create_access_token(user_id: str, email: str, role: str, expires_delta: Optional[timedelta] = None) -> str:
    """Buat JWT access token bertanda tangan HS256 dengan klaim user_id, email, dan role (FR-02)."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.JWT_EXPIRE_MINUTES))
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Validasi tanda tangan dan masa berlaku token JWT."""
    try:
        return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesi login telah berakhir. Silakan login kembali.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token autentikasi tidak valid.",
        )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    """Ambil akun pengguna aktif dari header Authorization: Bearer <token>."""
    from ..models.models import User

    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autentikasi dibutuhkan.")

    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Akun pengguna tidak ditemukan.")
    return user


def require_roles(*allowed_roles: str) -> Callable:
    """
    Dependency RBAC (FR-02) untuk memisahkan rute API berdasarkan peran:
    - penulis, admin_pnb, mitra, direktur
    """

    def role_checker(current_user=Depends(get_current_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Akses ditolak. Endpoint ini khusus untuk peran: {', '.join(allowed_roles)}.",
            )
        return current_user

    return role_checker
