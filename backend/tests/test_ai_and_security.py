import asyncio
import sys
import unittest
from pathlib import Path

# Pastikan folder backend/ masuk sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.services.ai_engine import (
    check_book_structure,
    compute_internal_similarity,
    evaluate_manuscript_sync,
    sugeno_order_zero_inference,
)
from app.services.gemini_service import ask_gemini_or_fallback


class TestPnbPressAiEngine(unittest.TestCase):
    """Pengujian langsung Modul AI Cek Naskah (NLP Lokal + TF-IDF Cosine + Fuzzy Sugeno Orde Nol)."""

    def test_structure_complete_6_of_6(self):
        sample = (
            "Halaman Judul: Rekayasa Perangkat Lunak Vokasi\n"
            "Kata Pengantar: Puji syukur penulis panjatkan...\n"
            "Daftar Isi: Bab 1 Pendahuluan, Bab 2 Arsitektur...\n"
            "Bab 1 Pendahuluan: Pembahasan tujuan pembelajaran vokasi...\n"
            "Daftar Pustaka: Pressman, R. (2020)...\n"
            "Profil Penulis: Dr. I Wayan Sudiarta adalah dosen PNB."
        )
        score, found, missing = check_book_structure(sample)
        self.assertEqual(score, 100.0)
        self.assertEqual(len(found), 6)
        self.assertEqual(missing, [])

    def test_structure_partial(self):
        sample = "Halaman Judul buku ajar teknik mesin. Bab 1 Pendahuluan mengenai termodinamika terapan."
        score, found, missing = check_book_structure(sample)
        self.assertLess(score, 100.0)
        self.assertIn("Daftar Pustaka", missing)

    def test_tfidf_cosine_similarity(self):
        text = "Implementasi arsitektur microservices menggunakan docker kubernetes dan pengujian otomatis."
        corpus_same = ["Implementasi arsitektur microservices menggunakan docker kubernetes dan pengujian otomatis."]
        corpus_diff = ["Manajemen pariwisata budaya berkelanjutan di kawasan desa wisata Bali."]

        sim_high = compute_internal_similarity(text, corpus_same)
        sim_low = compute_internal_similarity(text, corpus_diff)

        self.assertGreater(sim_high, 80.0)
        self.assertLess(sim_low, 20.0)

    def test_fuzzy_sugeno_inference(self):
        skor_lolos = sugeno_order_zero_inference(pages=185, struktur=100.0, similarity=10.0)
        skor_revisi = sugeno_order_zero_inference(pages=95, struktur=66.7, similarity=30.0)
        skor_tolak = sugeno_order_zero_inference(pages=30, struktur=33.3, similarity=65.0)

        self.assertGreaterEqual(skor_lolos, 85.0)
        self.assertAlmostEqual(skor_revisi, 60.0, delta=5.0)
        self.assertLessEqual(skor_tolak, 35.0)

    def test_full_evaluation_pipeline(self):
        metadata = (
            "Halaman Judul Kata Pengantar Daftar Isi Bab 1 Pendahuluan "
            "Daftar Pustaka Profil Penulis Termodinamika Terapan PLTS Jimbaran."
        )
        res = evaluate_manuscript_sync(None, metadata, ["Akuntansi keuangan perhotelan USALI."])
        self.assertIn("ai_skor_fuzzy", res)
        self.assertIn("ai_catatan", res)
        self.assertGreater(res["ai_skor_fuzzy"], 0)

    def test_gemini_fallback_when_no_key(self):
        coro = ask_gemini_or_fallback("Bagaimana cara mengurus ISBN di PNB Press?")
        try:
            coro.send(None)
            self.fail("Expected StopIteration with fallback return value")
        except StopIteration as stop:
            res = stop.value
        self.assertEqual(res["provider"], "local-rag-guardrail")
        self.assertFalse(res["off_topic_refused"])
        self.assertIn("ISBN", res["reply"])

    def test_chatbot_guardrail_refuses_off_topic(self):
        coro = ask_gemini_or_fallback("Bagaimana cara membuat resep nasi goreng spesial?")
        try:
            coro.send(None)
            self.fail("Expected StopIteration with guardrail return value")
        except StopIteration as stop:
            res = stop.value
        self.assertEqual(res["provider"], "local-rag-guardrail")
        self.assertTrue(res["off_topic_refused"])
        self.assertIn("PNB Press", res["reply"])


if __name__ == "__main__":
    unittest.main()
