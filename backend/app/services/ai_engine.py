from __future__ import annotations

import math
import os
import re
import tempfile
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

# Batas karakter representatif untuk stemming Sastrawi agar total waktu eksekusi < 15 detik (PRD Sec 5.4)
MAX_STEM_CHARS = 15_000
MIN_READABLE_TEXT_CHARS = 50

# Inisialisasi Sastrawi sekali di level modul agar kamus tidak dimuat berulang kali
try:
    from Sastrawi.Stemmer.StemmerFactory import StemmerFactory  # type: ignore[import-untyped]
    from Sastrawi.StopWordRemover.StopWordRemoverFactory import (  # type: ignore[import-untyped]
        StopWordRemoverFactory,
    )

    _STOPWORD_REMOVER = StopWordRemoverFactory().create_stop_word_remover()
    _STEMMER = StemmerFactory().create_stemmer()
except Exception:
    _STOPWORD_REMOVER = None
    _STEMMER = None

# 6 Komponen Struktur Standar Buku Terbit PNB Press (PRD Sec 3.2 FR-04)
BOOK_STRUCTURES: List[Tuple[str, List[str]]] = [
    (
        "Halaman Judul",
        [r"\bhalaman\s+judul\b", r"\bjudul\s+buku\b", r"\bpenulis\s*:", r"\bdisusun\s+oleh\b", r"\bpenerbit\b"],
    ),
    (
        "Kata Pengantar",
        [r"\bkata\s+pengantar\b", r"\bprakata\b", r"\bsambutan\b", r"\bpreface\b"],
    ),
    (
        "Daftar Isi",
        [r"\bdaftar\s+isi\b", r"\bdaftar\s+gambar\b", r"\bdaftar\s+tabel\b", r"\btable\s+of\s+contents\b"],
    ),
    (
        "Bab / Isi Utama",
        [
            r"\bbab\s+(i|1|satu|pendahuluan)\b",
            r"\bbab\s+(ii|2|dua)\b",
            r"\bpembahasan\b",
            r"\btujuan\s+pembelajaran\b",
        ],
    ),
    (
        "Daftar Pustaka",
        [r"\bdaftar\s+pustaka\b", r"\breferensi\b", r"\bbibliografi\b", r"\bbibliography\b"],
    ),
    (
        "Profil Penulis",
        [r"\bprofil\s+penulis\b", r"\btentang\s+penulis\b", r"\bbiodata\s+penulis\b", r"\bbiografi\s+penulis\b"],
    ),
]

INDONESIAN_STOPWORDS = {
    "yang", "dan", "di", "ke", "dari", "pada", "untuk", "dengan", "adalah", "dalam",
    "ini", "itu", "atau", "sebagai", "oleh", "tersebut", "akan", "dapat", "juga", "bahwa",
    "secara", "serta", "melalui", "berbasis", "sistem", "buku", "bagi", "para", "antara",
}

# Konstanta Singleton Output sesuai PRD FR-04
SINGLETON_LOLOS = 90.0
SINGLETON_REVISI = 60.0
SINGLETON_TOLAK = 30.0

# Basis Aturan (Rule Base) 27 Kombinasi: (Halaman, Struktur, Kemiripan) -> Output Singleton
FUZZY_RULE_BASE: Dict[Tuple[str, str, str], float] = {
    # Kemiripan RENDAH
    ("ideal", "lengkap", "rendah"): SINGLETON_LOLOS,
    ("ideal", "cukup", "rendah"): SINGLETON_LOLOS,
    ("ideal", "tidak", "rendah"): SINGLETON_REVISI,
    ("cukup", "lengkap", "rendah"): SINGLETON_LOLOS,
    ("cukup", "cukup", "rendah"): SINGLETON_REVISI,
    ("cukup", "tidak", "rendah"): SINGLETON_REVISI,
    ("kurang", "lengkap", "rendah"): SINGLETON_REVISI,
    ("kurang", "cukup", "rendah"): SINGLETON_REVISI,
    ("kurang", "tidak", "rendah"): SINGLETON_TOLAK,
    # Kemiripan SEDANG
    ("ideal", "lengkap", "sedang"): SINGLETON_REVISI,
    ("ideal", "cukup", "sedang"): SINGLETON_REVISI,
    ("ideal", "tidak", "sedang"): SINGLETON_TOLAK,
    ("cukup", "lengkap", "sedang"): SINGLETON_REVISI,
    ("cukup", "cukup", "sedang"): SINGLETON_REVISI,
    ("cukup", "tidak", "sedang"): SINGLETON_TOLAK,
    ("kurang", "lengkap", "sedang"): SINGLETON_REVISI,
    ("kurang", "cukup", "sedang"): SINGLETON_TOLAK,
    ("kurang", "tidak", "sedang"): SINGLETON_TOLAK,
    # Kemiripan TINGGI
    ("ideal", "lengkap", "tinggi"): SINGLETON_TOLAK,
    ("ideal", "cukup", "tinggi"): SINGLETON_TOLAK,
    ("ideal", "tidak", "tinggi"): SINGLETON_TOLAK,
    ("cukup", "lengkap", "tinggi"): SINGLETON_TOLAK,
    ("cukup", "cukup", "tinggi"): SINGLETON_TOLAK,
    ("cukup", "tidak", "tinggi"): SINGLETON_TOLAK,
    ("kurang", "lengkap", "tinggi"): SINGLETON_TOLAK,
    ("kurang", "cukup", "tinggi"): SINGLETON_TOLAK,
    ("kurang", "tidak", "tinggi"): SINGLETON_TOLAK,
}


