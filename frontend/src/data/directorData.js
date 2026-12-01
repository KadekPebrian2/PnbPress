export const TR_DATA = {
  6: {
    data: [5, 7.5, 6, 11, 10, 18],
    labels: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun"]
  },
  12: {
    data: [3, 4, 5, 4.5, 6, 7, 5, 7.5, 6, 11, 10, 18],
    labels: ["Jul", "Ags", "Sep", "Okt", "Nov", "Des", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun"]
  }
};

export const BOOKS_DIRECTOR = [
  {
    title: "Sistem Tenaga Surya Hibrida di Kawasan Tropis Bali",
    subtitle: "Implementasi Energi Terbarukan & Analisis Efisiensi Grid",
    author: "Dr. I Wayan Sutama, M.T.",
    dept: "Teknik Elektro PNB",
    category: "Teknologi Rekayasa",
    isbn: "978-623-8129-14-9",
    stock: 1500,
    year: "2026",
    status: "Siap Edar",
    gradient: "#1e5a8f,#0b2a4a"
  },
  {
    title: "Dasar-Dasar Pemrograman Python Terapan",
    subtitle: "Panduan Praktikum Komputasi Laboratorium & Otomasi",
    author: "Ni Made Sintya Dewi, S.Kom., M.Cs.",
    dept: "Teknologi Informasi PNB",
    category: "Teknologi Rekayasa",
    isbn: "978-623-8129-22-4",
    stock: 800,
    year: "2026",
    status: "Siap Edar",
    gradient: "#3f7d3a,#1d4a22"
  },
  {
    title: "Manajemen Perhotelan Vokasi Modern",
    subtitle: "Standar Pelayanan Internasional Berbasis Kearifan Lokal",
    author: "I Gusti Agung Oka, S.E., M.Par.",
    dept: "Pariwisata PNB",
    category: "Bisnis & Pariwisata",
    isbn: "978-623-8129-33-9",
    stock: 1000,
    year: "2025",
    status: "Siap Edar",
    gradient: "#2a9d8f,#16607a"
  },
  {
    title: "Akuntansi Biaya Praktis",
    subtitle: "Metode Penentuan Harga Pokok Produksi Sektor UMKM",
    author: "Dr. Dra. Desak Nyoman Sri, M.M., Ak.",
    dept: "Akuntansi PNB",
    category: "Bisnis & Pariwisata",
    isbn: "978-623-8129-41-5",
    stock: 1200,
    year: "2025",
    status: "Proses Cetak",
    gradient: "#8a5a2b,#4a2e12"
  },
  {
    title: "Pengantar Artificial Intelligence untuk Teknik",
    subtitle: "Konsep Machine Learning & Computer Vision Industri",
    author: "I Made Rai Mardika, S.T., M.T.",
    dept: "Teknik Mesin PNB",
    category: "Teknologi Rekayasa",
    isbn: "978-623-8129-58-3",
    stock: 600,
    year: "2026",
    status: "ISBN Diajukan",
    gradient: "#1a2e7a,#0a1238"
  },
  {
    title: "Pemasaran Destinasi Wisata Pesisir",
    subtitle: "Strategi Branding & Keberlanjutan Ekosistem Bahari",
    author: "Dr. Putu Ayu Mas Candrawati, S.S., M.Hum.",
    dept: "Pariwisata PNB",
    category: "Pendidikan Vokasi",
    isbn: "978-623-8129-67-5",
    stock: 1500,
    year: "2024",
    status: "Siap Edar",
    gradient: "#b45309,#78350f"
  }
];

export const STAFF_PERFORMANCE = [
  {
    name: "I Kadek Dwi Antara, S.Kom., M.T.",
    nip: "NIP 198504122010121003",
    role: "Koordinator Administrasi & Verifikasi ISBN",
    verified: 48,
    reviewed: 38,
    approved: 42,
    avgTime: "1,4 Hari",
    score: 98,
    grade: "Sangat Baik",
    load: "Optimal"
  },
  {
    name: "Ni Luh Putu Ratna Dewi, S.Pd., M.Hum.",
    nip: "NIP 198807242014042001",
    role: "Senior Editorial & AI Plagiarism Screener",
    verified: 36,
    reviewed: 35,
    approved: 31,
    avgTime: "1,8 Hari",
    score: 95,
    grade: "Sangat Baik",
    load: "Optimal"
  },
  {
    name: "I Made Agus Sukadana, S.T.",
    nip: "NIP 198910212019031008",
    role: "Editor Teknis & Tata Letak Buku Vokasi",
    verified: 32,
    reviewed: 30,
    approved: 28,
    avgTime: "2,1 Hari",
    score: 92,
    grade: "Baik",
    load: "Beban Tinggi"
  },
  {
    name: "Dr. I Nyoman Putrajaya, M.Si.",
    nip: "NIP 197805152005011002",
    role: "Peer Review Liaison & Komite Mutu",
    verified: 26,
    reviewed: 26,
    approved: 24,
    avgTime: "2,0 Hari",
    score: 94,
    grade: "Sangat Baik",
    load: "Optimal"
  }
];

export const MONITORING_PIPELINE = [
  {
    id: "PNB-2024-BK092",
    title: "Termodinamika Terapan untuk Pembangkit Listrik Tenaga Surya",
    meta: "Buku Teks Utama · 280 Hlm",
    author: "Dr. Ir. I Made Wardana, M.T.",
    dept: "Teknik Mesin",
    stage: 4,
    stageName: "Review Editor & Peer Review",
    pic: "Kadek Arianto, S.Pd.",
    duration: "15 Hari (+5 Hari Overdue)",
    sla: "18 Okt 2024",
    statusText: "Perlu Tindakan Segera",
    statusType: "r"
  },
  {
    id: "PNB-2024-BK088",
    title: "Manajemen Operasional Pariwisata Berbasis Kearifan Lokal Bali",
    meta: "Monograf Riset · 195 Hlm",
    author: "Ni Putu Sri Arthani, S.E., M.Par.",
    dept: "Pariwisata",
    stage: 3,
    stageName: "Verifikasi Admin",
    pic: "Putu Gede Satria, M.Kom.",
    duration: "2 Hari",
    sla: "28 Okt 2024",
    statusText: "Tepat Waktu",
    statusType: "g"
  },
  {
    id: "PNB-2024-BK085",
    title: "Akuntansi Sektor Publik: Teori & Implementasi",
    meta: "Buku Ajar Terapan · 312 Hlm",
    author: "I Ketut Sukartha, S.E., M.Si., Ak.",
    dept: "Akuntansi",
    stage: 6,
    stageName: "Pengurusan ISBN",
    pic: "Made Ayu Dian, S.S.",
    duration: "1 Hari",
    sla: "29 Okt 2024",
    statusText: "Tepat Waktu",
    statusType: "g"
  },
  {
    id: "PNB-2024-BK097",
    title: "Jaringan IoT & Otomasi Smart Campus Industri 4.0",
    meta: "Modul Praktikum · 180 Hlm",
    author: "I Wayan Suardinatha, S.T., M.T.",
    dept: "Teknik Elektro",
    stage: 2,
    stageName: "Pemeriksaan AI",
    pic: "Sistem Otomasi AI PNB",
    duration: "1 Hari",
    sla: "30 Okt 2024",
    statusText: "Tepat Waktu",
    statusType: "g"
  },
  {
    id: "PNB-2024-BK089",
    title: "Konstruksi Beton Bertulang Gempa Sesuai SNI Terbaru",
    meta: "Buku Referensi · 340 Hlm",
    author: "Ir. Gusti Ketut Sudipta, M.T.",
    dept: "Teknik Sipil",
    stage: 7,
    stageName: "Proses Cetak Offset",
    pic: "Unit Percetakan PNB",
    duration: "3 Hari",
    sla: "27 Okt 2024",
    statusText: "Tepat Waktu",
    statusType: "g"
  }
];

export const PIPELINE_STAGES = [
  { id: 1, count: "18 Naskah", name: "Pengajuan Naskah", desc: "Inflow draf dosen melalui portal mandiri.", sla: "1 - 2 Hari", note: "Berjalan Lancar", type: "" },
  { id: 2, count: "12 Naskah", name: "Pemeriksaan AI", desc: "Cek plagiasi Turnitin & standarisasi struktur.", sla: "2 Hari", note: "Otomatis 100%", type: "" },
  { id: 3, count: "8 Naskah", name: "Verifikasi Admin", desc: "Kelengkapan berkas MoU, surat orisinalitas.", sla: "3 Hari", note: "Terverifikasi Baik", type: "" },
  { id: 4, count: "10 Naskah", name: "Review & Peer Review", desc: "Telaah substansi materi kepakaran vokasi.", sla: "12 Hari (Kritis)", note: "3 Naskah Menunggu Reviewer", type: "w" },
  { id: 5, count: "8 Naskah", name: "Persetujuan Direksi", desc: "Approval penerbitan & pengesahan barcode.", sla: "2 - 3 Hari", note: "Menanti SK Direktur", type: "" },
  { id: 6, count: "5 Naskah", name: "Pengurusan ISBN", desc: "Integrasi Perpusnas RI & pembuatan barcode.", sla: "3 Hari", note: "API Perpusnas Siap", type: "" },
  { id: 7, count: "5 Naskah", name: "Pencetakan Offset", desc: "Percetakan PNB, dummy check, jilid soft/hard.", sla: "5 Hari", note: "Mesin Siap Cetak", type: "" },
  { id: 8, count: "4 Baru", name: "Diterbitkan & Distribusi", desc: "Gudang PNB Press, marketplace & perpus.", sla: "Selesai (24 Hari)", note: "Siap Kirim", type: "ok" }
];
