import os
from pathlib import Path
from typing import List

try:
    from dotenv import load_dotenv
except ImportError:
    def load_dotenv(*args, **kwargs):
        return False

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

_DEFAULT_SECRETS = {
    "",
    "dev-pnb-press-jwt-secret-key-2025",
    "dev-pnb-press-signed-url-secret-2025",
    "ganti-dengan-secret-key-minimal-32-karakter",
    "ganti-dengan-signed-url-secret-minimal-32-karakter",
}


class Settings:
    """
    Pusat konfigurasi aplikasi Backend PNB Press dari file backend/.env.
    Semua kredensial rahasia (Database, JWT Secret, SMTP, Gemini API Key) hanya
    disimpan di sisi server dan tidak pernah diekspos ke folder frontend/.
    """

    APP_NAME: str = os.getenv("APP_NAME", "PNB Press API")
    API_PREFIX: str = os.getenv("API_PREFIX", "/api/v1")
    DEBUG: bool = os.getenv("DEBUG", "true").lower() == "true"

    # Database (PostgreSQL Supabase/Neon di production, SQLite lokal sebagai default dev)
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'pnb_press.db'}")

    # Auth JWT, Google OAuth & Signed URL
    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "dev-pnb-press-jwt-secret-key-2025")
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))
    SIGNED_URL_SECRET: str = os.getenv("SIGNED_URL_SECRET", "dev-pnb-press-signed-url-secret-2025")
    SIGNED_URL_EXPIRE_SECONDS: int = int(os.getenv("SIGNED_URL_EXPIRE_SECONDS", "900"))

    # CORS Origins
    CORS_ORIGINS: List[str] = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if o.strip() and o.strip() != "*"
    ]

    # Object Storage (Local atau Supabase Storage Bucket)
    STORAGE_MODE: str = os.getenv("STORAGE_MODE", "local")
    LOCAL_STORAGE_DIR: Path = Path(os.getenv("LOCAL_STORAGE_DIR", str(BASE_DIR / "storage")))
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "")
    SUPABASE_PRIVATE_BUCKET: str = os.getenv("SUPABASE_PRIVATE_BUCKET", "pnb-private-docs")
    SUPABASE_PUBLIC_BUCKET: str = os.getenv("SUPABASE_PUBLIC_BUCKET", "pnb-public-covers")

    # Opsional: Gemini API Free Tier (aistudio.google.com) untuk Chatbot/Review Ringkasan
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()

    # White-Label SMTP Email Service (FR-08)
    SMTP_ENABLED: bool = os.getenv("SMTP_ENABLED", "false").lower() == "true"
    SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "press@pnb.ac.id")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    MAIL_FROM_NAME: str = os.getenv("MAIL_FROM_NAME", "PNB Press - Politeknik Negeri Bali")
    MAIL_FROM_EMAIL: str = os.getenv("MAIL_FROM_EMAIL", "press@pnb.ac.id")

    # WhatsApp Integration (FR-13)
    WHATSAPP_CS_NUMBER: str = os.getenv("WHATSAPP_CS_NUMBER", "6281234567890")

    def validate_security(self) -> None:
        """Cegah deployment production menggunakan kunci rahasia bawaan (default)."""
        if not self.DEBUG:
            if self.JWT_SECRET_KEY in _DEFAULT_SECRETS or len(self.JWT_SECRET_KEY) < 32:
                raise RuntimeError("KEAMANAN: JWT_SECRET_KEY wajib diisi minimal 32 karakter acak saat DEBUG=false!")
            if self.SIGNED_URL_SECRET in _DEFAULT_SECRETS or len(self.SIGNED_URL_SECRET) < 32:
                raise RuntimeError("KEAMANAN: SIGNED_URL_SECRET wajib diisi minimal 32 karakter acak saat DEBUG=false!")


settings = Settings()
settings.validate_security()