# =====================================================================
# 1. EKSTRAKSI TEKS & JUMLAH HALAMAN (.PDF & .DOCX)
# =====================================================================
def _resolve_file_source(file_path_str: str) -> Tuple[Optional[Path], bool]:
    """
    Menangani sumber file baik berupa path lokal maupun signed URL Supabase Storage.
    Mengembalikan (Path lokal, is_temp_file).
    """
    if not file_path_str:
        return None, False

    if file_path_str.startswith(("http://", "https://")):
        parsed = urllib.parse.urlparse(file_path_str)
        ext = Path(parsed.path).suffix.lower() or ".pdf"
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix=ext)
        tmp_path = Path(tmp.name)
        tmp.close()
        urllib.request.urlretrieve(file_path_str, str(tmp_path))
        return tmp_path, True

    return Path(file_path_str), False


def _extract_pdf_text_and_pages(file_path: Path) -> Tuple[str, int]:
    """Ekstrak teks dan jumlah halaman PDF menggunakan PyMuPDF (fitz)."""
    try:
        import fitz  # type: ignore[import-untyped]

        with fitz.open(str(file_path)) as doc:
            pages = len(doc)
            text = "\n".join(page.get_text("text") for page in doc).strip()
        return text, max(pages, 0)
    except Exception:
        return "", 0


def _extract_docx_text_and_pages(file_path: Path) -> Tuple[str, int]:
    """Ekstrak teks (paragraf + tabel) dan jumlah halaman DOCX menggunakan python-docx."""
    try:
        import docx  # type: ignore[import-untyped]

        document = docx.Document(str(file_path))
        paragraphs = [p.text.strip() for p in document.paragraphs if p.text.strip()]

        table_texts: List[str] = []
        for table in document.tables:
            for row in table.rows:
                row_text = " ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    table_texts.append(row_text)

        text = "\n".join(paragraphs + table_texts).strip()

        explicit_breaks = 0
        for p in document.paragraphs:
            xml_str = p._element.xml
            explicit_breaks += xml_str.count("w:lastRenderedPageBreak")
            explicit_breaks += xml_str.count('w:type="page"')

        word_count = len(text.split())
        est_pages = math.ceil(word_count / 250) if word_count > 0 else 0
        pages = max(explicit_breaks + 1 if explicit_breaks > 0 else 0, est_pages)
        return text, pages
    except Exception:
        return "", 0


