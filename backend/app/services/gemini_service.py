import re
from typing import Dict, List, Optional
from ..core.config import settings

# =====================================================================
# SYSTEM PROMPT & DOKUMEN PANDUAN PNB PRESS (FR-16 RAG Sederhana + Guardrails)
# =====================================================================
PNB_PRESS_SYSTEM_PROMPT = """
Anda adalah Asisten Virtual Resmi PNB Press (Unit Penerbitan Politeknik Negeri Bali).

KONTEKS PANDUAN ALUR KERJA & LAYANAN PNB PRESS:
1. Profil PNB Press:
   - Platform penerbitan buku ajar, monograf, buku referensi, modul praktikum, bunga rampai, dan buku umum berstandar Perpusnas RI milik Politeknik Negeri Bali (Gedung P3M, Kampus Bukit Jimbaran, Bali - 80364, email: press@pnb.ac.id).
   - Melayani 8 kategori asal penulis/jurusan: Teknologi Informasi (TI), Teknik Elektro (TE), Teknik Mesin (TM), Teknik Sipil (TS), Akuntansi (AK), Administrasi Bisnis (AB), Pariwisata (PAR), dan Umum / Eksternal.

2. Syarat & Pengajuan Naskah (FR-03):
   - Registrasi akun mandiri berlaku untuk Penulis (Dosen, Mahasiswa, Tendik, dan Umum/Eksternal).
   - Format berkas naskah mentah yang didukung: .docx atau .pdf (maks. 50 MB).
   - Penulis dapat memilih Penulis Tunggal atau Penulis Tim (Co-Author). Co-Author cukup diisi pada formulir dinamis tanpa wajib memiliki akun di sistem.
   - 6 Struktur Standar Buku: Halaman Judul, Kata Pengantar, Daftar Isi, Bab/Isi Utama, Daftar Pustaka, dan Profil Penulis.

3. Modul AI Cek Naskah (FR-04):
   - Sistem memproses naskah secara otomatis di latar belakang menggunakan NLP lokal (ekstraksi halaman PDF/DOCX, pengecekan 6 struktur buku, preprocessing Bahasa Indonesia + TF-IDF & Cosine Similarity untuk kemiripan internal) dan inferensi Logika Fuzzy Sugeno Orde Nol (output skor kelayakan 0-100 dengan aturan singleton 90 Lolos, 60 Cek Manual/Revisi Minor, 30 Tidak Memenuhi Standar).

4. Siklus 8 Status Penerbitan Naskah:
   1) Menunggu Pengecekan Awal -> Penulis mengajukan naskah + analisis AI selesai.
   2) Menunggu MoU Penulis -> Admin PNB menyetujui skrining awal & mengunggah template MoU untuk diunduh Penulis.
   3) MoU Diterima, Menunggu Review -> Penulis menandatangani MoU (basah/TTE) dan mengunggah kembali ke sistem.
   4) Menunggu Feedback Penulis -> Tim produksi menyelesaikan Draft Layout & Cover; sistem mengirim email notifikasi resmi atas nama PNB Press.
   5) Revisi Draft -> Penulis mengajukan catatan revisi; berkas draft perbaikan akan menimpa versi sebelumnya.
   6) Menunggu Pembayaran Administrasi -> Penulis menekan tombol ACC (Setujui Draft), lalu mentransfer biaya administrasi paket standar Rp 1.500.000 ke rekening resmi BLU Politeknik Negeri Bali (Bank BPD Bali / BNI 012-02-04-12345-6) dan mengunggah bukti transfer.
   7) Proses Pengajuan ISBN -> Admin memvalidasi bukti pembayaran; buku dapat tayang di Katalog Publik (status Pra-ISBN) sembari menunggu nomor ISBN dari Perpusnas RI.
   8) Selesai / Siap Terbit -> Nomor ISBN resmi Perpusnas RI telah tercatat dan tampil di Katalog Publik.

5. Pembelian Buku (FR-13):
   - Pengunjung dapat membuka Katalog Buku Publik tanpa login, membaca sinopsis & harga, lalu klik tombol "Beli via WA" untuk langsung terhubung ke WhatsApp distribusi dengan format pesan otomatis berisi Kode Referensi dan Judul Buku.

ATURAN KETAT (GUARDRAILS FR-16):
- HANYA jawab pertanyaan yang berkaitan dengan alur penerbitan, syarat naskah, MoU, skrining AI, draft, pembayaran, ISBN, katalog buku, dan penggunaan sistem PNB Press.
- TOLAK DENGAN SOPAN jika pengguna bertanya hal di luar konteks PNB Press (misalnya resep masakan, soal matematika/koding umum, politik, ramalan, hiburan, atau topik umum lainnya), dan arahkan kembali ke topik layanan penerbitan PNB Press.
- WHITE-LABEL (FR-08): Gunakan selalu sebutan "Tim Editorial / Tim Produksi PNB Press", jangan menyebut atau menyingkap nama pihak ketiga percetakan kepada penulis.
- Jawab dengan Bahasa Indonesia yang sopan, singkat, jelas, dan terstruktur.
""".strip()

