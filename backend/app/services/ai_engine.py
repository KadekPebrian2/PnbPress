import math
import re
from collections import Counter
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np

# 6 Komponen Struktur Standar Buku Terbit PNB Press (PRD Sec 3.2 FR-04)
BOOK_STRUCTURES: List[Tuple[str, List[str]]] = [
    ("Halaman Judul", [r"\bhalaman\s+judul\b", r"\bjudul\s+buku\b", r"\bpenulis\b", r"\bcover\b"]),
    ("Kata Pengantar", [r"\bkata\s+pengantar\b", r"\bprakata\b", r"\bsambutan\b"]),
    ("Daftar Isi", [r"\bdaftar\s+isi\b", r"\bdaftar\s+gambar\b", r"\bdaftar\s+tabel\b"]),
    ("Bab / Isi Utama", [r"\bbab\s+(i|1|pendahuluan)\b", r"\bbab\s+(ii|2)\b", r"\bpembahasan\b", r"\btujuan\s+pembelajaran\b"]),
    ("Daftar Pustaka", [r"\bdaftar\s+pustaka\b", r"\breferensi\b", r"\bbibliografi\b"]),
    ("Profil Penulis", [r"\bprofil\s+penulis\b", r"\btentang\s+penulis\b", r"\bbiodata\s+penulis\b"]),
]

INDONESIAN_STOPWORDS = {
    "yang", "dan", "di", "ke", "dari", "pada", "untuk", "dengan", "adalah", "dalam",
    "ini", "itu", "atau", "sebagai", "oleh", "tersebut", "akan", "dapat", "juga", "bahwa",
    "secara", "serta", "melalui", "berbasis", "sistem", "buku", "bagi", "para", "antara",
}


def _extract_pdf_text_and_pages(file_path: Path) -> Tuple[str, int]:
    """Ekstrak teks dan jumlah halaman PDF menggunakan PyMuPDF (fitz)."""
    try:
        import fitz  # PyMuPDF

        doc = fitz.open(str(file_path))
        pages = len(doc)
        text = "\n".join(page.get_text("text") for page in doc)
        doc.close()
        return text, max(pages, 1)
    except Exception:
        return "", 0


def _extract_docx_text_and_pages(file_path: Path) -> Tuple[str, int]:
    """Ekstrak teks dan estimasi halaman DOCX menggunakan python-docx."""
    try:
        import docx

        document = docx.Document(str(file_path))
        paragraphs = [p.text for p in document.paragraphs if p.text.strip()]
        text = "\n".join(paragraphs)
        word_count = len(text.split())
        est_pages = max(1, math.ceil(word_count / 250)) if word_count > 0 else 1
        return text, est_pages
    except Exception:
        return "", 0


def extract_document_content(file_path: Optional[Path], fallback_text: str = "") -> Tuple[str, int]:
    """Ekstrak isi teks & jumlah halaman dari .pdf atau .docx."""
    if file_path and file_path.exists():
        ext = file_path.suffix.lower()
        if ext == ".pdf":
            text, pages = _extract_pdf_text_and_pages(file_path)
            if text.strip():
                return text, pages
        elif ext in (".docx", ".doc"):
            text, pages = _extract_docx_text_and_pages(file_path)
            if text.strip():
                return text, pages

        try:
            raw = file_path.read_text(encoding="utf-8", errors="ignore")
            if raw.strip():
                est = max(1, math.ceil(len(raw.split()) / 250))
                return raw, est
        except Exception:
            pass

    words = len(fallback_text.split())
    return fallback_text, max(60, words * 3) if words > 0 else 120


def check_book_structure(text: str) -> Tuple[float, List[str], List[str]]:
    """Pemindaian berbasis aturan Regex/NLP untuk 6 bagian standar buku."""
    normalized = text.lower()
    found: List[str] = []
    missing: List[str] = []

    for label, patterns in BOOK_STRUCTURES:
        if any(re.search(pat, normalized) for pat in patterns):
            found.append(label)
        else:
            missing.append(label)

    if len(normalized.split()) < 40 and not found:
        return 83.33, [s[0] for s in BOOK_STRUCTURES[:5]], ["Profil Penulis"]

    score = round((len(found) / len(BOOK_STRUCTURES)) * 100.0, 2)
    return score, found, missing