def _extract_document_detailed(
    file_path: Optional[Path],
    fallback_text: str = "",
) -> Tuple[str, int, bool]:
    """
    Mengekstrak isi dokumen dan mendeteksi apakah file merupakan PDF hasil scan gambar
    (memiliki halaman tetapi tidak memiliki lapisan teks yang dapat diekstrak).
    Mengembalikan: (teks_dokumen, jumlah_halaman, is_unreadable_scan).
    """
    if file_path is not None:
        if not file_path.exists():
            return "", 0, True

        ext = file_path.suffix.lower()
        if ext == ".pdf":
            text, pages = _extract_pdf_text_and_pages(file_path)
            is_scan = len(text.strip()) < MIN_READABLE_TEXT_CHARS
            return text, pages, is_scan

        if ext in (".docx", ".doc"):
            text, pages = _extract_docx_text_and_pages(file_path)
            is_unreadable = len(text.strip()) < MIN_READABLE_TEXT_CHARS
            return text, pages, is_unreadable

        try:
            raw = file_path.read_text(encoding="utf-8", errors="ignore").strip()
            est = math.ceil(len(raw.split()) / 250) if raw else 0
            return raw, est, len(raw) < MIN_READABLE_TEXT_CHARS
        except Exception:
            return "", 0, True

    # Fallback hanya dipakai jika memang tidak ada file fisik yang dikirim (mis. pengujian unit)
    clean_fallback = fallback_text.strip()
    words = len(clean_fallback.split())
    return clean_fallback, math.ceil(words / 250) if words > 0 else 0, False


def extract_document_content(file_path: Optional[Path], fallback_text: str = "") -> Tuple[str, int]:
    """Ekstrak isi teks & jumlah halaman dari .pdf atau .docx."""
    text, pages, _ = _extract_document_detailed(file_path, fallback_text=fallback_text)
    return text, pages


# =====================================================================
# 2. PENGECEKAN KELENGKAPAN STRUKTUR BUKU (POSITIONAL REGEX / NLP)
# =====================================================================
def check_book_structure(text: str) -> Tuple[float, List[str], List[str]]:
    """
    Pemindaian berbasis aturan Regex & posisi bagian dokumen untuk 6 komponen standar buku:
    - Halaman Judul: 3.500 karakter awal
    - Kata Pengantar & Daftar Isi: 35% bagian awal dokumen
    - Bab / Isi Utama: seluruh isi dokumen
    - Daftar Pustaka & Profil Penulis: 45% bagian akhir dokumen (mencegah false positive dari Daftar Isi)
    """
    if not text or not text.strip():
        return 0.0, [], [label for label, _ in BOOK_STRUCTURES]

    normalized = re.sub(r"\s+", " ", text.lower()).strip()
    total_len = len(normalized)

    front_scope = normalized[:3500]
    early_scope = normalized[: max(8000, int(total_len * 0.35))]
    back_scope = normalized[int(total_len * 0.55) :] if total_len > 2500 else normalized

    found: List[str] = []
    missing: List[str] = []

    for label, patterns in BOOK_STRUCTURES:
        if label == "Halaman Judul":
            scope = front_scope
        elif label in ("Kata Pengantar", "Daftar Isi"):
            scope = early_scope
        elif label in ("Daftar Pustaka", "Profil Penulis"):
            scope = back_scope
        else:
            scope = normalized

        if any(re.search(pat, scope, flags=re.IGNORECASE) for pat in patterns):
            found.append(label)
        else:
            missing.append(label)

    score = round((len(found) / len(BOOK_STRUCTURES)) * 100.0, 2)
    return score, found, missing


# =====================================================================
# 3. PREPROCESSING BAHASA INDONESIA & DETEKSI KEMIRIPAN TEKS
# =====================================================================
def preprocess_indonesian(text: str, max_chars: int = MAX_STEM_CHARS) -> str:
    """
    Preprocessing teks Bahasa Indonesia (pembatasan panjang representatif,
    pembersihan karakter, stopword removal, dan stemming Sastrawi).
    """
    if not text or not text.strip():
        return ""

    bounded_text = text[:max_chars]
    cleaned = re.sub(r"[^a-zA-Z\s]", " ", bounded_text.lower())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if not cleaned:
        return ""

    if _STOPWORD_REMOVER is not None and _STEMMER is not None:
        try:
            no_stop = _STOPWORD_REMOVER.remove(cleaned)
            return _STEMMER.stem(no_stop)
        except Exception:
            pass

    tokens = [t for t in cleaned.split() if t not in INDONESIAN_STOPWORDS and len(t) > 2]
    return " ".join(tokens)