# =====================================================================
# JAWABAN INSTAN UNTUK TOMBOL QUICK REPLY / FAQ CHIPS FRONTEND
# =====================================================================
_QUICK_FAQ_ANSWERS: Dict[str, str] = {
    "alur 8 tahap": (
        "Alur penerbitan di PNB Press terdiri dari 8 tahapan: "
        "(1) Menunggu Pengecekan Awal (AI & Admin), "
        "(2) Menunggu MoU Penulis, "
        "(3) MoU Diterima & Review Produksi, "
        "(4) Menunggu Feedback Penulis (Draft Layout & Cover), "
        "(5) Revisi Draft (bila perlu), "
        "(6) Menunggu Pembayaran Administrasi setelah ACC, "
        "(7) Proses Pengajuan ISBN & Tayang Katalog Pra-ISBN, hingga "
        "(8) Selesai / Siap Terbit ber-ISBN resmi Perpusnas RI."
    ),
    "syarat naskah": (
        "Klik \"Ajukan Naskah Baru\" di Dashboard Penulis. Unggah naskah (.docx/.pdf maks. 50 MB) "
        "yang memuat 6 struktur standar buku (Halaman Judul, Kata Pengantar, Daftar Isi, "
        "Bab/Isi Utama, Daftar Pustaka, Profil Penulis). Modul AI kami akan mengecek "
        "kelayakan awal secara otomatis."
    ),
    "proses mou & isbn": (
        "Setelah lolos verifikasi awal Admin, unduh template MoU pada tab 'Dokumen MoU' di Dashboard Penulis, "
        "tandatangani (basah/TTE), lalu unggah kembali dalam format PDF. Sedangkan pengajuan ISBN diproses "
        "setelah Anda menyetujui (ACC) draft dan mengunggah bukti transfer administrasi Rp 1.500.000; "
        "buku langsung tayang sebagai Pra-ISBN hingga nomor ISBN resmi Perpusnas RI terbit."
    ),
    "beli via wa": (
        "Untuk membeli buku terbitan PNB Press, buka halaman Katalog Buku Publik (tanpa perlu login), "
        "klik buku yang diminati untuk membaca sinopsis dan harga, lalu tekan tombol \"Beli via WA\". "
        "Anda akan langsung diarahkan ke WhatsApp dengan format pesan otomatis berisi Kode Referensi dan Judul Buku."
    ),
}

