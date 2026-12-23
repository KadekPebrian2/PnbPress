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

2. Cara Membuat Akun & Keamanan Akun PNB Press:
- Langkah Membuat Akun (Registrasi Mandiri):
     1) Buka halaman utama web PNB Press lalu klik tombol "Daftar" atau "Masuk / Register".
     2) Pilih formulir registrasi Penulis (terbuka untuk Dosen, Mahasiswa, Tendik PNB, maupun Umum/Eksternal).
     3) Lengkapi data diri meliputi nama lengkap, email aktif, nomor identitas (NIP/NIM/NIK), asal jurusan/institusi, dan kata sandi (password).
     4) Kirim formulir pendaftaran, lalu login menggunakan email dan kata sandi yang telah didaftarkan untuk masuk ke Dashboard Penulis.
- Fitur Keamanan Akun & Privasi Data:
  - Enkripsi Kata Sandi: Password pengguna tidak pernah disimpan dalam teks biasa, melainkan di-hash menggunakan algoritma kriptografi aman di server.
  - Otentikasi Token (JWT): Setiap sesi login dilindungi token otentikasi terverifikasi agar akun tidak dapat diakses pihak tanpa izin.
  - Pembatasan Akses (Rate Limiting & RBAC): Sistem membatasi percobaan request berulang untuk mencegah penyalahgunaan/brute-force, serta memisahkan hak akses antar peran (Penulis, Admin, Tim Produksi, Direktur).
  - Privasi Percakapan Chatbot: Riwayat tanya-jawab chatbot hanya disimpan sementara di browser pengguna (sessionStorage) dan tidak disimpan ke database server.

3. Syarat & Pengajuan Naskah (FR-03):
- Format berkas naskah mentah yang didukung: .docx atau .pdf (maks. 50 MB).
  - Penulis dapat memilih Penulis Tunggal atau Penulis Tim (Co-Author). Co-Author tidak wajib memiliki akun di web PNB Press; cukup diisi pada formulir dinamis oleh Penulis Utama.
  - 6 Struktur Standar Buku: Halaman Judul, Kata Pengantar, Daftar Isi, Bab/Isi Utama, Daftar Pustaka, dan Profil Penulis.

4. Modul AI Cek Naskah (FR-04):
- Sistem memproses naskah secara otomatis di latar belakang menggunakan NLP lokal (ekstraksi halaman PDF/DOCX, pengecekan 6 struktur buku, preprocessing Bahasa Indonesia + TF-IDF & Cosine Similarity untuk kemiripan internal) dan inferensi Logika Fuzzy Sugeno Orde Nol (output skor kelayakan 0-100 dengan aturan singleton 90 Lolos, 60 Cek Manual/Revisi Minor, 30 Tidak Memenuhi Standar).

5. Siklus 8 Status Penerbitan Naskah:
   1) Menunggu Pengecekan Awal -> Penulis mengajukan naskah + analisis AI selesai.
   2) Menunggu MoU Penulis -> Admin PNB menyetujui skrining awal & menyediakan template MoU (auto-generate PDF atau unggah manual). Penulis menandatangani MoU (basah/TTE), mentransfer biaya administrasi paket standar Rp 1.500.000 ke rekening resmi BLU Politeknik Negeri Bali (Bank BPD Bali / BNI 012-02-04-12345-6), lalu mengunggah MoU bertanda tangan beserta bukti transfer (dan catatan rekening pengirim bila ada).
   3) Menunggu Verifikasi MoU Admin -> Admin PNB memverifikasi kelengkapan MoU bertanda tangan dan bukti pembayaran sebelum meneruskan naskah ke tim produksi.
   4) MoU Diterima, Menunggu Review -> MoU dan pembayaran telah diverifikasi Admin; naskah masuk antrean Tim Editorial & Produksi PNB Press (editing, layouting, dan desain cover).
   5) Menunggu Feedback Penulis -> Tim produksi menyelesaikan Draft Layout & Cover; sistem mengirim email notifikasi resmi atas nama PNB Press.
   6) Revisi Draft -> Penulis mengajukan catatan revisi; berkas draft perbaikan akan menimpa versi sebelumnya.
   7) Proses Pengajuan ISBN -> Penulis menekan tombol ACC (Setujui Draft); karena pembayaran sudah diverifikasi pada tahap MoU, naskah langsung masuk pengajuan ISBN (dan dapat tayang di Katalog Publik sebagai Pra-ISBN setelah diaktifkan Admin).
   8) Selesai / Siap Terbit -> Nomor ISBN resmi Perpusnas RI telah tercatat dan tampil di Katalog Publik.