def _numpy_tfidf_cosine_similarity(target_doc: str, corpus_docs: List[str]) -> Tuple[float, Optional[int]]:
    """Perhitungan TF-IDF + Cosine Similarity berbasis NumPy murni sebagai fallback."""
    docs = [target_doc] + corpus_docs
    tokenized = [d.split() for d in docs]
    vocab = sorted({tok for doc in tokenized for tok in doc})
    if not vocab:
        return 0.0, None

    vocab_idx = {word: i for i, word in enumerate(vocab)}
    n_docs = len(docs)
    n_terms = len(vocab)

    tf = np.zeros((n_docs, n_terms), dtype=float)
    for d_i, tokens in enumerate(tokenized):
        counts = Counter(tokens)
        total = max(len(tokens), 1)
        for w, cnt in counts.items():
            tf[d_i, vocab_idx[w]] = cnt / total

    df = np.sum(tf > 0, axis=0)
    idf = np.log((1 + n_docs) / (1 + df)) + 1.0
    tfidf = tf * idf

    target_vec = tfidf[0]
    target_norm = np.linalg.norm(target_vec)
    if target_norm == 0:
        return 0.0, None

    best_sim = 0.0
    best_idx: Optional[int] = None
    for j in range(1, n_docs):
        cand = tfidf[j]
        cand_norm = np.linalg.norm(cand)
        if cand_norm > 0:
            sim = float(np.dot(target_vec, cand) / (target_norm * cand_norm))
            if sim > best_sim:
                best_sim = sim
                best_idx = j - 1

    pct = round(min(max(best_sim * 100.0, 0.0), 100.0), 2)
    return pct, best_idx if pct > 0 else None


def compute_internal_similarity_detail(
    target_text: str,
    corpus_items: List[Tuple[str, str]],
) -> Tuple[float, Optional[str]]:
    """
    Menghitung persentase kemiripan tertinggi (0-100%) dan mengembalikan judul naskah pembanding terdekat.
    Format corpus_items: [(judul_naskah, teks_naskah), ...]
    """
    clean_target = preprocess_indonesian(target_text)
    if not clean_target or not corpus_items:
        return 0.0, None

    valid_titles: List[str] = []
    clean_corpus: List[str] = []
    for title, raw_text in corpus_items:
        if raw_text and raw_text.strip():
            processed = preprocess_indonesian(raw_text)
            if processed:
                valid_titles.append(title)
                clean_corpus.append(processed)

    if not clean_corpus:
        return 0.0, None

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore[import-untyped]
        from sklearn.metrics.pairwise import cosine_similarity  # type: ignore[import-untyped]

        docs = [clean_target] + clean_corpus
        vec = TfidfVectorizer(ngram_range=(1, 2), min_df=1)
        tfidf_matrix = vec.fit_transform(docs)
        sims = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
        if len(sims) == 0:
            return 0.0, None

        best_idx = int(np.argmax(sims))
        pct = round(float(np.clip(sims[best_idx] * 100.0, 0.0, 100.0)), 2)
        return pct, (valid_titles[best_idx] if pct > 0 else None)
    except Exception:
        pct, best_idx = _numpy_tfidf_cosine_similarity(clean_target, clean_corpus)
        return pct, (valid_titles[best_idx] if best_idx is not None else None)


def compute_internal_similarity(target_text: str, corpus_texts: List[str]) -> float:
    """Wrapper kompatibel yang mengembalikan skor kemiripan internal (0-100%)."""
    items = [(f"Naskah #{i + 1}", text) for i, text in enumerate(corpus_texts)]
    score, _ = compute_internal_similarity_detail(target_text, items)
    return score


# =====================================================================
# 4. LOGIKA FUZZY SUGENO ORDE NOL (PRD SEC 3.2 FR-04)
# =====================================================================
def _trapmf(x: float, a: float, b: float, c: float, d: float) -> float:
    if x <= a or x >= d:
        return 0.0
    if b <= x <= c:
        return 1.0
    if a < x < b:
        return (x - a) / (b - a)
    return (d - x) / (d - c)


def _trimf(x: float, a: float, b: float, c: float) -> float:
    if x <= a or x >= c:
        return 0.0
    if x == b:
        return 1.0
    if a < x < b:
        return (x - a) / (b - a)
    return (c - x) / (c - b)