# Pengetahuan Lokal Terstruktur untuk mode fallback bila GEMINI_API_KEY belum diisi / offline
_LOCAL_RAG_KB = [
    (
        r"\b(halo|hai|hi|selamat\s*(pagi|siang|sore|malam)|assalamualaikum|om\s*swastiastu)\b",
        "Halo! Saya Asisten Virtual PNB Press Politeknik Negeri Bali. Ada yang bisa saya bantu seputar pengajuan naskah, alur 8 tahapan penerbitan, pengurusan ISBN, atau pembelian buku di katalog kami?"
    ),
    (
        r"\bmou\b.*\bisbn\b|\bisbn\b.*\bmou\b",
        _QUICK_FAQ_ANSWERS["proses mou & isbn"]
    ),
    (
        r"\b(co-author|tim|anggota|bersama|kelompok|penulis\s*pendamping)\b",
        "Pada form Pengajuan Naskah, pilih opsi 'Penulis Tim / Bersama'. Anda dapat menambahkan nama, jurusan, kategori (Dosen/Mahasiswa/Tendik/Umum), dan NIP/NIM/NIK anggota tim langsung tanpa mengharuskan anggota tim mendaftar akun PNB Press."
    ),
    (
        r"\b(mou|perjanjian|tandatangan|tanda\s*tangan|tte)\b",
        "Setelah naskah lolos verifikasi awal Admin, unduh template MoU resmi pada tab 'Dokumen MoU' di Dashboard Penulis. Tandatangani secara basah atau elektronik (TTE), lalu unggah kembali dalam format PDF agar naskah masuk ke antrean produksi layout dan cover."
    ),
    (
        r"\b(isbn|pra-isbn|perpusnas|katalog|tayang)\b",
        "Setelah bukti bayar divalidasi Admin, status berubah menjadi 'Proses Pengajuan ISBN' dan buku dapat langsung tayang di Katalog Publik (status Pra-ISBN). Setelah nomor ISBN resmi terbit dari Perpusnas RI dan diinput ke sistem, status menjadi 'Selesai / Siap Terbit'."
    ),
    (
        r"\b(biaya|bayar|pembayaran|harga\s*terbit|administrasi|transfer|rekening|blu|bukti|1\.?500)\b",
        "Biaya administrasi paket standar penerbitan vokasi PNB Press adalah Rp 1.500.000 yang dibayarkan setelah draft di-ACC. Transfer dilakukan ke rekening resmi BLU Politeknik Negeri Bali (Bank BPD Bali / BNI No. Rek: 012-02-04-12345-6), lalu unggah bukti transfer di menu 'Administrasi & Bayar'."
    ),
    (
        r"\b(draft|draf|revisi|acc|layout|cover|sampul|notifikasi)\b",
        "Setelah draf layout dan desain sampul selesai, sistem akan mengirimkan notifikasi email atas nama PNB Press. Anda dapat meninjaunya pada menu 'Tinjauan Draft' lalu memilih 'Ajukan Catatan Revisi' (file baru otomatis menimpa versi lama) atau tekan 'ACC' untuk lanjut ke tahap administrasi."
    ),
    (
        r"\b(beli|pesan|wa|whatsapp|harga\s*buku|distributor|stok)\b",
        _QUICK_FAQ_ANSWERS["beli via wa"]
    ),
    (
        r"\b(ai|fuzzy|sugeno|nlp|plagiasi|plagiarisme|kemiripan|tfidf|tf-idf|skor|cek\s*naskah|skrining)\b",
        "Modul AI Cek Naskah PNB Press bekerja otomatis secara asinkron saat naskah diunggah: menghitung jumlah halaman, memindai 6 struktur standar buku, mengukur kemiripan internal dengan TF-IDF & Cosine Similarity (stemming Sastrawi), lalu menghitung Skor Kelayakan Akhir (0–100) dengan Logika Fuzzy Sugeno Orde Nol (singleton 90 Lolos, 60 Cek Manual, 30 Tidak Memenuhi Standar)."
    ),
    (
        r"\b(kontak|alamat|email|lokasi|jam\s*kerja|hubungi|admin|sekretariat)\b",
        "Sekretariat Redaksi PNB Press berlokasi di Gedung P3M, Kampus Politeknik Negeri Bali, Bukit Jimbaran, Kuta Selatan, Badung, Bali - 80364. Email resmi: press@pnb.ac.id (Senin–Jumat, 08.00–16.00 WITA)."
    ),
    (
        r"\b(alur|tahap|tahapan|status|langkah|proses\s*terbit|cara\s*terbit|menerbitkan)\b",
        _QUICK_FAQ_ANSWERS["alur 8 tahap"]
    ),
    (
        r"\b(syarat|struktur|komponen|format|docx|pdf|halaman|ajukan|daftar\s*isi|pustaka|naskah)\b",
        _QUICK_FAQ_ANSWERS["syarat naskah"]
    ),
    (
        r"\b(login|register|daftar|akun|jurusan|umum|eksternal|role|peran|siapa\s*kamu)\b",
        "PNB Press melayani Penulis (Dosen, Mahasiswa, Tendik, Umum/Eksternal via daftar mandiri), Admin PNB Press, Tim Produksi, Direktur PNB, dan Pengunjung Publik. Penulis dari luar PNB dapat memilih jurusan 'Umum / Eksternal' saat mengajukan naskah."
    ),
]

# Kata kunci domain PNB Press untuk mendeteksi pertanyaan relevan vs di luar konteks (Guardrails)
_DOMAIN_KEYWORDS = re.compile(
    r"\b(pnb|press|buku|naskah|terbit|menerbitkan|penerbit|penerbitan|isbn|pra-isbn|mou|draft|draf|"
    r"revisi|acc|katalog|penulis|co-author|author|admin|direktur|jurusan|vokasi|politeknik|bali|"
    r"bayar|pembayaran|biaya|transfer|rekening|blu|ai|fuzzy|sugeno|nlp|plagiasi|plagiarisme|kemiripan|"
    r"beli|wa|whatsapp|login|daftar|register|akun|layout|cover|sampul|sinopsis|produksi|"
    r"dokumen|pdf|docx|kontak|alamat|email|panduan|faq|halo|hai|hi|terima\s*kasih|makasih)\b",
    re.IGNORECASE,
)


