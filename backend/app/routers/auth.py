from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..core.database import get_db
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from ..core.config import settings
from ..schemas.auth import GoogleLoginRequest
from ..core.security import (
    check_rate_limit,
    create_access_token,
    get_client_ip,
    get_current_user,
    hash_password,
    validate_password_strength,
    verify_password,
)
from ..models.models import User
from ..schemas.auth import (
    LoginRequest,
    RegisterPenulisRequest,
    TokenResponse,
    UserOut,
)
router = APIRouter(prefix="/auth", tags=["Autentikasi & RBAC (FR-01, FR-02)"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_penulis(payload: RegisterPenulisRequest, request: Request, db: Session = Depends(get_db)):
    """
    FR-01: Registrasi Mandiri khusus Penulis.
    - Dibatasi rate limit per IP untuk mencegah spam pembuatan akun.
    - Role otomatis dikunci menjadi 'penulis' (tidak bisa memilih admin/direktur).
    """
    check_rate_limit(f"register:{get_client_ip(request)}", max_requests=8, window_seconds=60)
    validate_password_strength(payload.password)

    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Konfirmasi kata sandi tidak cocok.")

    email_norm = payload.email.strip().lower()
    if "@" not in email_norm or "." not in email_norm.split("@")[-1]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Format email tidak valid.")

    existing = db.query(User).filter(User.email == email_norm).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email sudah terdaftar di sistem PNB Press.")

    user = User(
        nama=payload.nama.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        role="penulis",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """
    FR-01 & FR-02: Login terproteksi rate-limit brute-force per IP.
    Mengembalikan JWT access token dan profil user.
    """
    check_rate_limit(f"login:{get_client_ip(request)}", max_requests=15, window_seconds=60)

    ident = payload.identifier.strip().lower()
    user = db.query(User).filter(User.email == ident).first()
    if not user:
        user = db.query(User).filter(User.email.like(f"{ident}@%")).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau kata sandi salah.",
        )

    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    """Ambil profil akun yang sedang aktif berdasarkan JWT token."""
    return UserOut.model_validate(current_user)

@router.post("/google")
def login_with_google(
    payload: GoogleLoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Memverifikasi Google ID Token khusus aktor Penulis.
    Jika email belum ada di database, akun otomatis dibuat dengan role='penulis',
    lalu server mengembalikan JWT PNB Press.
    """
    check_rate_limit(f"google_login:{get_client_ip(request)}", max_requests=15, window_seconds=60)

    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GOOGLE_CLIENT_ID belum dikonfigurasi pada server.",
        )

    try:
        idinfo = id_token.verify_oauth2_token(
            payload.credential,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=10,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Token Google tidak valid: {str(err)}",
        )

    if not idinfo.get("email_verified"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email Google belum terverifikasi.",
        )

    email = idinfo["email"].strip().lower()
    nama_google = idinfo.get("name") or email.split("@")[0]
    picture_google = idinfo.get("picture")

    user = db.query(User).filter(User.email == email).first()

    if user:
        # Cegah email Admin, Direktur, atau Mitra masuk lewat portal Penulis
        if user.role != "penulis":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Akun ini terdaftar sebagai '{user.role}'. Silakan login melalui portal resmi.",
            )
        updated = False
        if nama_google and (user.password_hash == "google_oauth_only" or not user.nama):
            if user.nama != nama_google:
                user.nama = nama_google
                updated = True
        if picture_google and user.picture != picture_google:
            user.picture = picture_google
            updated = True
        if updated:
            db.commit()
            db.refresh(user)
    else:
        # Daftarkan Penulis baru secara otomatis ke Supabase
        user = User(
            nama=nama_google,
            email=email,
            password_hash="google_oauth_only",
            role="penulis",
            picture=picture_google,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    access_token = create_access_token(user_id=user.id, email=user.email, role=user.role)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "nama": user.nama,
            "email": user.email,
            "role": user.role,
            "picture": user.picture,
        },
    }