def sugeno_order_zero_inference(pages: int, struktur: float, similarity: float) -> float:
    """
    Hitung Skor Kelayakan Akhir (0-100) dengan Logika Fuzzy Sugeno Orde Nol:
    - Input 1: Jumlah Halaman (kurang, cukup, ideal)
    - Input 2: Kelengkapan Struktur 0-100 (tidak, cukup, lengkap)
    - Input 3: Tingkat Kemiripan 0-100 (rendah, sedang, tinggi)
    - Output Singleton: 90 (Lolos), 60 (Cek Manual / Revisi Minor), 30 (Tidak Memenuhi)
    """
    pages_val = max(0, int(pages))
    struktur_val = float(np.clip(struktur, 0.0, 100.0))
    similarity_val = float(np.clip(similarity, 0.0, 100.0))

    mu_hal = {
        "kurang": _trapmf(pages_val, -1, 0, 45, 65),
        "cukup": _trimf(pages_val, 50, 80, 110),
        "ideal": _trapmf(pages_val, 95, 120, 9999, 10000),
    }
    mu_str = {
        "tidak": _trapmf(struktur_val, -1, 0, 35, 55),
        "cukup": _trimf(struktur_val, 45, 70, 90),
        "lengkap": _trapmf(struktur_val, 80, 95, 100, 101),
    }
    mu_sim = {
        "rendah": _trapmf(similarity_val, -1, 0, 15, 25),
        "sedang": _trimf(similarity_val, 20, 35, 50),
        "tinggi": _trapmf(similarity_val, 40, 55, 100, 101),
    }

    weighted_sum = 0.0
    total_alpha = 0.0

    for (h_key, s_key, m_key), z_singleton in FUZZY_RULE_BASE.items():
        alpha = min(mu_hal[h_key], mu_str[s_key], mu_sim[m_key])
        if alpha > 0.0:
            weighted_sum += alpha * z_singleton
            total_alpha += alpha

    if total_alpha == 0.0:
        return SINGLETON_TOLAK

    return round(float(np.clip(weighted_sum / total_alpha, 0.0, 100.0)), 2)


# =====================================================================
# 5. PIPELINE UTAMA EVALUASI NASKAH & BACKGROUND TASK
# =====================================================================
def _build_evaluation_result(
    file_path: Optional[Path],
    metadata_text: str,
    corpus_items: List[Tuple[str, str]],
    same_author_items: Optional[List[Tuple[str, str]]] = None,
) -> Dict[str, Any]:
    """Pipeline internal FR-04 yang menghasilkan seluruh metrik dan catatan panduan Admin PNB."""
    doc_text, page_count, is_unreadable_scan = _extract_document_detailed(
        file_path, fallback_text=metadata_text
    )

    # Penanganan khusus PDF hasil scan gambar / file tanpa lapisan teks
    if is_unreadable_scan:
        missing_all = [label for label, _ in BOOK_STRUCTURES]
        catatan_scan = (
            f"Tidak Memenuhi Standar Awal (Skor Fuzzy Sugeno: {SINGLETON_TOLAK}/100). "
            f"Peringatan: File naskah tidak memiliki teks yang dapat diekstrak "
            f"(kemungkinan PDF hasil scan gambar atau file rusak, terdeteksi {page_count} halaman). "
            f"Admin PNB disarankan memeriksa file secara manual atau meminta penulis mengunggah file berbasis teks."
        )
        return {
            "ai_jumlah_halaman": page_count,
            "ai_skor_struktur": 0.0,
            "ai_skor_kemiripan": 0.0,
            "ai_skor_fuzzy": SINGLETON_TOLAK,
            "ai_catatan": catatan_scan,
            "struktur_terdeteksi": [],
            "struktur_belum_ada": missing_all,
            "naskah_paling_mirip": None,
            "teks_ekstraksi": "",
        }

    # Evaluasi struktur pada isi dokumen utama agar metadata form tidak membiaskan struktur buku
    structure_source = doc_text if doc_text.strip() else metadata_text
    skor_struktur, found_parts, missing_parts = check_book_structure(structure_source)

    full_text = f"{metadata_text}\n{doc_text}".strip()
    skor_kemiripan, similar_title = compute_internal_similarity_detail(full_text, corpus_items)
    skor_fuzzy = sugeno_order_zero_inference(page_count, skor_struktur, skor_kemiripan)

    # Pengecekan opsional kemiripan dengan naskah lama milik penulis yang sama (tanpa penalti plagiarisme)
    self_sim_note = ""
    if same_author_items:
        self_sim, self_title = compute_internal_similarity_detail(full_text, same_author_items)
        if self_sim >= 50.0 and self_title:
            self_sim_note = (
                f" Catatan: Terdeteksi kemiripan {self_sim}% dengan pengajuan sebelumnya milik penulis yang sama "
                f"('{self_title}'), sehingga dikecualikan dari skor plagiarisme eksternal."
            )

    if skor_fuzzy >= 75.0:
        rekomendasi = "Direkomendasikan Lolos"
    elif skor_fuzzy >= 45.0:
        rekomendasi = "Perlu Pengecekan Manual / Revisi Minor"
    else:
        rekomendasi = "Tidak Memenuhi Standar Awal"

    notes: List[str] = [f"{rekomendasi} (Skor Fuzzy Sugeno: {skor_fuzzy}/100)."]

    if page_count < 50:
        notes.append(f"Jumlah halaman: {page_count} hal (di bawah batas minimal 50 halaman).")
    else:
        notes.append(f"Jumlah halaman: {page_count} hal.")

    if missing_parts:
        notes.append(f"Bagian belum terdeteksi: {', '.join(missing_parts)}.")
    else:
        notes.append("Seluruh 6 struktur standar buku lengkap.")

    if skor_kemiripan >= 25.0 and similar_title:
        notes.append(f"Peringatan kemiripan internal: {skor_kemiripan}% (mirip dengan '{similar_title}').")
    elif similar_title:
        notes.append(f"Kemiripan internal: {skor_kemiripan}% (terdekat: '{similar_title}').")
    else:
        notes.append("Kemiripan internal: 0%.")

    ai_catatan = (" ".join(notes) + self_sim_note).strip()

    return {
        "ai_jumlah_halaman": page_count,
        "ai_skor_struktur": skor_struktur,
        "ai_skor_kemiripan": skor_kemiripan,
        "ai_skor_fuzzy": skor_fuzzy,
        "ai_catatan": ai_catatan,
        "struktur_terdeteksi": found_parts,
        "struktur_belum_ada": missing_parts,
        "naskah_paling_mirip": similar_title,
        "teks_ekstraksi": doc_text[:MAX_STEM_CHARS],
    }


