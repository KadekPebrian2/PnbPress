import React, { useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import '../../styles/exec-portal.css';
import ProfileMenu from '../ProfileMenu';
import PnbEmblem from '../PnbEmblem';
import {
  EDITOR_QUEUE,
  INITIAL_VERIF_LIST,
  REVIEWERS_LIST
} from '../../data/editorData';

const STEP_LABELS = [
  "Penerimaan Naskah",
  "Pengajuan ISBN",
  "Tata Letak & Barcode",
  "Verifikasi Dummy",
  "Pencetakan Masal"
];

export default function EditorPortal() {
  const { currentUser, logout, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('edash');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const mainRef = useRef(null);
  const detRef = useRef(null);

  // Verifikasi naskah state
  const [verifList, setVerifList] = useState(INITIAL_VERIF_LIST);

  // Reviewer assignment state
  const [reviewerAssignments, setReviewerAssignments] = useState({
    'PNB-2025-008': 'Prof. Dr. Ir. Ketut Suarta, M.T.',
    'PNB-2025-001': '',
    'PNB-2024-042': 'Dr. Wayan Sujana, S.T., M.Eng.',
    'PNB-2025-029': 'Dr. Ni Luh Ayu, M.Par.'
  });

  // Selected ISBN item
  const [selectedQueueIndex, setSelectedQueueIndex] = useState(0);
  const [isbnCategoryFilter, setIsbnCategoryFilter] = useState('Semua Kategori');
  const [isbnStatusFilter, setIsbnStatusFilter] = useState('Semua Status Produksi');
  const [isbnPage, setIsbnPage] = useState(1);

  // Print orders filter
  const [printTab, setPrintTab] = useState('all');
  const [printSearch, setPrintSearch] = useState('');
  const [printPage, setPrintPage] = useState(1);
  const [qcChecks, setQcChecks] = useState([true, true, true, false]);
  const [qcNote, setQcNote] = useState('');

  // Report filters
  const [repJurusan, setRepJurusan] = useState('Semua Jurusan');
  const [repKategori, setRepKategori] = useState('Semua Kategori');
  const [repDistribusi, setRepDistribusi] = useState('Status Distribusi: Semua');
  const [repPage, setRepPage] = useState(1);

  const navItems = [
    { id: 'edash', label: 'Dashboard', icon: '▦' },
    { id: 'verif', label: 'Verifikasi Naskah', icon: '✓' },
    { id: 'review', label: 'Review Naskah', icon: '▤' },
    { id: 'revisi', label: 'Manajemen Revisi', icon: '↻' },
    { id: 'isbn', label: 'ISBN & Produksi', icon: '▥' },
    { id: 'cetak', label: 'Percetakan', icon: '⎙' },
    { id: 'laporan', label: 'Laporan', icon: '▨' }
  ];

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setNotifOpen(false);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  const handleVerifAction = (index, action) => {
    const updated = [...verifList];
    if (action === 'ok') {
      updated[index] = { ...updated[index], s: 'Disetujui' };
      showToast('Naskah disetujui, masuk peer review');
    } else if (action === 'no') {
      updated[index] = { ...updated[index], s: 'Ditolak' };
      showToast('Naskah ditolak, penulis diberi tahu');
    } else {
      updated[index] = { ...updated[index], s: 'Menunggu' };
      showToast('Naskah dibuka ulang');
    }
    setVerifList(updated);
  };

  const handleReviewerChange = (code, rev) => {
    setReviewerAssignments((prev) => ({ ...prev, [code]: rev }));
    if (rev) showToast('Reviewer ditugaskan: ' + rev);
  };

  const selectedItem = EDITOR_QUEUE[selectedQueueIndex] || EDITOR_QUEUE[0];
  const isIsbnValid = selectedItem?.isbn?.startsWith('978');

  const filteredQueue = EDITOR_QUEUE.filter((item) => {
    const matchCat = isbnCategoryFilter === 'Semua Kategori' || item.kt === isbnCategoryFilter;
    const matchStat = isbnStatusFilter === 'Semua Status Produksi' || item.st === isbnStatusFilter;
    return matchCat && matchStat;
  });

  const printOrders = [
    { no: "ORD-2024-041", isbn: "978-623-8890-41-2", title: "Akuntansi Keuangan Perhotelan Berbasis USALI", author: "Ni Luh Gede Sari, S.E., M.Ak", copies: "350 Eks", spec: "Bookpaper 72gr · B5 Softcover", inDate: "Masuk: 22 Okt 2024", est: "Est. selesai: 25 Okt 2024", status: "Sedang Dicetak", badgeColor: "b", tabKey: "dicetak", action: "Update Status" },
    { no: "ORD-2024-042", isbn: "978-623-8890-35-1", title: "Dasar Sistem Kendali Cerdas Berbasis Fuzzy Logic", author: "Prof. Dr. Ir. I Wayan Suparta, M.T.", copies: "200 Eks", spec: "HVS 80gr · Softcover", inDate: "Masuk: 23 Okt 2024", est: "Est. selesai: 27 Okt 2024", status: "Menunggu Cetak", badgeColor: "y", tabKey: "menunggu", action: "Mulai Proses Cetak" },
    { no: "ORD-2024-039", isbn: "978-623-8890-39-9", title: "Strategi Pemasaran Destinasi Ekowisata Pesisir Bali", author: "Prof. Dr. I Made Sudarma", copies: "500 Eks", spec: "Bookpaper 72gr · Hardcover", inDate: "Masuk: 19 Okt 2024", est: "Est. selesai: 24 Okt 2024", status: "Finishing & Jilid", badgeColor: "b", tabKey: "finishing", action: "Periksa Sampel" },
    { no: "ORD-2024-038", isbn: "978-623-8890-38-2", title: "Metode Penelitian Terapan Pariwisata Vokasi", author: "Dr. Ir. I Made Darma, M.Pd", copies: "300 Eks", spec: "Bookpaper 72gr · Perfect Binding", inDate: "Masuk: 18 Okt 2024", est: "Selesai: 23 Okt 2024", status: "Selesai (Lolos QC)", badgeColor: "g", tabKey: "selesai", action: "Serah Terima Gudang" }
  ];

  const filteredPrintOrders = printOrders.filter((ord) => {
    const matchTab = printTab === 'all' || ord.tabKey === printTab;
    const matchQ = (ord.no + ord.isbn + ord.title + ord.author + ord.spec + ord.status).toLowerCase().includes(printSearch.toLowerCase());
    return matchTab && matchQ;
  });

  const reportRows = [
    ["PNB-2024-009", "978-623-8890-41-2", "Sistem Kontrol Industri Berbasis IoT dan PLC", "Ir. Ketut Gede Sudiartha, S.T., M.T. & Tim", "Teknik Elektro", "Buku Ajar", "18 Okt 2024", 300, "Lengkap Disalurkan", "g"],
    ["PNB-2024-008", "978-623-8890-40-5", "Akuntansi Forensik & Audit Investigasi Sektor Publik", "Dr. Ni Luh Putri Sandhiyasa, S.E., M.Si.", "Akuntansi", "Buku Monograf", "12 Okt 2024", 250, "Lengkap Disalurkan", "g"],
    ["PNB-2024-005", "978-623-8890-39-9", "Gastronomi Bali: Transformasi Kuliner Lokal Berkelanjutan", "Dr. I Gusti Agung Mahendra, M.Par.", "Pariwisata", "Buku Referensi", "05 Okt 2024", 500, "Distribusi Toko Buku", "b"],
    ["PNB-2024-002", "978-623-8890-38-2", "Pengelolaan Material Komposit Maritim", "Prof. Dr. I Wayan Arya, S.T., M.T., Ph.D.", "Teknik Mesin", "Buku Ajar", "28 Sep 2024", 200, "Lengkap Disalurkan", "g"],
    ["PNB-2024-079", "978-623-8890-37-5", "Manajemen Konstruksi Ramping (Lean Construction)", "Ir. I Dewa Made Santosa, M.T.", "Teknik Sipil", "Buku Ajar", "15 Sep 2024", 200, "Menunggu Depot Bali", "y"]
  ];

  const filteredReportRows = reportRows.filter((r) => {
    const matchJ = repJurusan === 'Semua Jurusan' || r[4] === repJurusan;
    const matchK = repKategori === 'Semua Kategori' || r[5] === repKategori;
    const matchD = repDistribusi === 'Status Distribusi: Semua' || r[8] === repDistribusi;
    return matchJ && matchK && matchD;
  });

  const notifications = [
    ["📥", "5 naskah baru perlu verifikasi", "verif"],
    ["🔢", "Respon Perpusnas PNB-2024-PRB-021", "isbn"],
    ["⎙", "Order 080-2024-042 menunggu antrean cetak", "cetak"],
    ["📊", "Laporan kinerja kuartal siap diunduh", "laporan"]
  ];

  const currentDate = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const SC = { Menunggu: "y", Disetujui: "g", Ditolak: "r" };

  return (
    <div className="exec-shell">
      {/* Sidebar */}
      <aside id="sd" aria-label="Menu utama">
        <div className="br" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px', padding: '0 6px 16px' }}>
          <PnbEmblem height="auto" style={{ width: '100%', maxWidth: '196px', borderRadius: '8px' }} />
          <div>
            <small id="rl">Sistem Penerbitan Digital</small>
          </div>
        </div>

        <nav id="mn" style={{ display: 'grid', gap: '3px' }}>
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`m ${activeTab === item.id ? 'on' : ''}`}
              onClick={() => switchTab(item.id)}
              title={item.label}
              aria-label={item.label}
            >
              <span>{item.icon}</span>
              <span className="tx">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="bot">
          <div id="ex">
            <div className="api">
              <span>●</span>
              <span className="tx">Status: Perpusnas API online</span>
            </div>
          </div>
          <button
            className="m"
            onClick={() => setNotifOpen(!notifOpen)}
            title="Notifikasi"
            aria-label="Notifikasi"
          >
            <span>🔔</span>
            <span className="tx">Notifikasi</span>
            <em>3</em>
          </button>
          <button
            className="m"
            onClick={logout}
            title="Logout"
            aria-label="Logout"
          >
            <span>⎋</span>
            <span className="tx">Logout</span>
          </button>
        </div>
      </aside>

      {/* Topbar */}
      <header>
        <label className="sr">
          <input
            id="q"
            type="search"
            placeholder="Cari ID naskah, ISBN, judul, atau penulis..."
            aria-label="Cari"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const q = searchQuery.toLowerCase().trim();
                switchTab('isbn');
                const found = EDITOR_QUEUE.findIndex((b) => (b.t + b.k + b.a).toLowerCase().includes(q));
                if (found >= 0) {
                  setSelectedQueueIndex(found);
                } else {
                  showToast('Naskah tidak ditemukan');
                }
              }
            }}
          />
        </label>
        <span className="sp" />
        <span className="chip" id="dt">{currentDate}</span>

        <span style={{ position: 'relative' }}>
          <button
            className="ib"
            id="bl"
            aria-label="Notifikasi"
            aria-haspopup="true"
            onClick={() => setNotifOpen(!notifOpen)}
          >
            🔔<i />
          </button>
          {notifOpen && (
            <div className="pop" id="pp">
              <h4>Notifikasi</h4>
              {notifications.map((n, i) => (
                <button key={i} onClick={() => switchTab(n[2])}>
                  <u>{n[0]}</u>
                  {n[1]}
                </button>
              ))}
            </div>
          )}
        </span>

        <button className="ib" onClick={() => showToast('Pusat bantuan editor (demo)')} aria-label="Bantuan">
          ?
        </button>

        <div className="role-pop-wrap">
          <div
            className="me"
            role="button"
            tabIndex={0}
            onClick={() => setProfileOpen(!profileOpen)}
            onKeyDown={(e) => e.key === 'Enter' && setProfileOpen(!profileOpen)}
          >
            <span id="un">{currentUser?.name || 'Admin PNB Press'}</span>
            <i id="ua">{currentUser?.avatar || 'AP'}</i>
          </div>
          <ProfileMenu open={profileOpen} onClose={() => setProfileOpen(false)} />
        </div>
      </header>

      {/* Main Content */}
      <main id="mm" ref={mainRef}>
        <div id="v" key={activeTab}>
          {/* 1. DASHBOARD EDITOR */}
          {activeTab === 'edash' && (
            <>
              <div className="bc">Beranda Editorial › <b>Dashboard</b></div>
              <div className="ph">
                <div>
                  <h1>Dashboard editor</h1>
                  <p>Ringkasan antrean kerja redaksi hari ini.</p>
                </div>
                <div className="pa">
                  <button className="pb p" onClick={() => switchTab('verif')}>Verifikasi naskah baru</button>
                </div>
              </div>

              <div className="g4">
                <div className="pc st" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => switchTab('verif')}>
                  <div className="t">Naskah baru masuk<u>▤</u></div>
                  <b>12</b>
                  <span>3 hari terakhir</span>
                </div>
                <div className="pc st" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => switchTab('verif')}>
                  <div className="t">Perlu verifikasi<u>✓</u></div>
                  <b>5</b>
                  <span>Menunggu cek berkas</span>
                </div>
                <div className="pc st" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => switchTab('review')}>
                  <div className="t">Dalam peer review<u>◔</u></div>
                  <b>14</b>
                  <span>6 reviewer aktif</span>
                </div>
                <div className="pc st" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => switchTab('revisi')}>
                  <div className="t">Perlu revisi<u>↻</u></div>
                  <b>6</b>
                  <span className="dn">2 melewati tenggat</span>
                </div>
              </div>

              <div className="cols">
                <div className="pc">
                  <h3>Prioritas hari ini</h3>
                  {[
                    ["✓", "Verifikasi 5 naskah baru", "Cek similarity & kelengkapan berkas", "verif"],
                    ["🔢", "Respon Perpusnas PNB-2024-PRB-021", "Pengajuan ISBN menunggu balasan", "isbn"],
                    ["⎙", "Order cetak 080-2024-042", "Menunggu antrean mesin", "cetak"],
                    ["↻", "2 revisi melewati tenggat", "Kirim pengingat ke penulis", "revisi"]
                  ].map((e, i) => (
                    <div className="ev" key={i}>
                      <u>{e[0]}</u>
                      <div style={{ flex: 1 }}>
                        <b>{e[1]}</b>
                        <small>{e[2]}</small>
                      </div>
                      <button className="pb s" onClick={() => switchTab(e[3])}>Buka</button>
                    </div>
                  ))}
                </div>

                <div className="pc">
                  <h3>Aktivitas terbaru</h3>
                  {[
                    ["📥", "Naskah PNB-2025-035 masuk", "10 menit lalu"],
                    ["✔", "PNB-2024-PRB-017 siap antrean cetak", "1 jam lalu"],
                    ["✎", "Reviewer 2 mengirim penilaian", "Kemarin 15:40"]
                  ].map((e, i) => (
                    <div className="ev" key={i}>
                      <u>{e[0]}</u>
                      <div>
                        <b>{e[1]}</b>
                        <small>{e[2]}</small>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 2. VERIFIKASI NASKAH */}
          {activeTab === 'verif' && (
            <>
              <div className="bc">Beranda Editorial › <b>Tahap awal</b></div>
              <div className="ph">
                <div>
                  <h1>Verifikasi naskah</h1>
                  <p>Periksa kelengkapan berkas, surat orisinalitas, dan hasil uji similarity sebelum naskah masuk peer review.</p>
                </div>
                <div className="pa">
                  <button className="pb" onClick={() => showToast('Rekap diunduh')}>⬇ Unduh rekap</button>
                  <button className="pb p" onClick={() => showToast('Template cek berkas dibuka')}>Template cek berkas</button>
                </div>
              </div>

              <div className="pc">
                <div className="hd">
                  <div>
                    <h3>Antrean verifikasi</h3>
                    <p id="vn">{verifList.filter((b) => b.s === 'Menunggu').length} naskah menunggu keputusan</p>
                  </div>
                </div>
                <div className="tw">
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Kode &amp; judul</th>
                        <th>Penulis</th>
                        <th>Similarity</th>
                        <th>Kelengkapan</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody id="vt">
                      {verifList.map((b, i) => (
                        <tr key={b.k}>
                          <td>
                            <span className="id">{b.k}</span>
                            <strong>{b.t}</strong>
                          </td>
                          <td>{b.a}</td>
                          <td style={{ minWidth: '110px' }}>
                            <div className={`pr ${b.sim > 25 ? 'r' : 'g'}`}>
                              <i style={{ width: `${Math.min(100, b.sim * 2)}%` }} />
                            </div>
                            <span className="sub">{b.sim}%</span>
                          </td>
                          <td>{b.kl}</td>
                          <td><span className={`b ${SC[b.s]}`}>{b.s}</span></td>
                          <td>
                            {b.s === 'Menunggu' ? (
                              <>
                                <button className="pb s p" onClick={() => handleVerifAction(i, 'ok')}>Setujui</button>{' '}
                                <button className="pb s" onClick={() => handleVerifAction(i, 'no')}>Tolak</button>
                              </>
                            ) : (
                              <button className="pb s" onClick={() => handleVerifAction(i, 're')}>Buka ulang</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* 3. REVIEW NASKAH */}
          {activeTab === 'review' && (
            <>
              <div className="bc">Beranda Editorial › <b>Peer review</b></div>
              <div className="ph">
                <div>
                  <h1>Review naskah</h1>
                  <p>Tugaskan mitra bestari dan pantau tenggat penilaian.</p>
                </div>
                <div className="pa">
                  <button className="pb p" onClick={() => showToast('Tambah reviewer')}>+ Tambah reviewer</button>
                </div>
              </div>

              <div className="g4">
                <div className="pc st"><div className="t">Sedang direview<u>◔</u></div><b>14</b><span>6 reviewer aktif</span></div>
                <div className="pc st"><div className="t">Selesai bulan ini<u>✓</u></div><b>9</b><span className="up">Rata-rata 12 hari</span></div>
                <div className="pc st"><div className="t">Terlambat<u>⏳</u></div><b>2</b><span className="dn">Lewat tenggat</span></div>
              </div>

              <div className="pc">
                <h3>Daftar penugasan</h3>
                <div className="tw">
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Naskah</th>
                        <th>Reviewer</th>
                        <th>Tenggat</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { code: "PNB-2025-008", title: "Kinematika dan Dinamika Mesin", deadline: "24 Jan 2025", badge: <span className="b b">Berjalan</span> },
                        { code: "PNB-2025-001", title: "Panduan Audit Energi Hotel", deadline: "-", badge: <span className="b y">Belum ditugaskan</span> },
                        { code: "PNB-2024-042", title: "Sistem Otomasi PLC & SCADA", deadline: "02 Nov 2024", badge: <span className="b r">Terlambat</span> },
                        { code: "PNB-2025-029", title: "Pemasaran Destinasi Pesisir", deadline: "10 Feb 2025", badge: <span className="b g">Selesai</span> }
                      ].map((row, idx) => (
                        <tr key={idx}>
                          <td>
                            <strong>{row.title}</strong>
                            <span className="id">{row.code}</span>
                          </td>
                          <td>
                            <select
                              className="sl"
                              aria-label="Tugaskan reviewer"
                              value={reviewerAssignments[row.code] || ''}
                              onChange={(e) => handleReviewerChange(row.code, e.target.value)}
                            >
                              <option value="">Pilih reviewer...</option>
                              {REVIEWERS_LIST.map((r) => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                          </td>
                          <td>{row.deadline}</td>
                          <td>{row.badge}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* 4. MANAJEMEN REVISI */}
          {activeTab === 'revisi' && (
            <>
              <div className="bc">Beranda Editorial › <b>Revisi</b></div>
              <div className="ph">
                <div>
                  <h1>Manajemen revisi</h1>
                  <p>Pantau naskah yang sedang diperbaiki penulis dan kirim pengingat tenggat.</p>
                </div>
                <div className="pa">
                  <button className="pb" onClick={() => showToast('Kirim pengingat massal')}>Kirim pengingat massal</button>
                </div>
              </div>

              <div className="pc">
                {[
                  ["Termodinamika Terapan untuk PLTS", "Dr. Ir. I Made Kertayasa, M.T.", 80, "28 Feb 2025", "Putaran 1", "y"],
                  ["Sistem Kontrol Industri Berbasis IoT", "Ir. Ketut Darma, M.T.", 45, "10 Mar 2025", "Putaran 2", "b"],
                  ["Akuntansi Forensik Sektor Publik", "Dra. Luh Sari, M.Si.", 100, "Selesai", "Putaran 1", "g"]
                ].map((r, i) => (
                  <div className="ev" key={i}>
                    <u>↻</u>
                    <div style={{ flex: 1 }}>
                      <b>{r[0]}</b>
                      <small>{r[1]} · {r[4]} · Tenggat {r[3]}</small>
                      <div style={{ marginTop: '8px', maxWidth: '360px' }}>
                        <div className={`pr ${r[5] === 'g' ? 'g' : ''}`}>
                          <i style={{ width: `${r[2]}%` }} />
                        </div>
                      </div>
                    </div>
                    {r[5] === 'g' ? (
                      <span className="b g">Selesai</span>
                    ) : (
                      <button className="pb s" onClick={() => showToast(`Pengingat dikirim ke ${r[1]}`)}>
                        Kirim pengingat
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* 5. ISBN & PRODUKSI */}
          {activeTab === 'isbn' && (
            <>
              <div className="bc">Beranda Editorial › <b>Tahap Pasca-Penerimaan</b></div>
              <div className="ph">
                <div>
                  <h1>Manajemen ISBN &amp; Pra-Produksi Buku</h1>
                  <p>Pengelolaan permohonan ISBN ke Perpusnas, penetapan spesifikasi cetak, tata letak (layouting), dan verifikasi dummy buku.</p>
                </div>
                <div className="pa">
                  <button className="pb" onClick={() => showToast('Sinkronisasi Perpusnas API')}>⟳ Sinkronisasi Perpusnas API</button>
                  <button className="pb p" onClick={() => showToast('Input ISBN Baru')}>+ Input ISBN Baru / Permohonan</button>
                </div>
              </div>

              <div className="g4">
                <div className="pc st"><div className="t">Permohonan ISBN Diproses<u>▤</u></div><b>4 <small>Buku</small></b><span>SLA rata-rata 3 hari kerja Perpusnas</span></div>
                <div className="pc st"><div className="t">ISBN Terbit (Siap Layout)<u>▥</u></div><b>6 <small>Buku</small></b><span>Barcode &amp; e-KDT unduh</span></div>
                <div className="pc st"><div className="t">Tahap Proofreading &amp; Dummy<u>✎</u></div><b>3 <small>Buku</small></b><span>Pemeriksaan pra-cetak akhir</span></div>
                <div className="pc st"><div className="t">Sisa Kuota ISBN 2024<u>◔</u></div><b>42 <small>/ 75 Kuota</small></b><div className="pr" style={{ margin: '4px 0' }}><i style={{ width: '56%' }} /></div><span>56% kuota tersisa</span></div>
              </div>

              {/* Detail Panel (#det) */}
              {selectedItem && (
                <div className="pc" id="det" ref={detRef}>
                  <div className="dh">
                    <div>
                      <div className="tg">
                        <span className="b b">{selectedItem.kt.toUpperCase()} VOKASI</span>
                        <span className="sub">Jurusan {selectedItem.j}</span>
                      </div>
                      <h3 className="dt">{selectedItem.t}</h3>
                      <p className="sub">Penulis Utama: <b style={{ color: 'var(--tx)' }}>{selectedItem.a}</b></p>
                    </div>
                    <div className="stt">
                      <small>STATUS ALUR PRODUKSI</small>
                      <span className={`b ${selectedItem.c}`}>
                        {isIsbnValid ? `ISBN Diterbitkan (${selectedItem.isbn})` : `ISBN ${selectedItem.isbn}`} — {selectedItem.st}
                      </span>
                    </div>
                  </div>

                  {/* 5-step horizontal stepper (.stp) */}
                  <div className="stp">
                    {STEP_LABELS.map((s, i) => (
                      <div key={i} className={`s ${i < selectedItem.s ? 'd' : i === selectedItem.s ? 'c' : ''}`}>
                        <u>{i < selectedItem.s ? '✓' : i + 1}</u>
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>

                  <div className="cols" style={{ margin: 0 }}>
                    <div>
                      <div className="ibx">
                        <div>
                          <small className="sub">
                            NOMOR REGISTRASI ISBN PERPUSNAS{' '}
                            {isIsbnValid
                              ? <span className="b g">✓ Terverifikasi Perpusnas</span>
                              : <span className="b y">Menunggu Perpusnas</span>}
                          </small>
                          <b className="inum">{selectedItem.isbn}</b>
                        </div>
                        <div className="pa">
                          <button className="pb s" onClick={() => showToast('ISBN disalin')}>⧉ Salin</button>
                          <button className="pb s" onClick={() => showToast('Barcode EPS diunduh')}>⬇ Unduh Barcode (EPS)</button>
                          <button className="pb s" onClick={() => showToast('e-KDT diunduh')}>e-KDT</button>
                        </div>
                      </div>

                      <h3 style={{ margin: '18px 0 4px' }}>Spesifikasi Produksi &amp; Pra-Cetak</h3>
                      <div className="sp2">
                        <div><small>FORMAT &amp; UKURAN BUKU</small><b>UNESCO B5 (15,5 × 23,0 cm)</b><span className="sub">Standar resmi naskah diktat vokasi</span></div>
                        <div><small>KETEBALAN &amp; HALAMAN</small><b>{selectedItem.hal}</b><span className="sub">Estimasi ketebalan punggung (spine): 14,8 mm</span></div>
                        <div><small>BAHAN KERTAS ISI</small><b>Bookpaper 72 gsm</b><span className="sub">Nyaman dibaca, tidak silau</span></div>
                        <div><small>FINISHING COVER &amp; JILID</small><b>Art Carton 260 gsm + Laminasi Doff + Spot UV</b><span className="sub">Softcover jahit benang + lem panas (perfect binding)</span></div>
                        <div><small>RENCANA TIRAS / OPLAH CETAK</small><b>350 Eksemplar</b><span className="sub">300 mahasiswa + 50 deposit Perpusnas</span></div>
                        <div><small>TARGET TIMELINE PRODUKSI</small><b>Siap Cetak: {selectedItem.tg}</b><span className="sub">Mulai layout: 18 Okt 2024</span></div>
                      </div>

                      <div className="pa" style={{ marginTop: '16px' }}>
                        <button className="pb" onClick={() => showToast('Dikembalikan ke editor')}>↩ Kembalikan ke Editor</button>
                        <button className="pb" onClick={() => showToast('Cover diunggah')}>⬆ Upload Revisi Cover</button>
                        <button className="pb" onClick={() => showToast('Dummy PDF dibuka')}>Pratinjau Dummy PDF</button>
                        <button className="pb p" onClick={() => showToast('Dikirim ke antrean cetak')}>➤ Kirim ke Antrean Cetak</button>
                      </div>
                    </div>

                    <div className="pnl">
                      <small className="sub">COVER PREVIEW &amp; MOCKUP</small>
                      <div className="cover">
                        <span>{selectedItem.t.split(' ').slice(0, 4).join(' ')}</span>
                      </div>
                      <div className="fz">
                        <span>Ukuran berkas: 28 MB</span>
                        <button className="pb s" onClick={() => showToast('Pratinjau layar penuh')}>⤢ Fullsize</button>
                      </div>
                      <div className="hd" style={{ margin: '16px 0 0' }}>
                        <h3>Status Cek Pra-Cetak (Pre-flight)</h3>
                        <span className="b g">4/4 Lolos</span>
                      </div>
                      <ul className="ck">
                        {[
                          "Resolusi Gambar Cover (300 DPI)",
                          "Lebar Bleed 3mm Seluruh Sisi",
                          "Font Embedded & Outlined",
                          "Margin UNESCO 15 mm Inner/Outer Safe"
                        ].map((c, idx) => (
                          <li key={idx}>
                            <span style={{ color: '#16a34a' }}>✓</span>
                            <span>{c}</span>
                            <span className="b g">Lolos</span>
                          </li>
                        ))}
                      </ul>
                      <p className="sub" style={{ fontStyle: 'italic', fontSize: '11px' }}>
                        *File siap diproses ke pelat cetak CTP (Computer to Plate) tanpa peringatan distorsi format.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Antrean ISBN */}
              <div className="pc" style={{ marginTop: '20px' }}>
                <div className="hd">
                  <div>
                    <h3>Antrean ISBN &amp; Produksi Buku Lainnya</h3>
                    <p>Daftar naskah Politeknik Negeri Bali yang sedang dalam tahap pasca-review.</p>
                  </div>
                  <div className="fl">
                    <select id="fk" aria-label="Kategori" value={isbnCategoryFilter} onChange={(e) => setIsbnCategoryFilter(e.target.value)}>
                      <option>Semua Kategori</option>
                      <option>Buku Ajar</option>
                      <option>Monograf</option>
                      <option>Buku Referensi</option>
                      <option>Buku Praktikum</option>
                    </select>
                    <select id="fs" aria-label="Status" value={isbnStatusFilter} onChange={(e) => setIsbnStatusFilter(e.target.value)}>
                      <option>Semua Status Produksi</option>
                      <option>Validasi Dummy</option>
                      <option>Respon Perpusnas</option>
                      <option>Dalam Layouting</option>
                      <option>Siap Antrean Cetak</option>
                    </select>
                    <button className="pb s" onClick={() => showToast('Antrean diekspor')} aria-label="Unduh">⬇</button>
                  </div>
                </div>

                <div className="tw">
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Kode &amp; Judul Buku</th>
                        <th>Penulis &amp; Jurusan</th>
                        <th>Nomor ISBN</th>
                        <th>Kategori</th>
                        <th>Progres Produksi</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody id="qt">
                      {filteredQueue.map((b) => {
                        const origIdx = EDITOR_QUEUE.indexOf(b);
                        const isSel = selectedQueueIndex === origIdx;
                        return (
                          <tr key={b.k} className={isSel ? 'sel' : ''}>
                            <td>
                              <span className="id">{b.k}</span>
                              <strong>{b.t}</strong>
                            </td>
                            <td>
                              {b.a}
                              <br />
                              <span className="sub">Jurusan {b.j}</span>
                            </td>
                            <td className="id">{b.isbn}</td>
                            <td>{b.kt}</td>
                            <td style={{ minWidth: '140px' }}>
                              <div className="pw">
                                <div className={`pr ${b.c === 'g' ? 'g' : b.c === 'y' ? 'y' : ''}`}>
                                  <i style={{ width: `${b.p}%` }} />
                                </div>
                                <span>{b.p}%</span>
                              </div>
                              <span className="sub">{b.ph}</span>
                            </td>
                            <td><span className={`b ${b.c}`}>{b.st}</span></td>
                            <td>
                              <button
                                className={`pb s ${isSel ? 'p' : ''}`}
                                onClick={() => {
                                  setSelectedQueueIndex(origIdx);
                                  detRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                }}
                              >
                                {isSel ? 'Buka Panel' : 'Detail'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="pg">
                  <span>Menampilkan 1 - {filteredQueue.length} dari 18 naskah dalam tahap pasca-review</span>
                  <div>
                    <button onClick={() => setIsbnPage((p) => Math.max(1, p - 1))}>‹</button>
                    {[1, 2, 3].map((p) => (
                      <button key={p} className={isbnPage === p ? 'on' : ''} onClick={() => setIsbnPage(p)}>{p}</button>
                    ))}
                    <button onClick={() => setIsbnPage((p) => Math.min(3, p + 1))}>›</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 6. PERCETAKAN */}
          {activeTab === 'cetak' && (
            <>
              <div className="bc">Beranda Editorial › <b>Unit Percetakan PNB</b></div>
              <div className="ph">
                <div>
                  <h1>Manajemen &amp; Monitoring Percetakan</h1>
                  <p>Pemantauan antrean mesin cetak offset &amp; digital, kontrol kualitas (QC) proofing, dan penyelesaian pesanan cetak buku Politeknik Negeri Bali.</p>
                </div>
                <div className="pa">
                  <button className="pb" onClick={() => showToast('Jadwal Mesin Cetak')}>📅 Jadwal Mesin Cetak</button>
                  <button className="pb p" onClick={() => showToast('Input Order Cetak Ulang / Naskah Baru')}>⊕ Input Order Cetak Ulang / Naskah Baru</button>
                </div>
              </div>

              <div className="g4">
                <div className="pc st"><div className="t">Menunggu Antrean Mesin<u>⏳</u></div><b>3 <small>Judul</small></b><span>Total 950 eksemplar dalam pipeline</span></div>
                <div className="pc st"><div className="t">Sedang Berjalan di Mesin<u>⚙</u></div><b>2 <small>Judul</small></b><span>Offset Heidelberg &amp; Digital Press</span></div>
                <div className="pc st"><div className="t">Tahap Jilid &amp; Finishing<u>▤</u></div><b>4 <small>Judul</small></b><span>Laminasi, lem panas &amp; trimming</span></div>
                <div className="pc st"><div className="t">Selesai &amp; Siap Kirim / Gudang<u>✓</u></div><b>15 <small>Judul</small></b><span>Bulan berjalan (Oktober 2024)</span></div>
              </div>

              <div className="pc">
                <div className="hd">
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <h3>Live Monitor Workshop &amp; Mesin Cetak</h3>
                    <span className="b b">LIVE TELEMETRY</span>
                  </div>
                  <span className="sub"><span style={{ color: '#16a34a' }}>●</span> Sinkronisasi Otomatis: 10 Detik</span>
                </div>
                <div className="mcs">
                  {[
                    ["01", "Offset Heidelberg SM-52", "Akuntansi Keuangan Perhotelan", "220 / 350 Eks", 62, "Gede Wirawan", "Speed: 4.800 lbr/jam", "AKTIF BERJALAN", "g"],
                    ["02", "Digital Press Konica C6085", "Panduan Praktikum Mekanika Fluida", "75 / 100 Eks", 75, "Made Sukadana", "Toner: 82%", "AKTIF BERJALAN", "g"],
                    ["03", "Laminasi & UV Varnishing", "Standby menunggu batch berikutnya (ORD-2024-039)", "", 0, "Wayan Sudarta", "Temp: 110°C Ready", "IDLE / SIAP", "n"]
                  ].map((m, idx) => (
                    <div className="mc" key={idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                        <small className="id">SLOT MESIN {m[0]}</small>
                        <span className={`b ${m[8]}`}>{m[7]}</span>
                      </div>
                      <b>{m[1]}</b>
                      <span className="sub">
                        {m[8] === 'n' ? '' : 'Pekerjaan berjalan: '}
                        <b style={{ display: 'inline', fontSize: '12px', color: 'var(--tx)' }}>{m[2]}</b>
                      </span>
                      {m[4] > 0 && (
                        <>
                          <div className="pw">
                            <div className="pr"><i style={{ width: `${m[4]}%` }} /></div>
                            <span>{m[4]}%</span>
                          </div>
                          <span className="sub">{m[3]}</span>
                        </>
                      )}
                      <div className="mf">
                        <span>Teknisi: {m[5]}</span>
                        <span>{m[6]}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="cols" style={{ marginTop: '20px' }}>
                <div className="pc">
                  <div className="hd">
                    <div>
                      <h3>Antrean Pesanan Cetak Buku</h3>
                      <p>Daftar pesanan buku yang dijadwalkan pencetakan institusi PNB.</p>
                    </div>
                  </div>
                  <div className="tabs" id="ctabs">
                    {[
                      ["all", "Semua Status (12)"],
                      ["menunggu", "Menunggu Antrean (3)"],
                      ["dicetak", "Sedang Dicetak (2)"],
                      ["finishing", "Finishing (4)"],
                      ["selesai", "Selesai (3)"]
                    ].map((t) => (
                      <button
                        key={t[0]}
                        className={printTab === t[0] ? 'on' : ''}
                        onClick={() => setPrintTab(t[0])}
                      >
                        {t[1]}
                      </button>
                    ))}
                    <input
                      id="cq"
                      type="search"
                      placeholder="Filter order, ISBN, judul..."
                      aria-label="Filter order"
                      value={printSearch}
                      onChange={(e) => setPrintSearch(e.target.value)}
                    />
                  </div>
                  <div className="tw">
                    <table className="tb">
                      <thead>
                        <tr>
                          <th>No. Order &amp; ISBN</th>
                          <th>Judul Buku &amp; Penulis</th>
                          <th>Spesifikasi Cetak</th>
                          <th>Jadwal &amp; Rampung</th>
                          <th>Status</th>
                          <th>Aksi Cepat</th>
                        </tr>
                      </thead>
                      <tbody id="ct">
                        {filteredPrintOrders.map((r) => (
                          <tr key={r.no}>
                            <td><span className="id">{r.no}<br />{r.isbn}</span></td>
                            <td><strong>{r.title}</strong><span className="sub">{r.author}</span></td>
                            <td><b>{r.copies}</b><br /><span className="sub">{r.spec}</span></td>
                            <td>{r.inDate}<br /><span className="sub">{r.est}</span></td>
                            <td><span className={`b ${r.badgeColor}`}>{r.status}</span></td>
                            <td>
                              <button className="pb s" onClick={() => showToast(`${r.action}: ${r.no}`)}>
                                {r.action}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="pg">
                    <span>Menampilkan 1 - {filteredPrintOrders.length} dari 12 pesanan cetak aktif</span>
                    <div>
                      <button onClick={() => setPrintPage((p) => Math.max(1, p - 1))}>‹</button>
                      {[1, 2, 3].map((p) => (
                        <button key={p} className={printPage === p ? 'on' : ''} onClick={() => setPrintPage(p)}>{p}</button>
                      ))}
                      <button onClick={() => setPrintPage((p) => Math.min(3, p + 1))}>›</button>
                    </div>
                  </div>
                </div>

                <div className="pc">
                  <div className="hd">
                    <div>
                      <h3>Lembar QC Spot Check Buku</h3>
                      <p>Prosedur Standar Mutu Cetak PNB Press</p>
                    </div>
                    <span className="b n">SOP-QC-04</span>
                  </div>
                  <div className="note2">
                    <small>Buku sampel aktif: ORD-2024-039</small>
                    <b>Strategi Pemasaran Destinasi Ekowisata Pesisir Bali</b>
                  </div>
                  <ul className="ck">
                    {[
                      ["Presisi Register Warna Cover", "Toleransi pergeseran CMYK ≤ 0,08 mm"],
                      ["Kekuatan Binding & Jahit Punggung", "Uji tarik halaman: 4,5 kgf"],
                      ["Presisi Pemotongan Tepi (Trimming)", "Batas margin potong ±1 mm"],
                      ["Densitas Kepekatan Tinta Bookpaper", "Perlu pengukuran densitometer"]
                    ].map((c, i) => (
                      <li key={i}>
                        <input
                          type="checkbox"
                          checked={qcChecks[i]}
                          onChange={(e) => {
                            const next = [...qcChecks];
                            next[i] = e.target.checked;
                            setQcChecks(next);
                          }}
                          aria-label={c[0]}
                        />
                        <span>
                          {c[0]}
                          <small>{c[1]}</small>
                        </span>
                        <span className={`b ${qcChecks[i] ? 'g' : 'y'}`}>
                          {qcChecks[i] ? 'PASS' : 'CEK'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <label className="fm2">
                    Catatan tambahan
                    <textarea
                      rows={2}
                      placeholder="Tulis toleransi cetak atau instruksi khusus operator..."
                      value={qcNote}
                      onChange={(e) => setQcNote(e.target.value)}
                    />
                  </label>
                  <div className="pa" style={{ marginTop: '12px' }}>
                    <button className="pb p" onClick={() => showToast('Lolos QC divalidasi')}>✓ Validasi Lolos QC</button>
                    <button className="pb" onClick={() => showToast('Batch dikarantina')}>Karantina Batch</button>
                  </div>
                </div>
              </div>

              <div className="pc ban2">
                <span className="sh">🛡</span>
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <b>Standar Mutu Penerbitan Akademik Politeknik Negeri Bali</b>
                  <p>Setiap order cetak wajib melewati 3 tahap pemeriksaan: proofreading cetak coba, kalibrasi warna, dan final pull-test binding.</p>
                </div>
                <div className="sub">Akreditasi Press: <b>APPTI &amp; IKAPI Regional Bali</b></div>
              </div>
            </>
          )}

          {/* 7. LAPORAN */}
          {activeTab === 'laporan' && (
            <>
              <div className="bc">Beranda Editorial › <b>Analitik &amp; Laporan</b></div>
              <div className="ph">
                <div>
                  <h1>Laporan Kinerja &amp; Aktivitas Penerbitan PNB Press</h1>
                  <p>Rekapitulasi berkas naskah, audit produktivitas dosen per jurusan, serapan anggaran DIPA publikasi, dan realisasi regulasi.</p>
                </div>
                <div className="pa">
                  <button className="pb" onClick={() => showToast('Periode Kuartal 3 & 4 2024')}>Kuartal 3 &amp; 4 2024 ▾</button>
                  <button className="pb" onClick={() => showToast('Laporan PDF diunduh')}>⬇ Download PDF</button>
                  <button className="pb" onClick={() => showToast('Laporan Excel diekspor')}>Export Excel</button>
                  <button className="pb p" onClick={() => showToast('Mencetak Laporan Resmi')}>⎙ Cetak Laporan Resmi</button>
                </div>
              </div>

              <div className="g4">
                <div className="pc st"><div className="t">Total Naskah Masuk 2024<u>▤</u></div><b>48</b><span><span className="up">↗ +24% YoY</span> · Target DIPA: 40 naskah</span></div>
                <div className="pc st"><div className="t">Tingkat Kelulusan Redaksi<u>✓</u></div><b>75,8%</b><span>36 Disetujui/Terbit · 12 Naskah Ditolak</span></div>
                <div className="pc st"><div className="t">Total Eksemplar Dicetak<u>⎙</u></div><b>8.450</b><span>Oplah rata-rata 235 eks · Depot Nasional 100%</span></div>
                <div className="pc st"><div className="t">Realisasi Anggaran DIPA<u>▥</u></div><b>Rp 184.200.000</b><div className="pr" style={{ margin: '4px 0' }}><i style={{ width: '84%' }} /></div><span>Pagu Rp 220.000.000 · 83,7%</span></div>
              </div>

              <div className="cols3">
                <div className="pc">
                  <h3>Siklus Waktu Produksi Naskah</h3>
                  <p>Rerata durasi penanganan per fase editorial</p>
                  {[
                    ["Verifikasi & Cek Plagiasi", 1.8],
                    ["Peer Review (Mitra Bestari)", 12],
                    ["Revisi Oleh Dosen Penulis", 14.8],
                    ["Pengurusan ISBN Perpusnas", 3],
                    ["Layouter & Percetakan Fisik", 6]
                  ].map((b, i) => (
                    <div className="bar2" key={i}>
                      <span>{b[0]}<b>{b[1].toFixed(1).replace('.', ',')} Hari</b></span>
                      <div className={`pr ${b[1] > 10 ? 'y' : ''}`}>
                        <i style={{ width: `${(b[1] / 15) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                  <div className="note2" style={{ marginTop: '12px' }}>
                    <small>Total SLA Editorial Rata-rata</small>
                    <b>36,8 Hari Kalender</b>
                  </div>
                </div>

                <div className="pc">
                  <h3>Produktivitas Dosen Per Jurusan</h3>
                  <p>Jumlah judul buku ber-ISBN terbit pada tahun ini</p>
                  {[
                    ["Teknik Elektro", 12],
                    ["Akuntansi", 10],
                    ["Pariwisata", 8],
                    ["Teknik Mesin", 7],
                    ["Teknik Sipil", 5],
                    ["Administrasi Niaga", 4]
                  ].map((b, i) => (
                    <div className="hb" key={i}>
                      <span>{b[0]}</span>
                      <div><i style={{ width: `${(b[1] / 12) * 100}%` }}>{b[1]} Judul</i></div>
                    </div>
                  ))}
                  <div className="sub" style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Afiliasi 6 Jurusan</span>
                    <b style={{ color: 'var(--tx)' }}>100% Mengajukan Naskah</b>
                  </div>
                </div>

                <div className="pc">
                  <h3>Jenis Terbitan</h3>
                  <p>Klasifikasi ragam karya ilmiah</p>
                  {[
                    ["Buku Ajar", 45, "#1e3a8a"],
                    ["Buku Monograf", 25, "#3b82f6"],
                    ["Buku Referensi", 20, "#93c5fd"],
                    ["Modul Praktikum", 10, "#cbd5e1"]
                  ].map((b, i) => (
                    <div className="bar2" key={i}>
                      <span><i className="dot" style={{ background: b[2] }} />{b[0]}<b>{b[1]}%</b></span>
                      <div className="pr"><i style={{ width: `${b[1] * 2}%` }} /></div>
                    </div>
                  ))}
                  <div className="note2" style={{ marginTop: '12px' }}>
                    <small>Prioritas Kurikulum MBKM Vokasi 2024</small>
                  </div>
                </div>
              </div>

              <div className="pc" style={{ marginTop: '20px' }}>
                <div className="hd">
                  <div>
                    <h3>Rekapitulasi Buku Diterbitkan &amp; Distribusi Depot</h3>
                    <p>Daftar buku teregistrasi resmi ISBN dengan pelaporan penyerahan karya cetak.</p>
                  </div>
                  <div className="fl">
                    <select aria-label="Jurusan" value={repJurusan} onChange={(e) => setRepJurusan(e.target.value)}>
                      <option>Semua Jurusan</option>
                      <option>Teknik Elektro</option>
                      <option>Akuntansi</option>
                      <option>Pariwisata</option>
                      <option>Teknik Mesin</option>
                      <option>Teknik Sipil</option>
                    </select>
                    <select aria-label="Kategori" value={repKategori} onChange={(e) => setRepKategori(e.target.value)}>
                      <option>Semua Kategori</option>
                      <option>Buku Ajar</option>
                      <option>Buku Monograf</option>
                      <option>Buku Referensi</option>
                    </select>
                    <select aria-label="Status distribusi" value={repDistribusi} onChange={(e) => setRepDistribusi(e.target.value)}>
                      <option>Status Distribusi: Semua</option>
                      <option>Lengkap Disalurkan</option>
                      <option>Distribusi Toko Buku</option>
                      <option>Menunggu Depot Bali</option>
                    </select>
                  </div>
                </div>

                <div className="tw">
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>No</th>
                        <th>Register &amp; ISBN</th>
                        <th>Judul Buku &amp; Tim Penulis</th>
                        <th>Jurusan / Unit</th>
                        <th>Kategori</th>
                        <th>Tgl Terbit</th>
                        <th>Oplah</th>
                        <th>Status Distribusi</th>
                      </tr>
                    </thead>
                    <tbody id="lt">
                      {filteredReportRows.map((r, i) => (
                        <tr key={r[0]}>
                          <td>{String(i + 1).padStart(2, '0')}</td>
                          <td><span className="id">{r[0]}<br />{r[1]}</span></td>
                          <td><strong>{r[2]}</strong><span className="sub">{r[3]}</span></td>
                          <td>{r[4]}</td>
                          <td><span className="b b">{r[5]}</span></td>
                          <td>{r[6]}</td>
                          <td><b>{r[7]} eks</b></td>
                          <td><span className={`b ${r[9]}`}>{r[8]}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pg">
                  <span>Menampilkan 1 - {filteredReportRows.length} dari 36 buku terbit ber-ISBN</span>
                  <div>
                    <button onClick={() => setRepPage((p) => Math.max(1, p - 1))}>‹</button>
                    {[1, 2, 3].map((p) => (
                      <button key={p} className={repPage === p ? 'on' : ''} onClick={() => setRepPage(p)}>{p}</button>
                    ))}
                    <button onClick={() => setRepPage((p) => Math.min(3, p + 1))}>›</button>
                  </div>
                </div>
              </div>

              <div className="pc ban2">
                <span className="sh">⚖</span>
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <b>Kepatuhan Regulasi &amp; Depot Karya Cetak Nasional</b>
                  <p>PNB Press tunduk pada amanat UU No. 3 Tahun 2017 tentang Sistem Perbukuan dan UU No. 13 Tahun 2018 tentang Serah Simpan Karya Cetak dan Karya Rekam (KCKR). Seluruh judul wajib diserahkan ke Perpusnas dan Perpustakaan Provinsi.</p>
                </div>
                <div className="sub">
                  Audit sistem terakhir: <b>24/10/2024 16:45 WITA</b>
                  <br />
                  <button className="pb s" onClick={() => showToast('Berita acara dibuka')} style={{ marginTop: '8px' }}>
                    Lihat Berita Acara
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Footer */}
          <div className="foot">
            <b>PNB Press · Politeknik Negeri Bali</b>
            <span>© 2026 Sistem Penerbitan Digital</span>
          </div>
        </div>
      </main>
    </div>
  );
}