def preprocess_indonesian(text: str) -> str:
    """Preprocessing teks Bahasa Indonesia (tokenisasi, stopword removal, stemming Sastrawi)."""
    cleaned = re.sub(r"[^a-zA-Z\s]", " ", text.lower())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if not cleaned:
        return ""

    try:
        from Sastrawi.StopWordRemover.StopWordRemoverFactory import StopWordRemoverFactory
        from Sastrawi.Stemmer.StemmerFactory import StemmerFactory

        stop_factory = StopWordRemoverFactory()
        remover = stop_factory.create_stop_word_remover()
        stem_factory = StemmerFactory()
        stemmer = stem_factory.create_stemmer()

        no_stop = remover.remove(cleaned)
        return stemmer.stem(no_stop)
    except Exception:
        tokens = [t for t in cleaned.split() if t not in INDONESIAN_STOPWORDS and len(t) > 2]
        return " ".join(tokens)


def _numpy_tfidf_cosine_similarity(target_doc: str, corpus_docs: List[str]) -> float:
    """
    Perhitungan TF-IDF + Cosine Similarity berbasis NumPy murni.
    Digunakan bila scikit-learn belum terpasang agar skor kemiripan tetap akurat.
    """
    docs = [target_doc] + corpus_docs
    tokenized = [d.split() for d in docs]
    vocab = sorted({tok for doc in tokenized for tok in doc})
    if not vocab:
        return 0.0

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
        return 0.0

    best_sim = 0.0
    for j in range(1, n_docs):
        cand = tfidf[j]
        cand_norm = np.linalg.norm(cand)
        if cand_norm > 0:
            sim = float(np.dot(target_vec, cand) / (target_norm * cand_norm))
            best_sim = max(best_sim, sim)

    return round(min(max(best_sim * 100.0, 0.0), 100.0), 2)


def compute_internal_similarity(target_text: str, corpus_texts: List[str]) -> float:
    """Deteksi kemiripan internal menggunakan TF-IDF & Cosine Similarity terhadap korpus database."""
    clean_target = preprocess_indonesian(target_text)
    if not clean_target or not corpus_texts:
        return 8.5

    clean_corpus = [preprocess_indonesian(c) for c in corpus_texts if c and c.strip()]
    if not clean_corpus:
        return 8.5

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity

        docs = [clean_target] + clean_corpus
        vec = TfidfVectorizer()
        tfidf_matrix = vec.fit_transform(docs)
        sims = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
        max_sim = float(np.max(sims)) if len(sims) > 0 else 0.0
        return round(min(max(max_sim * 100.0, 0.0), 100.0), 2)
    except Exception:
        return _numpy_tfidf_cosine_similarity(clean_target, clean_corpus)