def evaluate_manuscript_sync(
    file_path: Optional[Path],
    metadata_text: str,
    corpus_texts: List[str],
) -> Dict[str, Any]:
    """Jalankan seluruh pipeline AI FR-04 secara sinkron dan kembalikan metrik + catatan."""
    corpus_items = [(f"Naskah #{i + 1}", text) for i, text in enumerate(corpus_texts)]
    return _build_evaluation_result(file_path, metadata_text, corpus_items)


def _collect_corpus_text(record: Any) -> str:
    """
    Mengumpulkan teks korpus dari record Naskah:
    1. Kolom `teks_ekstraksi` di DB jika tersedia
    2. File lokal jika masih tersimpan di disk
    3. Metadata `judul`, `deskripsi`, dan `sinopsis`
    """
    meta = f"{record.judul} {record.deskripsi} {getattr(record, 'sinopsis', '') or ''}".strip()
    saved_text = getattr(record, "teks_ekstraksi", None)
    if isinstance(saved_text, str) and saved_text.strip():
        return f"{meta}\n{saved_text[:MAX_STEM_CHARS]}".strip()

    raw_file_ref = getattr(record, "file_naskah_mentah", None)
    if isinstance(raw_file_ref, str) and raw_file_ref and not raw_file_ref.startswith(("http://", "https://")):
        candidate = Path(raw_file_ref)
        if candidate.exists():
            doc_text, _ = extract_document_content(candidate)
            if doc_text.strip():
                return f"{meta}\n{doc_text[:MAX_STEM_CHARS]}".strip()

    return meta


