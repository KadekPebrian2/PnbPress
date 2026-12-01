from pydantic import BaseModel, Field
from fastapi import APIRouter, Request

from ..core.config import settings
from ..core.security import check_rate_limit, get_client_ip
from ..services.ai_engine import evaluate_manuscript_sync
from ..services.gemini_service import ask_gemini_or_fallback

router = APIRouter(prefix="/ai", tags=["Modul AI Lokal & Gemini Opsional (FR-04)"])


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=800)


class PreviewEvaluateRequest(BaseModel):
    judul: str = Field(..., min_length=3, max_length=255)
    deskripsi: str = Field(..., min_length=10)
    teks_naskah: str = Field(default="")


@router.get("/status")
def get_ai_status():
    """Cek kesiapan Modul AI Lokal (NLP + Fuzzy Sugeno) dan opsional Gemini API Free Tier."""
    return {
        "local_ai_engine": "Aktif (NLP Bahasa Indonesia + TF-IDF Cosine Similarity + Fuzzy Sugeno Orde Nol)",
        "gemini_free_api_configured": bool(settings.GEMINI_API_KEY),
        "gemini_model": settings.GEMINI_MODEL,
        "keterangan": (
            "Gemini Free API siap digunakan."
            if settings.GEMINI_API_KEY
            else "GEMINI_API_KEY belum diisi di backend/.env — Modul AI Utama (NLP & Fuzzy Sugeno PRD) tetap aktif penuh secara lokal."
        ),
    }


@router.post("/evaluate-preview")
def preview_ai_screening(payload: PreviewEvaluateRequest, request: Request):
    """Uji langsung Modul AI Cek Naskah (NLP + Fuzzy Sugeno Orde Nol) pada teks/naskah."""
    check_rate_limit(f"ai_eval:{get_client_ip(request)}", max_requests=20, window_seconds=60)
    combined = f"{payload.judul}\n{payload.deskripsi}\n{payload.teks_naskah}"
    result = evaluate_manuscript_sync(file_path=None, metadata_text=combined, corpus_texts=[])
    return result


@router.post("/chat")
async def ai_chatbot(payload: ChatRequest, request: Request):
    """Endpoint Chatbot Publik PNB Press (memakai Gemini Free Tier bila key diisi, atau KB lokal)."""
    check_rate_limit(f"ai_chat:{get_client_ip(request)}", max_requests=25, window_seconds=60)
    return await ask_gemini_or_fallback(payload.question)
