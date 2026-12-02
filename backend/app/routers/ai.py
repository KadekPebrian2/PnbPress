from typing import List, Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, HTTPException, Request, status

from ..core.config import settings
from ..core.security import check_rate_limit, get_client_ip
from ..services.ai_engine import evaluate_manuscript_sync
from ..services.gemini_service import ask_gemini_or_fallback

router = APIRouter(prefix="/ai", tags=["Modul AI Lokal & Chatbot FR-16 (FR-04, FR-16)"])
public_chatbot_router = APIRouter(tags=["Chatbot Asisten Virtual PNB Press (FR-16)"])


class ChatHistoryItem(BaseModel):
    role: Optional[str] = None
    isMe: Optional[bool] = None
    text: str


class ChatRequest(BaseModel):
    message: Optional[str] = Field(default=None, min_length=1, max_length=1000)
    question: Optional[str] = Field(default=None, min_length=1, max_length=1000)
    history: List[ChatHistoryItem] = Field(default_factory=list)


class PreviewEvaluateRequest(BaseModel):
    judul: str = Field(..., min_length=3, max_length=255)
    deskripsi: str = Field(..., min_length=10)
    teks_naskah: str = Field(default="")
    pembanding: List[str] = Field(default_factory=list)


@router.get("/status")
def get_ai_status():
    """Cek kesiapan Modul AI Cek Naskah (NLP + Fuzzy Sugeno) dan Chatbot LLM FR-16."""
    return {
        "local_ai_engine": "Aktif (NLP Bahasa Indonesia + TF-IDF Cosine Similarity + Fuzzy Sugeno Orde Nol)",
        "chatbot_endpoint": "/api/chatbot",
        "gemini_free_api_configured": bool(settings.GEMINI_API_KEY),
        "gemini_model": settings.GEMINI_MODEL,
        "keterangan": (
            "Gemini Free API + System Prompt RAG PNB Press siap digunakan."
            if settings.GEMINI_API_KEY
            else "GEMINI_API_KEY belum diisi di backend/.env — AI Cek Naskah (NLP & Fuzzy) dan Chatbot RAG Guardrail lokal aktif penuh."
        ),
    }


@router.post("/evaluate-preview")
def preview_ai_screening(payload: PreviewEvaluateRequest, request: Request):
    """Uji langsung Modul AI Cek Naskah (NLP + Fuzzy Sugeno Orde Nol) pada teks/naskah."""
    check_rate_limit(f"ai_eval:{get_client_ip(request)}", max_requests=20, window_seconds=60)
    combined = f"{payload.judul}\n{payload.deskripsi}\n{payload.teks_naskah}"
    result = evaluate_manuscript_sync(file_path=None, metadata_text=combined, corpus_texts=payload.pembanding)
    return result


async def _handle_chatbot(payload: ChatRequest, request: Request):
    check_rate_limit(f"ai_chat:{get_client_ip(request)}", max_requests=30, window_seconds=60)
    user_message = (payload.message or payload.question or "").strip()
    if len(user_message) < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Pesan pertanyaan tidak boleh kosong.")
    history_dicts = [h.model_dump() for h in payload.history]
    return await ask_gemini_or_fallback(user_message, history=history_dicts)


@public_chatbot_router.post("/api/chatbot")
async def chatbot_prd_endpoint(payload: ChatRequest, request: Request):
    """
    FR-16 & Pembagian Tugas PRD:
    Endpoint API publik (POST /api/chatbot) yang menerima pesan dan riwayat sesi sementara
    dari Frontend (Halaman Publik / Dashboard Penulis), meneruskannya ke AI Chatbot + Guardrails,
    lalu mengembalikan balasan dalam format JSON.
    """
    return await _handle_chatbot(payload, request)


@router.post("/chat")
async def ai_chatbot_alias(payload: ChatRequest, request: Request):
    """Alias /api/v1/ai/chat untuk Chatbot PNB Press (FR-16)."""
    return await _handle_chatbot(payload, request)