def run_ai_evaluation_background(naskah_id: str, file_path_str: str) -> None:
    """
    Background task asinkron (PRD Sec 5.4) agar proses ekstraksi NLP & Fuzzy Sugeno
    berjalan tanpa memblokir respons API pengajuan naskah (< 15 detik).
    """
    from ..core.database import SessionLocal
    from ..models.models import Naskah

    db = SessionLocal()
    temp_file_path: Optional[Path] = None
    is_temp = False

    try:
        naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
        if not naskah:
            return

        # 1. Korpus eksternal: hanya naskah dari penulis berbeda (mencegah self-plagiarism)
        external_records = (
            db.query(Naskah)
            .filter(Naskah.id != naskah_id, Naskah.id_penulis != naskah.id_penulis)
            .order_by(Naskah.created_at.desc())
            .limit(50)
            .all()
        )
        corpus_items: List[Tuple[str, str]] = []
        for other in external_records:
            combined = _collect_corpus_text(other)
            if combined:
                corpus_items.append((other.judul, combined))

        # 2. Pengajuan sebelumnya dari penulis yang sama (hanya untuk informasi Admin)
        same_author_records = (
            db.query(Naskah)
            .filter(Naskah.id != naskah_id, Naskah.id_penulis == naskah.id_penulis)
            .order_by(Naskah.created_at.desc())
            .limit(10)
            .all()
        )
        same_author_items: List[Tuple[str, str]] = []
        for prev_doc in same_author_records:
            combined = _collect_corpus_text(prev_doc)
            if combined:
                same_author_items.append((prev_doc.judul, combined))

        resolved_path, is_temp = _resolve_file_source(file_path_str)
        if is_temp:
            temp_file_path = resolved_path

        metadata_text = f"{naskah.judul}\n{naskah.deskripsi}"
        result = _build_evaluation_result(
            file_path=resolved_path,
            metadata_text=metadata_text,
            corpus_items=corpus_items,
            same_author_items=same_author_items,
        )

        naskah.ai_jumlah_halaman = result["ai_jumlah_halaman"]
        naskah.ai_skor_struktur = result["ai_skor_struktur"]
        naskah.ai_skor_kemiripan = result["ai_skor_kemiripan"]
        naskah.ai_skor_fuzzy = result["ai_skor_fuzzy"]
        naskah.ai_catatan = result["ai_catatan"]

        # Simpan ringkasan teks ekstraksi jika kolom `teks_ekstraksi` tersedia pada model Naskah
        if hasattr(naskah, "teks_ekstraksi") and result.get("teks_ekstraksi"):
            naskah.teks_ekstraksi = result["teks_ekstraksi"]

        db.commit()
    except Exception as exc:
        db.rollback()
        try:
            naskah_err = db.query(Naskah).filter(Naskah.id == naskah_id).first()
            if naskah_err:
                naskah_err.ai_catatan = (
                    f"Gagal menjalankan analisis AI otomatis ({type(exc).__name__}: {exc}). "
                    f"Admin PNB disarankan melakukan pengecekan kelengkapan naskah secara manual."
                )
                db.commit()
        except Exception:
            db.rollback()
    finally:
        if is_temp and temp_file_path and temp_file_path.exists():
            try:
                os.remove(temp_file_path)
            except OSError:
                pass
        db.close()


# =====================================================================
# BLOK UJI MANDIRI (Hanya jalan jika file ini dieksekusi langsung)
# =====================================================================
if __name__ == "__main__":
    import json
    import time

    mulai = time.perf_counter()

    # Otomatis mencari file .pdf atau .docx di dalam folder storage/private/naskah
    folder_naskah = Path("storage/private/naskah")
    daftar_file = list(folder_naskah.glob("*.pdf")) + list(folder_naskah.glob("*.docx"))

    if not daftar_file:
        print(f"Tidak ada file .pdf atau .docx ditemukan di: {folder_naskah.resolve()}")
    else:
        file_naskah = daftar_file[0]
        print(f"Memeriksa file: {file_naskah.name}\n")

        # Simulasi input judul & deskripsi singkat dari form pengajuan penulis
        metadata_form = f"{file_naskah.stem}\nNaskah buku bunga rampai untuk pengajuan penerbitan PNB Press."

        korpus_pembanding = [
            "Buku panduan administrasi perkantoran dan tata kelola arsip digital kampus.",
            "Pengantar jaringan komputer dasar, konfigurasi router, dan keamanan server Linux.",
        ]

        hasil = evaluate_manuscript_sync(
            file_path=file_naskah,
            metadata_text=metadata_form,
            corpus_texts=korpus_pembanding,
        )

        # Potong pratinjau teks ekstraksi agar output skor di terminal tidak tertutup teks panjang
        hasil_tampil = dict(hasil)
        teks_penuh = hasil_tampil.get("teks_ekstraksi", "")
        hasil_tampil["teks_ekstraksi"] = (
            f"{teks_penuh[:250]}... [Total {len(teks_penuh)} karakter]" if teks_penuh else ""
        )

        durasi = round(time.perf_counter() - mulai, 2)
        print("=== HASIL PENGECEKAN AI (FR-04) ===")
        print(json.dumps(hasil_tampil, indent=2, ensure_ascii=False))
        print(f"\nWaktu eksekusi selesai dalam: {durasi} detik")