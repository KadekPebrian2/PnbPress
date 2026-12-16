from typing import Optional
from pydantic import BaseModel, Field


class GoogleLoginRequest(BaseModel):
    credential: str = Field(
        ...,
        min_length=10,
        description="Google ID Token (credential) dari Google Identity Services",
    )


class RegisterPenulisRequest(BaseModel):
    """FR-01: Registrasi mandiri khusus peran Penulis."""
    nama: str = Field(..., min_length=2, max_length=150)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=4, max_length=128)
    confirm_password: str = Field(..., min_length=4, max_length=128)


class LoginRequest(BaseModel):
    """FR-01 & FR-02: Login menggunakan email/username dan kata sandi."""
    identifier: str = Field(..., description="Email atau username akun")
    password: str = Field(..., min_length=1)


class UserOut(BaseModel):
    id: str
    nama: str
    email: str
    role: str
    picture: Optional[str] = None

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut