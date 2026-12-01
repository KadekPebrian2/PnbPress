# PNB Press — Sistem Informasi Penerbitan Buku & Katalog Digital (Frontend + Backend)

Platform terpadu penerbitan buku vokasi Politeknik Negeri Bali (PNB Press) berdasarkan Dokumen PRD v1.0.
Frontend (**React + Vite**) dan Backend (**Python FastAPI + Modul AI**) tersusun dalam **1 folder proyek** dengan pemisahan direktori yang rapi:

```text
TestReact/
├── frontend/                  # Aplikasi Web SPA (React.js + Vite)
│   ├── src/                   # Komponen UI (Publik, Penulis, Admin PNB, Mitra, Direktur)
│   ├── public/                # Logo & aset statis
│   ├── .env                   # Konfigurasi URL API & mode UI (KHUSUS variabel publik VITE_)
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js         # Proxy /api -> http://localhost:8000
│
└── backend/                   # REST API + AI Engine (Python FastAPI)
    ├── app/
    │   ├── main.py            # Entry point FastAPI + CORS + Security Headers + Seed
    │   ├── seed.py            # Seeder 8 Jurusan PNB, 4 akun peran, & contoh naskah
    │   ├── core/              # Konfigurasi .env, Database SQLAlchemy, JWT & RBAC Security
    │   ├── models/            # 6 Tabel ORM sesuai skema PostgreSQL PRD
    │   ├── schemas/           # Validasi Pydantic request/response
    │   ├── routers/           # Endpoint Auth, Katalog Publik, Alur 8 Status, Files, Direktur, AI
    │   └── services/          # AI (NLP + TF-IDF + Fuzzy Sugeno), Gemini Opsional, Email, Storage, Ekspor
    ├── sql/schema.sql         # DDL PostgreSQL lengkap (Supabase / Neon)
    ├── tests/                 # Unit test AI Engine
    ├── requirements.txt       # Daftar dependensi Python
    ├── .env                   # Konfigurasi rahasia server (DB, JWT, Gemini, SMTP)
    └── .env.example
```

## Menjalankan Proyek

### 1. Menjalankan Backend (`backend/`)
```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Dokumentasi API interaktif (Swagger UI) dapat dibuka di `http://localhost:8000/docs`.

### 2. Menjalankan Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev
```
Aplikasi web berjalan di `http://localhost:5173`.