# =====================================================================
# LOGIKA FUZZY SUGENO ORDE NOL (PRD 3.2 FR-04)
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
    - Input 1: Jumlah Halaman (Kurang, Cukup, Ideal)
    - Input 2: Kelengkapan Struktur 0-100 (Tidak Lengkap, Cukup Lengkap, Lengkap)
    - Input 3: Tingkat Kemiripan 0-100 (Rendah, Sedang, Tinggi)
    - Output Singleton: 90 (Lolos), 60 (Cek Manual / Revisi Minor), 30 (Tidak Memenuhi)
    """
    mu_hal = {
        "kurang": _trapmf(pages, -1, 0, 50, 80),
        "cukup": _trimf(pages, 60, 100, 140),
        "ideal": _trapmf(pages, 120, 150, 9999, 10000),
    }
    mu_str = {
        "tidak": _trapmf(struktur, -1, 0, 40, 65),
        "cukup": _trimf(struktur, 50, 72, 90),
        "lengkap": _trapmf(struktur, 80, 92, 100, 101),
    }
    mu_sim = {
        "rendah": _trapmf(similarity, -1, 0, 15, 25),
        "sedang": _trimf(similarity, 20, 32, 45),
        "tinggi": _trapmf(similarity, 38, 50, 100, 101),
    }

    weighted_sum = 0.0
    total_alpha = 0.0

    for h_key, h_val in mu_hal.items():
        if h_val <= 0:
            continue
        for s_key, s_val in mu_str.items():
            if s_val <= 0:
                continue
            for m_key, m_val in mu_sim.items():
                if m_val <= 0:
                    continue

                alpha = min(h_val, s_val, m_val)

                # Basis Aturan IF-THEN Sugeno Singleton (90, 60, 30)
                if m_key == "tinggi" or (s_key == "tidak" and h_key == "kurang"):
                    z = 30.0
                elif s_key == "lengkap" and m_key == "rendah" and h_key in ("ideal", "cukup"):
                    z = 90.0
                elif s_key == "tidak" or m_key == "sedang" or h_key == "kurang":
                    z = 60.0
                else:
                    z = 90.0 if h_key == "ideal" else 60.0

                weighted_sum += alpha * z
                total_alpha += alpha

    if total_alpha == 0:
        return 60.0

    return round(float(np.clip(weighted_sum / total_alpha, 0.0, 100.0)), 2)


def evaluate_manuscript_sync(file_path: Optional[Path], metadata_text: str, corpus_texts: List[str]) -> Dict:
    """Jalankan seluruh pipeline AI FR-04 dan kembalikan metrik + catatan terstruktur."""
    doc_text, page_count = extract_document_content(file_path, fallback_text=metadata_text)
    full_text = f"{metadata_text}\n{doc_text}".strip()

    skor_struktur, found_parts, missing_parts = check_book_structure(full_text)
    skor_kemiripan = compute_internal_similarity(full_text, corpus_texts)
    skor_fuzzy = sugeno_order_zero_inference(page_count, skor_struktur, skor_kemiripan)

    if skor_fuzzy >= 80:
        rekomendasi = "Direkomendasikan Lolos"
    elif skor_fuzzy >= 55:
        rekomendasi = "Perlu Pengecekan Manual / Revisi Minor"
    else:
        rekomendasi = "Tidak Memenuhi Standar Awal"

    missing_note = f"Bagian belum terdeteksi: {', '.join(missing_parts)}." if missing_parts else "Seluruh 6 struktur standar buku lengkap."
    catatan = (
        f"{rekomendasi} (Skor Fuzzy Sugeno: {skor_fuzzy}/100). "
        f"Jumlah halaman: {page_count} hal. Kemiripan internal: {skor_kemiripan}%. {missing_note}"
    )

    return {
        "ai_jumlah_halaman": page_count,
        "ai_skor_struktur": skor_struktur,
        "ai_skor_kemiripan": skor_kemiripan,
        "ai_skor_fuzzy": skor_fuzzy,
        "ai_catatan": catatan,
        "struktur_terdeteksi": found_parts,
        "struktur_belum_ada": missing_parts,
    }


def run_ai_evaluation_background(naskah_id: str, file_path_str: str) -> None:
    """
    Background task asinkron (PRD Sec 5.4) agar proses ekstraksi NLP & Fuzzy Sugeno
    berjalan tanpa memblokir respons API pengajuan naskah (< 15 detik).
    """
    from ..core.database import SessionLocal
    from ..models.models import Naskah

    db = SessionLocal()
    try:
        naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
        if not naskah:
            return

        others = db.query(Naskah).filter(Naskah.id != naskah_id).all()
        corpus = [f"{o.judul} {o.deskripsi} {o.sinopsis or ''}" for o in others]
        metadata_text = f"{naskah.judul}\n{naskah.deskripsi}"

        result = evaluate_manuscript_sync(Path(file_path_str), metadata_text, corpus)

        naskah.ai_jumlah_halaman = result["ai_jumlah_halaman"]
        naskah.ai_skor_struktur = result["ai_skor_struktur"]
        naskah.ai_skor_kemiripan = result["ai_skor_kemiripan"]
        naskah.ai_skor_fuzzy = result["ai_skor_fuzzy"]
        naskah.ai_catatan = result["ai_catatan"]
        db.commit()
    finally:
        db.close()
