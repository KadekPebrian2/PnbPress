import asyncio
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

# Pastikan folder backend/ masuk sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.main import app
from app.services.ai_engine import (
    check_book_structure,
    compute_internal_similarity,
    evaluate_manuscript_sync,
    sugeno_order_zero_inference,
)
from app.services.gemini_service import ask_gemini_or_fallback
from app.services.storage_service import generate_signed_token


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


class TestFilePreviewSecurityAndInline(unittest.TestCase):
    """Pengujian pratinjau dokumen Admin (PDF, gambar, DOCX -> HTML inline) tanpa memaksa unduhan."""

    def setUp(self):
        self.client = TestClient(app)

    def test_preview_pdf_and_image_inline_without_attachment(self):
        with tempfile.TemporaryDirectory() as tmp:
            priv_naskah = Path(tmp) / "private" / "naskah"
            priv_bukti = Path(tmp) / "private" / "bukti_bayar"
            priv_naskah.mkdir(parents=True)
            priv_bukti.mkdir(parents=True)
            (priv_naskah / "contoh_naskah.pdf").write_bytes(b"%PDF-1.4 dummy pdf")
            (priv_bukti / "bukti.png").write_bytes(b"\x89PNG\r\n\x1a\ndummy")

            with patch.object(settings, "LOCAL_STORAGE_DIR", Path(tmp)), patch(
                "app.routers.files.download_supabase_bytes", return_value=None
            ):
                tok_pdf = generate_signed_token("private", "naskah", "contoh_naskah.pdf", "admin-1")
                res_pdf = self.client.get(
                    "/api/v1/files/preview",
                    params={
                        "folder": "naskah",
                        "filename": "contoh_naskah.pdf",
                        "uid": "admin-1",
                        "token": tok_pdf,
                    },
                )
                self.assertEqual(res_pdf.status_code, 200)
                self.assertIn("application/pdf", res_pdf.headers.get("content-type", ""))
                self.assertIn("inline", res_pdf.headers.get("content-disposition", ""))

                res_dl_default = self.client.get(
                    "/api/v1/files/download",
                    params={
                        "folder": "naskah",
                        "filename": "contoh_naskah.pdf",
                        "uid": "admin-1",
                        "token": tok_pdf,
                    },
                )
                self.assertEqual(res_dl_default.status_code, 200)
                self.assertIn("attachment", res_dl_default.headers.get("content-disposition", ""))

                tok_img = generate_signed_token("private", "bukti_bayar", "bukti.png", "admin-1")
                res_img = self.client.get(
                    "/api/v1/files/preview",
                    params={
                        "folder": "bukti_bayar",
                        "filename": "bukti.png",
                        "uid": "admin-1",
                        "token": tok_img,
                    },
                )
                self.assertEqual(res_img.status_code, 200)
                self.assertIn("image/png", res_img.headers.get("content-type", ""))
                self.assertIn("inline", res_img.headers.get("content-disposition", ""))

    def test_preview_docx_renders_escaped_html(self):
        import docx

        doc = docx.Document()
        doc.add_heading("Bab 1 Pengantar", level=1)
        doc.add_paragraph("Isi uji <script>alert(1)</script> untuk validasi.")
        tbl = doc.add_table(rows=1, cols=2)
        tbl.cell(0, 0).text = "Kolom A"
        tbl.cell(0, 1).text = "Kolom B"
        buf = io.BytesIO()
        doc.save(buf)

        with tempfile.TemporaryDirectory() as tmp:
            priv_naskah = Path(tmp) / "private" / "naskah"
            priv_naskah.mkdir(parents=True)
            (priv_naskah / "naskah_uji.docx").write_bytes(buf.getvalue())

            with patch.object(settings, "LOCAL_STORAGE_DIR", Path(tmp)), patch(
                "app.routers.files.download_supabase_bytes", return_value=None
            ):
                tok = generate_signed_token("private", "naskah", "naskah_uji.docx", "admin-1")
                res = self.client.get(
                    "/api/v1/files/preview",
                    params={
                        "folder": "naskah",
                        "filename": "naskah_uji.docx",
                        "uid": "admin-1",
                        "token": tok,
                    },
                )
                self.assertEqual(res.status_code, 200)
                self.assertIn("text/html", res.headers.get("content-type", ""))
                self.assertIn("Bab 1 Pengantar", res.text)
                self.assertIn("Kolom B", res.text)
                self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", res.text)
                self.assertNotIn("<script>alert(1)</script>", res.text)

    def test_preview_rejects_invalid_token(self):
        res = self.client.get(
            "/api/v1/files/preview",
            params={
                "folder": "naskah",
                "filename": "contoh_naskah.pdf",
                "uid": "admin-1",
                "token": "0.invalid",
            },
        )
        self.assertEqual(res.status_code, 403)


if __name__ == "__main__":
    unittest.main()
