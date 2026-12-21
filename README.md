# PNB Press — Sistem Informasi Penerbitan Buku & Katalog Digital

Platform digital terpadu untuk pengelolaan penerbitan buku vokasi (buku ajar, monograf, buku referensi, modul praktikum, bunga rampai, dan buku umum) serta katalog publik di lingkungan **Politeknik Negeri Bali (PNB Press)** di bawah pengelolaan **Pusat Penelitian dan Pengabdian kepada Masyarakat (P3M)**.

Sistem ini mendigitalisasi proses penerbitan *end-to-end* mulai dari pengajuan naskah, skrining kelayakan otomatis berbasis AI, penandatanganan MoU, produksi *layout* & sampul bersama mitra percetakan secara *white-label*, validasi pembayaran, pengurusan ISBN, pemantauan statistik eksekutif, hingga katalog buku publik yang terhubung langsung dengan pemesanan via WhatsApp.

---

## Fitur Utama & Peran Pengguna

Sistem melayani **5 peran pengguna** dengan hak akses terpisah (RBAC):

1. **Pengunjung Publik (Guest)**
   - Menjelajahi **Katalog Buku Publik** tanpa perlu login (pencarian judul/penulis/ISBN, filter kategori & jurusan, sinopsis, harga, dan status/nomor ISBN).
   - Memesan buku langsung melalui tombol **Beli via WA** yang otomatis membawa pesan berisi Kode Referensi dan Judul Buku.
   - Menggunakan **Chatbot Asisten Virtual** untuk menanyakan alur, syarat naskah, biaya, dan layanan PNB Press.

2. **Penulis (Dosen PNB, Mahasiswa PNB, Tendik, dan Umum/Eksternal)**
   - Registrasi mandiri (*self-register*) dengan email/kata sandi atau **Sign In dengan Google**.
   - Mengajukan naskah baru (`.pdf` / `.docx`) dengan pilihan **Penulis Tunggal** atau **Penulis Tim (Co-Author)**.
   - Mengunduh template MoU dari Admin dan mengunggah kembali MoU yang telah ditandatangani.
   - Meninjau *Draft Layout* dan *Draft Cover* produksi, mengajukan catatan revisi, atau menekan **ACC (Setujui Draft)**.
   - Mengunggah bukti transfer biaya administrasi penerbitan dan memantau progres naskah secara *real-time*.

3. **Admin PNB Press**
   - Meninjau daftar naskah masuk beserta **hasil skrining kelayakan otomatis** (jumlah halaman, kelengkapan 6 struktur buku, persentase kemiripan teks, dan skor kelayakan).
   - Meminta revisi berkas awal atau menyetujui kelengkapan awal serta mengunggah template MoU resmi.
   - Memverifikasi MoU bertanda tangan dari Penulis sebelum meneruskannya ke Mitra Produksi.
   - Memvalidasi bukti pembayaran administrasi dan mengelola publikasi buku ke **Katalog Pra-ISBN**.

4. **Mitra Produksi (Deepublish)**
   - Melihat antrean naskah yang telah berstatus *MoU Diterima, Menunggu Review* dan mengunduh naskah mentah beserta MoU.
   - Mengunggah *Draft Layout* dan *Draft Cover* (sistem otomatis mengirim email notifikasi *white-label* ke Penulis atas nama **PNB Press**).
   - Mengunggah perbaikan draft apabila Penulis mengajukan catatan revisi.
   - Mengelola metadata katalog pra-ISBN (*Cover Final*, harga, sinopsis) dan menginput **nomor ISBN resmi** dari Perpusnas RI.

5. **Pimpinan / Direktur**
   - Memantau dashboard statistik eksekutif: total penulis terbit, total buku terbit, total naskah berjalan, dan pemeringkatan produktivitas **8 kategori jurusan/unit** (TI, TE, TM, TS, AK, AB, PAR, serta Umum/Eksternal).
   - Memfilter statistik berdasarkan jurusan maupun rentang tanggal/tahun.
   - Mengekspor rekapitulasi laporan penerbitan ke format **CSV**, **Excel (`.xlsx`)**, dan **PDF**.

---

## Alur Penerbitan Naskah

1. **Menunggu Pengecekan Awal** — Penulis mengajukan naskah dan sistem menjalankan skrining kelayakan otomatis di latar belakang.
2. **Menunggu MoU Penulis** — Admin PNB menyetujui kelengkapan awal dan mengunggah template MoU.
3. **Menunggu Verifikasi MoU Admin** — Penulis mengunggah MoU bertanda tangan untuk diperiksa Admin PNB sebelum diteruskan ke Mitra.
4. **MoU Diterima, Menunggu Review** — Naskah masuk ke antrean produksi Mitra untuk pengerjaan tata letak dan desain sampul.
5. **Menunggu Feedback Penulis** — Mitra mengunggah Draft Layout & Draft Cover; sistem mengirim notifikasi email *white-label* ke Penulis.
6. **Revisi Draft** *(opsional)* — Penulis mengirim catatan perbaikan hingga draft disetujui (**ACC**).
7. **Menunggu Pembayaran Administrasi** — Penulis mengunggah bukti pembayaran biaya penerbitan setelah menyetujui draft.
8. **Proses Pengajuan ISBN** — Admin memvalidasi pembayaran; buku dapat tayang di Katalog Publik dengan status Pra-ISBN.
9. **Selesai / Siap Terbit** — Mitra menginput nomor ISBN resmi Perpusnas RI dan buku tampil lengkap di Katalog Publik.

---

## Modul Kecerdasan Artifisial (AI)

1. **Modul AI Cek Naskah Otomatis (`backend/app/services/ai_engine.py`)**
   - Berjalan secara asinkron (*background task*) saat naskah diunggah atau diunggah ulang:
     - **Ekstraksi Dokumen**: Menghitung jumlah halaman dan mengekstrak teks dari `.pdf` (`PyMuPDF`) maupun `.docx` (`python-docx`).
     - **Deteksi 6 Struktur Buku**: Memindai keberadaan *Halaman Judul*, *Kata Pengantar*, *Daftar Isi*, *Bab/Isi Utama*, *Daftar Pustaka*, dan *Profil Penulis* menggunakan *positional regex*.
     - **Deteksi Kemiripan Internal**: Preprocessing Bahasa Indonesia (*stopword removal* & *stemming* `Sastrawi`), pembobotan `TF-IDF`, dan `Cosine Similarity` terhadap korpus naskah di database.
     - **Inferensi Kelayakan**: Menghitung skor akhir (0–100) menggunakan **Logika Fuzzy Sugeno Orde Nol** sebagai panduan objektif Admin PNB.

2. **Chatbot Asisten Virtual PNB Press (`backend/app/services/gemini_service.py`)**
   - Tersedia melalui *floating chat widget* pada halaman publik dan dashboard penulis (`POST /api/chatbot`).
   - Menggunakan **Gemini API** dengan *System Prompt* panduan PNB Press, *guardrails* penolak topik di luar penerbitan, serta *fallback Knowledge Base* lokal apabila API eksternal tidak dikonfigurasi.

