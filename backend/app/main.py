from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from .core.config import settings
from .core.database import Base, SessionLocal, engine
from .routers import ai, auth, director, files, master, naskah
from .seed import seed_initial_data
from .services.storage_service import ensure_storage_dirs


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Inisialisasi tabel PostgreSQL/SQLite, direktori storage, dan seeder PRD saat startup."""
    Base.metadata.create_all(bind=engine)
    try:
        inspector = inspect(engine)
        if "users" in inspector.get_table_names():
            user_cols = [col["name"] for col in inspector.get_columns("users")]
            if "picture" not in user_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE users ADD COLUMN picture TEXT"))
    except Exception as exc:
        print(f"[WARN] Gagal migrasi kolom users.picture: {exc}")

    try:
        inspector = inspect(engine)
        if "naskah" in inspector.get_table_names():
            naskah_cols = {col["name"] for col in inspector.get_columns("naskah")}
            missing_mou_pay = (
                "catatan_rekening_pengirim" not in naskah_cols
                or "is_payment_verified" not in naskah_cols
            )
            if missing_mou_pay:
                with engine.begin() as conn:
                    if "catatan_rekening_pengirim" not in naskah_cols:
                        conn.execute(
                            text("ALTER TABLE naskah ADD COLUMN catatan_rekening_pengirim TEXT")
                        )
                    if "is_payment_verified" not in naskah_cols:
                        conn.execute(
                            text(
                                "ALTER TABLE naskah ADD COLUMN is_payment_verified "
                                "BOOLEAN NOT NULL DEFAULT FALSE"
                            )
                        )
    except Exception as exc:
        print(f"[WARN] Gagal migrasi kolom pembayaran naskah: {exc}")

    ensure_storage_dirs()
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "REST API & Modul AI Cek Naskah (NLP Lokal + Logika Fuzzy Sugeno Orde Nol + Gemini Free Opsional) "
        "untuk Sistem Informasi Penerbitan Buku & Katalog Digital PNB Press — Politeknik Negeri Bali."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# 1. Proteksi CORS terbatasi hanya untuk origin Frontend resmi
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


# 2. HTTP Security Headers Middleware (Anti Clickjacking, Anti MIME-Sniffing)
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


# Mount REST API v1 routers (/api/v1/...)
app.include_router(auth.router, prefix=settings.API_PREFIX)
app.include_router(master.router, prefix=settings.API_PREFIX)
app.include_router(naskah.router, prefix=settings.API_PREFIX)
app.include_router(files.router, prefix=settings.API_PREFIX)
app.include_router(director.router, prefix=settings.API_PREFIX)
app.include_router(ai.router, prefix=settings.API_PREFIX)
app.include_router(ai.public_chatbot_router)  # FR-16: POST /api/chatbot


@app.get("/", tags=["Root"])
def read_root():
    """Halaman status utama Backend PNB Press."""
    return {
        "status": "running",
        "service": settings.APP_NAME,
        "message": "Backend REST API PNB Press aktif. Buka /docs untuk dokumentasi Swagger interaktif.",
        "docs_url": "/docs",
        "health_url": "/health",
        "katalog_publik_url": f"{settings.API_PREFIX}/katalog",
    }


@app.get("/health", tags=["Health Check"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "api_prefix": settings.API_PREFIX,
        "storage_mode": settings.STORAGE_MODE,
        "gemini_free_api_configured": bool(settings.GEMINI_API_KEY),
    }