def guardrail_and_local_rag_reply(question: str) -> Dict[str, object]:
    """
    Mencocokkan pertanyaan dengan dokumen panduan PNB Press + menerapkan Guardrails
    agar menolak pertanyaan di luar konteks penerbitan PNB Press.
    """
    q_clean = question.strip()
    lower = q_clean.lower()

    # 1. Cek pola panduan PNB Press terlebih dahulu
    for pat, reply in _LOCAL_RAG_KB:
        if re.search(pat, lower):
            return {
                "provider": "local-rag-guardrail",
                "reply": reply,
                "off_topic_refused": False,
                "note": "Menggunakan Knowledge Base Panduan PNB Press.",
            }

    # 2. Guardrails: tolak sopan bila pertanyaan sama sekali di luar konteks PNB Press
    if not _DOMAIN_KEYWORDS.search(lower):
        return {
            "provider": "local-rag-guardrail",
            "reply": (
                "Maaf, saya adalah Asisten Virtual khusus PNB Press Politeknik Negeri Bali. "
                "Saya hanya dapat membantu menjawab pertanyaan seputar pengajuan naskah, alur penerbitan buku, "
                "dokumen MoU, pengecekan AI, pembayaran administrasi, ISBN, serta pembelian buku di Katalog PNB Press."
            ),
            "off_topic_refused": True,
            "note": "Guardrail FR-16 menolak topik di luar konteks penerbitan PNB Press.",
        }

    return {
        "provider": "local-rag-guardrail",
        "reply": (
            "Untuk pertanyaan spesifik mengenai status naskah atau penerbitan PNB Press tersebut, "
            "silakan periksa panduan FAQ di halaman utama / menu 'Panduan & FAQ' pada Dashboard Penulis, "
            "atau hubungi Sekretariat PNB Press melalui email press@pnb.ac.id."
        ),
        "off_topic_refused": False,
        "note": "Menggunakan fallback panduan PNB Press.",
    }


async def ask_gemini_or_fallback(
    question: str,
    history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, object]:
    """
    FR-16: Layanan AI Chatbot Asisten Virtual PNB Press (Hybrid FAQ Instan + Gemini API).
    - Jika pesan berasal dari klik tombol Quick Reply FAQ -> langsung jawab instan tanpa memakan kuota API.
    - Jika pesan ketik bebas & GEMINI_API_KEY diisi -> panggil Gemini API dengan System Prompt + Guardrails.
    - Jika GEMINI_API_KEY kosong atau API gagal -> otomatis fallback ke guardrail_and_local_rag_reply().
    """
    q_normalized = re.sub(r"\s+", " ", question.strip().lower())

    # Jalur 1: Jawaban instan untuk 4 tombol FAQ Chips di UI Frontend
    if q_normalized in _QUICK_FAQ_ANSWERS:
        return {
            "provider": "instant-faq-chip",
            "reply": _QUICK_FAQ_ANSWERS[q_normalized],
            "off_topic_refused": False,
            "note": "Jawaban instan dari Quick Reply FAQ PNB Press.",
        }

    # Jalur 2: Fallback lokal bila API Key belum dikonfigurasi
    if not settings.GEMINI_API_KEY:
        return guardrail_and_local_rag_reply(question)

    # Jalur 3: Gemini API untuk pertanyaan bebas (free-text) dengan riwayat sesi browser
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    )

    contents = []
    for item in (history or [])[-10:]:
        text_val = (item.get("text") or "").strip()
        if not text_val:
            continue
        is_user = item.get("role") == "user" or bool(item.get("isMe"))
        contents.append({
            "role": "user" if is_user else "model",
            "parts": [{"text": text_val}],
        })

    contents.append({"role": "user", "parts": [{"text": question.strip()}]})

    payload = {
        "system_instruction": {"parts": [{"text": PNB_PRESS_SYSTEM_PROMPT}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 512},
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
                return {
                    "provider": f"gemini:{settings.GEMINI_MODEL}",
                    "reply": text,
                    "off_topic_refused": False,
                    "note": "Gemini API + System Prompt RAG PNB Press aktif.",
                }
    except Exception:
        pass

    return guardrail_and_local_rag_reply(question)