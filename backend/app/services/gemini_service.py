import re
from typing import Dict
from ..core.config import settings

# Knowledge Base lokal jika GEMINI_API_KEY (Free Tier) belum diisi di backend/.env
_LOCAL_KB = [
    (r"isbn", "PNB Press membantu pengurusan ISBN sesuai standar bibliografi Perpusnas RI setelah draf disetujui dan administrasi divalidasi."),
    (r"naskah|ajukan|terbit", "Klik 'Ajukan Naskah Baru' di Portal Penulis, unggah file .docx/.pdf, dan Modul AI (NLP + Fuzzy Sugeno) akan menganalisis kelayakan awal secara otomatis."),
    (r"mou|perjanjian", "Setelah naskah lolos skrining awal, Admin PNB Press mengunggah template MoU untuk Anda unduh, tandatangani (basah/TTE), dan unggah kembali."),
    (r"biaya|bayar|rekening", "Biaya administrasi paket standar penerbitan vokasi sebesar Rp 1.500.000 ditransfer ke rekening resmi BLU Politeknik Negeri Bali."),
    (r"beli|wa|whatsapp", "Klik tombol 'Beli via WA' pada katalog buku publik untuk memesan langsung ke distributor resmi."),
    (r"kontak|alamat|email", "Sekretariat PNB Press, Gedung P3M Politeknik Negeri Bali, Kampus Bukit Jimbaran. Email: press@pnb.ac.id."),
]


async def ask_gemini_or_fallback(question: str, context_hint: str = "") -> Dict[str, str]:
    """
    Layanan AI Asisten & Ringkasan Editorial menggunakan Google Gemini API Free Tier.
    - Jika GEMINI_API_KEY diisi di backend/.env -> memanggil Gemini REST API secara aman dari backend.
    - Jika GEMINI_API_KEY masih kosong -> otomatis fallback ke Knowledge Base lokal PNB Press
      dan memberi keterangan status agar aplikasi tetap berjalan normal.
    """
    if not settings.GEMINI_API_KEY:
        lower = question.lower()
        answer = (
            "Terima kasih atas pertanyaan Anda. Untuk informasi lebih lanjut seputar penerbitan "
            "buku ber-ISBN di PNB Press Politeknik Negeri Bali, silakan hubungi press@pnb.ac.id."
        )
        for pat, reply in _LOCAL_KB:
            if re.search(pat, lower):
                answer = reply
                break
        return {
            "provider": "local-kb-fallback",
            "reply": answer,
            "note": "GEMINI_API_KEY belum diisi di backend/.env (masih menggunakan mode lokal gratis).",
        }

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    )
    system_prompt = (
        "Anda adalah asisten resmi penerbitan PNB Press Politeknik Negeri Bali. "
        "Jawab pertanyaan secara ringkas, ramah, dalam Bahasa Indonesia yang formal dan akurat sesuai alur 8 status PNB Press. "
        "Jangan pernah menyebut nama mitra percetakan pihak ketiga kepada penulis (tetap white-label atas nama PNB Press)."
    )
    full_prompt = f"{system_prompt}\n\nKonteks: {context_hint}\nPertanyaan: {question}"

    payload = {
        "contents": [{"parts": [{"text": full_prompt}]}],
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 512},
    }

    try:
        import httpx

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
                .strip()
            )
            if text:
                return {"provider": f"gemini:{settings.GEMINI_MODEL}", "reply": text, "note": "Gemini API Free Tier aktif."}
    except Exception:
        pass

    return {
        "provider": "local-kb-fallback",
        "reply": "Layanan AI eksternal sedang sibuk. Silakan cek panduan FAQ atau hubungi Sekretariat PNB Press (press@pnb.ac.id).",
        "note": "Fallback otomatis karena koneksi Gemini API gagal atau kuota limit.",
    }