6. Pembelian Buku (FR-13):
- Pengunjung dapat membuka Katalog Buku Publik tanpa login, membaca sinopsis & harga, lalu klik tombol "Beli via WA" untuk langsung terhubung ke WhatsApp distribusi dengan format pesan otomatis berisi Kode Referensi dan Judul Buku.

ATURAN KETAT (GUARDRAILS FR-16):
- HANYA jawab pertanyaan yang berkaitan dengan akun, alur penerbitan, syarat naskah, MoU, skrining AI, draft, pembayaran, ISBN, katalog buku, dan penggunaan sistem PNB Press.
- TOLAK DENGAN SOPAN jika pengguna bertanya hal di luar konteks PNB Press (misalnya resep masakan, soal matematika/koding umum, politik, ramalan, hiburan, atau topik umum lainnya), dan arahkan kembali ke topik layanan penerbitan PNB Press.
- WHITE-LABEL (FR-08): Gunakan selalu sebutan "Tim Editorial / Tim Produksi PNB Press", jangan menyebut atau menyingkap nama pihak ketiga percetakan kepada penulis.

ATURAN FORMAT TAMPILAN CHAT (WAJIB DIPATUHI):
- Jawab dengan Bahasa Indonesia yang sopan, lengkap, dan terstruktur rapi (maksimal 180 kata).
- Jika menjelaskan langkah-langkah, tahapan, atau urutan proses, WAJIB gunakan daftar bernomor per baris (1., 2., 3.).
- Jika menyebutkan syarat, fitur, dokumen, atau rincian poin, WAJIB gunakan simbol bullet (•) per baris.
- Pisahkan paragraf pembuka, setiap sub-bagian poin, dan kalimat penutup dengan satu baris kosong.
- DILARANG menggunakan tanda bintang ganda (**), tanda bintang tunggal (*), atau tanda pagar (###) karena antarmuka chat tidak merender Markdown.
""".strip()

# =====================================================================
# JAWABAN KANONIKAL TERSTRUKTUR (7 FAQ PUBLIK + 4 TOMBOL QUICK REPLY)
# =====================================================================
_ANS_ALUR_8_TAHAP = (
    "Alur penerbitan buku di PNB Press terdiri dari 8 tahapan:\n\n"
    "1. Menunggu Pengecekan Awal (Skrining AI & Admin)\n"
    "2. Menunggu MoU Penulis (Unduh MoU, TTD, bayar & unggah bukti transfer)\n"
    "3. Menunggu Verifikasi MoU Admin (cek MoU & bukti pembayaran)\n"
    "4. MoU Diterima, Menunggu Review (proses editing, layout & cover)\n"
    "5. Menunggu Feedback Penulis (tinjauan Draft Layout & Cover)\n"
    "6. Revisi Draft (bila diperlukan)\n"
    "7. Proses Pengajuan ISBN (langsung setelah ACC Draft)\n"
    "8. Selesai / Siap Terbit ber-ISBN resmi Perpusnas RI"
)

_ANS_BELI_KATALOG = (
    "Cara memesan buku ber-ISBN di Katalog PNB Press:\n\n"
    "1. Buka halaman Katalog Buku Publik (tanpa perlu login).\n"
    "2. Klik buku yang diminati untuk membaca sinopsis dan harga.\n"
    "3. Tekan tombol \"Beli via WA\" untuk terhubung langsung ke WhatsApp distribusi dengan format pesan otomatis (Kode Referensi & Judul Buku)."
)

_ANS_CO_AUTHOR = (
    "Ketentuan akun untuk Penulis Pendamping (Co-Author):\n\n"
    "• Tidak wajib memiliki akun di web PNB Press.\n"
    "• Hanya Penulis Utama (koresponden) yang wajib mendaftar akun dan mengunggah naskah.\n"
    "• Pada form Pengajuan Naskah, pilih opsi \"Penulis Tim / Bersama\" lalu isikan nama, jurusan, kategori, dan NIP/NIM/NIK anggota tim langsung pada formulir."
)

_ANS_MODUL_AI = (
    "Modul AI Cek Naskah PNB Press bekerja otomatis saat naskah diunggah melalui 4 tahap:\n\n"
    "1. Ekstraksi dokumen PDF/DOCX dan penghitungan jumlah halaman.\n"
    "2. Pemindaian kelengkapan 6 struktur standar buku.\n"
    "3. Pengukuran kemiripan teks internal menggunakan TF-IDF & Cosine Similarity (stemming Bahasa Indonesia Sastrawi).\n"
    "4. Penilaian kelayakan akhir (0–100) dengan Logika Fuzzy Sugeno Orde Nol (90: Lolos, 60: Cek Manual/Revisi Minor, 30: Tidak Memenuhi Standar)."
)

_ANS_MOU = (
    "Waktu dan alur penyelesaian dokumen Perjanjian Kerjasama (MoU):\n\n"
    "1. Template MoU tersedia setelah naskah lolos verifikasi awal Admin PNB Press (dibuat otomatis oleh sistem atau diunggah Admin).\n"
    "2. Buka tab \"Dokumen MoU\" di Dashboard Penulis dan unduh template MoU resmi.\n"
    "3. Tandatangani dokumen (basah atau TTE) dalam format PDF, lalu unggah kembali bersamaan dengan bukti pembayaran administrasi (serta catatan rekening pengirim bila diperlukan) untuk diverifikasi Admin sebelum masuk produksi."
)

_ANS_TAYANG_KATALOG = (
    "Waktu penayangan buku di Katalog Publik PNB Press:\n\n"
    "1. Buku dapat mulai tayang di Katalog Publik dengan status \"Pra-ISBN\" setelah diaktifkan oleh Admin pada tahap penerbitan (pembayaran telah diverifikasi di tahap MoU).\n"
    "2. Setelah nomor ISBN resmi terbit dari Perpusnas RI dan diinput ke sistem, status buku diperbarui menjadi \"Selesai / Siap Terbit\"."
)

_ANS_BIAYA_ADMIN = (
    "Rincian biaya administrasi penerbitan dan mekanismenya:\n\n"
    "• Nominal Biaya: Rp 1.500.000 (paket standar penerbitan vokasi).\n"
    "• Waktu Pembayaran: Dilakukan pada tahap pengiriman MoU bertanda tangan, sebelum naskah diteruskan ke proses layout & desain cover.\n"
    "• Rekening Tujuan: BLU Politeknik Negeri Bali (Bank BPD Bali / BNI No. Rek: 012-02-04-12345-6).\n"
    "• Konfirmasi: Unggah bukti transfer bersamaan dengan dokumen MoU bertanda tangan di Dashboard Penulis (boleh menyertakan catatan rekening pengirim)."
)

_ANS_SYARAT_NASKAH = (
    "Berikut syarat dan cara pengajuan naskah baru di PNB Press:\n\n"
    "• Menu Pengajuan: Klik \"Ajukan Naskah Baru\" di Dashboard Penulis.\n"
    "• Format & Ukuran: File .docx atau .pdf (maksimal 50 MB).\n"
    "• Wajib memuat 6 struktur standar buku:\n"
    "  1. Halaman Judul\n"
    "  2. Kata Pengantar\n"
    "  3. Daftar Isi\n"
    "  4. Bab / Isi Utama\n"
    "  5. Daftar Pustaka\n"
    "  6. Profil Penulis\n\n"
    "Setelah diunggah, Modul AI kami akan mengecek kelayakan awal naskah secara otomatis."
)

_ANS_MOU_DAN_ISBN = (
    "Berikut ketentuan dokumen MoU dan pengurusan ISBN di PNB Press:\n\n"
    "• Proses MoU & Pembayaran:\n"
    "  1. Unduh template MoU pada tab \"Dokumen MoU\" setelah lolos verifikasi awal Admin.\n"
    "  2. Tandatangani secara basah atau TTE (PDF), lalu unggah kembali bersama bukti transfer administrasi Rp 1.500.000 untuk diverifikasi Admin.\n\n"
    "• Proses Pengajuan ISBN:\n"
    "  1. Setelah Draft Layout & Cover selesai ditinjau, tekan tombol ACC.\n"
    "  2. Karena pembayaran sudah diverifikasi pada tahap MoU, naskah langsung masuk tahap Proses Pengajuan ISBN hingga nomor ISBN resmi Perpusnas RI terbit."
)

_QUICK_FAQ_ANSWERS: Dict[str, str] = {
    # 4 Tombol Quick Reply Chips di Widget Chat
    "alur 8 tahap": _ANS_ALUR_8_TAHAP,
    "syarat naskah": _ANS_SYARAT_NASKAH,
    "proses mou & isbn": _ANS_MOU_DAN_ISBN,
    "beli via wa": _ANS_BELI_KATALOG,

    # 7 Pertanyaan Lengkap FAQ Publik PNB Press
    "bagaimana alur 8 tahapan penerbitan buku di pnb press": _ANS_ALUR_8_TAHAP,
    "bagaimana cara membeli buku ber-isbn di katalog pnb press": _ANS_BELI_KATALOG,
    "apakah penulis pendamping (co-author) wajib memiliki akun di web pnb press": _ANS_CO_AUTHOR,
    "bagaimana cara kerja modul ai cek naskah (nlp lokal & logika fuzzy sugeno)": _ANS_MODUL_AI,
    "kapan dokumen perjanjian kerjasama (mou) dapat diunduh dan ditandatangani": _ANS_MOU,
    "kapan buku saya akan mulai tayang di katalog publik pnb press": _ANS_TAYANG_KATALOG,
    "berapa biaya administrasi penerbitan dan bagaimana mekanismenya": _ANS_BIAYA_ADMIN,
}

# Pengetahuan Lokal Terstruktur untuk mode fallback bila GEMINI_API_KEY belum diisi / offline
_LOCAL_RAG_KB = [
    (
        r"\b(halo|hai|hi|selamat\s*(pagi|siang|sore|malam)|assalamualaikum|om\s*swastiastu)\b",
        "Halo! Saya Asisten Virtual PNB Press Politeknik Negeri Bali.\n\n"
        "Silakan pilih topik atau tanyakan seputar:\n"
        "• Syarat & pengajuan naskah baru\n"
        "• Alur 8 tahapan penerbitan buku\n"
        "• Dokumen MoU, revisi draft, & pengurusan ISBN\n"
        "• Pembelian buku melalui Katalog PNB Press",
    ),
    (r"\bmou\b.*\bisbn\b|\bisbn\b.*\bmou\b", _ANS_MOU_DAN_ISBN),
    (r"\b(co-author|tim|anggota|bersama|kelompok|penulis\s*pendamping)\b", _ANS_CO_AUTHOR),
    (r"\b(mou|perjanjian|tandatangan|tanda\s*tangan|tte)\b", _ANS_MOU),
    (r"\b(isbn|pra-isbn|perpusnas|katalog|tayang)\b", _ANS_TAYANG_KATALOG),
    (r"\b(biaya|bayar|pembayaran|harga\s*terbit|administrasi|transfer|rekening|blu|bukti|1\.?500)\b", _ANS_BIAYA_ADMIN),
    (
        r"\b(draft|draf|revisi|acc|layout|cover|sampul|notifikasi)\b",
        "Alur peninjauan Draft Layout & Cover:\n\n"
        "1. Tim Produksi PNB Press menyelesaikan layout & desain sampul, lalu sistem mengirim notifikasi email resmi.\n"
        "2. Buka menu \"Tinjauan Draft\" di Dashboard Penulis untuk memeriksa hasilnya.\n"
        "3. Pilih \"Ajukan Catatan Revisi\" jika masih ada perbaikan (file revisi otomatis menggantikan versi lama), atau klik \"ACC\" agar naskah langsung masuk ke tahap Proses Pengajuan ISBN.",
    ),
    (r"\b(beli|pesan|wa|whatsapp|harga\s*buku|distributor|stok)\b", _ANS_BELI_KATALOG),
    (r"\b(ai|fuzzy|sugeno|nlp|plagiasi|plagiarisme|kemiripan|tfidf|tf-idf|skor|cek\s*naskah|skrining)\b", _ANS_MODUL_AI),
    (
        r"\b(kontak|alamat|email|lokasi|jam\s*kerja|hubungi|admin|sekretariat)\b",
        "Kontak & Sekretariat Redaksi PNB Press:\n\n"
        "• Alamat: Gedung P3M, Kampus Politeknik Negeri Bali, Bukit Jimbaran, Kuta Selatan, Badung, Bali - 80364\n"
        "• Email Resmi: press@pnb.ac.id\n"
        "• Jam Layanan: Senin–Jumat, 08.00–16.00 WITA",
    ),
    (r"\b(alur|tahap|tahapan|status|langkah|proses\s*terbit|cara\s*terbit|menerbitkan)\b", _ANS_ALUR_8_TAHAP),
    (r"\b(syarat|struktur|komponen|format|docx|pdf|halaman|ajukan|daftar\s*isi|pustaka|naskah)\b", _ANS_SYARAT_NASKAH),
    (
        r"\b(login|register|daftar|akun|jurusan|umum|eksternal|role|peran|aman|keamanan|password|sandi)\b",
        "Panduan pembuatan & keamanan akun di PNB Press:\n\n"
        "1. Cara Membuat Akun:\n"
        "• Klik tombol \"Daftar\" atau \"Masuk / Register\" di halaman utama PNB Press.\n"
        "• Pilih registrasi Penulis (Dosen, Mahasiswa, Tendik, atau Umum/Eksternal).\n"
        "• Isi nama lengkap, email aktif, NIP/NIM/NIK, jurusan/institusi, dan kata sandi, lalu login.\n\n"
        "2. Keamanan Akun Anda:\n"
        "• Password di-hash menggunakan enkripsi aman di server.\n"
        "• Sesi login dilindungi token JWT, pembatasan percobaan request (rate limiting), serta pemisahan hak akses berbasis peran.",
    ),
]

# Kata kunci domain PNB Press untuk mendeteksi pertanyaan relevan vs di luar konteks (Guardrails)
_DOMAIN_KEYWORDS = re.compile(
    r"\b(pnb|press|buku|naskah|terbit|menerbitkan|penerbit|penerbitan|isbn|pra-isbn|mou|draft|draf|"
    r"revisi|acc|katalog|penulis|co-author|author|admin|direktur|jurusan|vokasi|politeknik|bali|"
    r"bayar|pembayaran|biaya|transfer|rekening|blu|ai|fuzzy|sugeno|nlp|plagiasi|plagiarisme|kemiripan|"
    r"beli|wa|whatsapp|login|daftar|register|akun|layout|cover|sampul|sinopsis|produksi|"
    r"dokumen|pdf|docx|kontak|alamat|email|panduan|faq|halo|hai|hi|terima\s*kasih|makasih|aman|keamanan|password|sandi)\b",
    re.IGNORECASE,
)


def _normalize_faq_key(text: str) -> str:
    """Menyamakan format pertanyaan (menghapus nomor urut '1.' di depan, tanda baca akhir, dan spasi ganda)."""
    cleaned = text.strip().lower()
    cleaned = re.sub(r"^\d+[\.\)]\s*", "", cleaned)
    cleaned = re.sub(r"[?!.]+$", "", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def _clean_chat_formatting(text: str) -> str:
    """
    Membersihkan simbol Markdown mentah (** atau ###) dan menyeragamkan bullet list
    agar teks balasan tampil rapi di komponen gelembung chat Frontend.
    """
    cleaned = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    cleaned = re.sub(r"^#{1,6}\s+", "", cleaned, flags=re.MULTILINE)
    cleaned = re.sub(r"^\s*[\*\-]\s+", "• ", cleaned, flags=re.MULTILINE)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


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
                "Maaf, saya adalah Asisten Virtual khusus PNB Press Politeknik Negeri Bali.\n\n"
                "Saya hanya dapat membantu menjawab pertanyaan seputar:\n"
                "• Syarat & pengajuan naskah buku\n"
                "• Alur 8 tahapan penerbitan & dokumen MoU\n"
                "• Pengecekan AI, revisi draft, pembayaran, & pengurusan ISBN\n"
                "• Pembelian buku di Katalog PNB Press"
            ),
            "off_topic_refused": True,
            "note": "Guardrail FR-16 menolak topik di luar konteks penerbitan PNB Press.",
        }

    return {
        "provider": "local-rag-guardrail",
        "reply": (
            "Untuk pertanyaan spesifik mengenai status naskah atau penerbitan PNB Press tersebut, "
            "silakan periksa menu \"Panduan & FAQ\" pada Dashboard Penulis atau hubungi Sekretariat PNB Press melalui email press@pnb.ac.id."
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
    - Jika pesan berasal dari klik tombol Quick Reply FAQ atau 7 FAQ Publik -> langsung jawab instan tanpa memakan kuota API.
    - Jika pesan ketik bebas & GEMINI_API_KEY diisi -> panggil Gemini API dengan System Prompt + Guardrails.
    - Jika GEMINI_API_KEY kosong atau API gagal -> otomatis fallback ke guardrail_and_local_rag_reply().
    """
    q_normalized = _normalize_faq_key(question)

    # Jalur 1: Jawaban instan untuk 4 tombol FAQ Chips & 7 pertanyaan FAQ Publik
    if q_normalized in _QUICK_FAQ_ANSWERS:
        return {
            "provider": "instant-faq-chip",
            "reply": _QUICK_FAQ_ANSWERS[q_normalized],
            "off_topic_refused": False,
            "note": "Jawaban instan dari Knowledge Base FAQ PNB Press.",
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
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 2048},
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
                    "reply": _clean_chat_formatting(text),
                    "off_topic_refused": False,
                    "note": "Gemini API + System Prompt RAG PNB Press aktif.",
                }
    except Exception:
        pass

    return guardrail_and_local_rag_reply(question)