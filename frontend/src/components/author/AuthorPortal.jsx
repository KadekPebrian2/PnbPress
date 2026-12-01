import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import '../../styles/author-landing.css';
import PnbEmblem from '../PnbEmblem';
import ProfileMenu from '../ProfileMenu';
import FloatingChatbot from '../FloatingChatbot';
import {
  JURUSAN_LIST,
  KATEGORI_PENULIS,
  KATEGORI_BUKU,
  STATUS_NASKAH,
  STATUS_STEPS
} from '../../data/masterData';

function AnimatedStatValue({ value }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const str = String(value);
    const match = str.match(/^(Rp )?([\d.]+)$/);
    if (!match || window.matchMedia('(prefers-reduced-motion:reduce)').matches) {
      setDisplay(str);
      return;
    }
    const prefix = match[1] || '';
    const target = Number(match[2].replace(/\./g, ''));
    const t0 = performance.now();
    let rafId;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 800);
      const val = Math.round(target * (1 - Math.pow(1 - k, 3)));
      setDisplay(prefix + (prefix ? val.toLocaleString('id-ID') : val));
      if (k < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <b>{display}</b>;
}

export default function AuthorPortal() {
  const { currentUser, logout, showToast, setViewPublicLanding } = useAuth();
  const {
    manuscripts,
    submitManuscript,
    uploadSignedMou,
    submitRevisionNotes,
    accDraft,
    uploadPaymentReceipt
  } = useManuscripts();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');

  // Form Pengajuan Naskah State (FR-03)
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kategoriBuku, setKategoriBuku] = useState('Buku Ajar');
  const [namaPenulisUtama, setNamaPenulisUtama] = useState(currentUser?.name || 'Dr. Ir. I Made Kertayasa, M.T.');
  const [nipPenulis, setNipPenulis] = useState('NIDN 0014087801');
  const [noWaPenulis, setNoWaPenulis] = useState('081238991200');
  const [kategoriPenulis, setKategoriPenulis] = useState('dosen');
  const [jurusanPenulis, setJurusanPenulis] = useState(3); // Teknik Mesin
  const [tipePenulis, setTipePenulis] = useState('tunggal'); // 'tunggal' | 'tim'
  const [anggotaTim, setAnggotaTim] = useState([]);
  const [naskahFile, setNaskahFile] = useState(null);
  const [estimasiHalaman, setEstimasiHalaman] = useState(150);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiProcessingModal, setAiProcessingModal] = useState(null);

  // Modal / Aksi State
  const [activeDetailNaskah, setActiveDetailNaskah] = useState(null);
  const [revisiModalOpen, setRevisiModalOpen] = useState(false);
  const [catatanRevisiText, setCatatanRevisiText] = useState('');
  const [mouUploadModalOpen, setMouUploadModalOpen] = useState(false);
  const [selectedMouFile, setSelectedMouFile] = useState(null);
  const [mouFilter, setMouFilter] = useState('all'); // 'all' | 'download' | 'upload' | 'done'
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedPaymentFile, setSelectedPaymentFile] = useState(null);
  const [previewDraftModal, setPreviewDraftModal] = useState(null);

  const mainRef = useRef(null);

  const navItems = [
    ['dashboard', 'Dashboard'],
    ['naskah', 'Naskah Saya'],
    ['pengajuan', 'Pengajuan Baru'],
    ['mou', 'Dokumen MoU'],
    ['draft', 'Tinjauan Draft'],
    ['pembayaran', 'Administrasi & Bayar'],
    ['katalog', 'Buku Terbit'],
    ['bantuan', 'Panduan & FAQ']
  ];

  const go = (tabId) => {
    setActiveTab(tabId);
    setDrawerOpen(false);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  // Co-Author Handlers
  const addAnggotaTim = () => {
    setAnggotaTim((prev) => [
      ...prev,
      {
        nama_anggota: '',
        id_jurusan: 1,
        kategori_anggota: 'dosen',
        nomor_identitas: ''
      }
    ]);
  };

  const removeAnggotaTim = (idx) => {
    setAnggotaTim((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateAnggotaTim = (idx, field, value) => {
    setAnggotaTim((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  };

  // Submit Handler dengan Simulasi AI Cek Naskah
  const handleSubmitNaskah = (e) => {
    e.preventDefault();
    if (!judul.trim() || !deskripsi.trim()) {
      showToast('Mohon lengkapi judul dan deskripsi naskah.');
      return;
    }

    setIsSubmitting(true);
    setAiProcessingModal({ step: 1, text: 'Ekstraksi dokumen & analisis struktur (Regex/NLP)...' });

    setTimeout(() => {
      setAiProcessingModal({ step: 2, text: 'Pengecekan kemiripan teks internal (Sastrawi + TF-IDF)...' });
    }, 900);

    setTimeout(() => {
      setAiProcessingModal({ step: 3, text: 'Inferensi Logika Fuzzy Sugeno Orde Nol (Rule Base & Defuzzifikasi)...' });
    }, 1700);

    setTimeout(() => {
      const result = submitManuscript({
        judul,
        deskripsi,
        kategori_buku: kategoriBuku,
        nama_penulis: namaPenulisUtama,
        id_jurusan: jurusanPenulis,
        kategori_penulis: kategoriPenulis,
        nomor_identitas_penulis: nipPenulis,
        no_wa_penulis: noWaPenulis,
        tipe_penulis: tipePenulis,
        anggota_penulis: tipePenulis === 'tim' ? anggotaTim : [],
        file_naskah: naskahFile ? naskahFile.name : 'Naskah_Lengkap_Vokasi.docx',
        halamanEstimasi: estimasiHalaman
      });

      setIsSubmitting(false);
      setAiProcessingModal(null);
      // Reset form
      setJudul('');
      setDeskripsi('');
      setAnggotaTim([]);
      setNaskahFile(null);
      setActiveDetailNaskah(result);
      setActiveTab('naskah');
      showToast('Naskah berhasil diajukan & analisis AI selesai!');
    }, 2500);
  };

  // Filter manuscripts for this author
  const authorManuscripts = manuscripts;
  const filteredManuscripts = authorManuscripts.filter((m) => {
    const matchStatus = statusFilter === 'Semua' || m.status === statusFilter;
    const matchQuery =
      !searchQuery ||
      m.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.kode_referensi.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchQuery;
  });

  // Department helper
  const getJurusanNama = (id) => JURUSAN_LIST.find((j) => j.id === Number(id))?.nama || 'Umum';

  // Status Badge Class Helper
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case STATUS_NASKAH.SELESAI_SIAP_TERBIT:
        return 'badge-success';
      case STATUS_NASKAH.PROSES_PENGAJUAN_ISBN:
        return 'badge-info';
      case STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS:
        return 'badge-warning';
      case STATUS_NASKAH.REVISI_DRAFT:
        return 'badge-danger';
      case STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI:
        return 'badge-purple';
      default:
        return 'badge-neutral';
    }
  };

  // Counts
  const totalCount = authorManuscripts.length;
  const publishedCount = authorManuscripts.filter((m) => m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT).length;
  const inProgressCount = totalCount - publishedCount;
  const needFeedbackCount = authorManuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS).length;

  return (
    <div className="author-shell">
      {/* SIDEBAR */}
      <aside className={`as ${drawerOpen ? 'open' : ''}`}>
        <div className="as-hd">
          <div className="br-wrap" onClick={() => setViewPublicLanding(true)} title="Ke Website Publik" style={{ cursor: 'pointer' }}>
            <PnbEmblem size={38} className="pnb-logo-sq" />
            <div>
              <b>PNB PRESS</b>
              <small>Author Portal</small>
            </div>
          </div>
          <button className="c-btn" onClick={() => setDrawerOpen(false)} aria-label="Tutup menu">✕</button>
        </div>

        <div className="as-user">
          <div className="u-av" style={{ background: '#1e3a8a', color: '#fff' }}>
            {currentUser?.avatar || 'MK'}
          </div>
          <div className="u-meta">
            <b>{currentUser?.name || 'Dr. Ir. I Made Kertayasa'}</b>
            <small>{currentUser?.dept || 'Teknik Mesin PNB'}</small>
            <span className="u-role-pill">Penulis Sivitas PNB</span>
          </div>
        </div>

        <nav className="as-nav">
          {navItems.map(([id, label]) => (
            <button
              key={id}
              className={`nav-item ${activeTab === id ? 'cur' : ''}`}
              onClick={() => go(id)}
            >
              <span className="n-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                {id === 'dashboard' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>}
                {id === 'naskah' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>}
                {id === 'pengajuan' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>}
                {id === 'mou' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15l2 2 4-4"/></svg>}
                {id === 'draft' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>}
                {id === 'pembayaran' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>}
                {id === 'katalog' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
                {id === 'bantuan' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>}
              </span>
              <span className="n-text">{label}</span>
              {id === 'draft' && needFeedbackCount > 0 && (
                <span className="n-badge">{needFeedbackCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="as-foot">
          <button className="as-out" onClick={() => setViewPublicLanding(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            <span>Website Publik</span>
          </button>
          <button className="as-out logout" onClick={logout} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <div className="main-wrap" ref={mainRef}>
        {/* TOPBAR */}
        <header className="topbar">
          <div className="tb-left">
            <button className="ham-btn" onClick={() => setDrawerOpen(true)} aria-label="Buka navigasi">☰</button>
            <div className="tb-title">
              <h2>{navItems.find((n) => n[0] === activeTab)?.[1] || 'Author Portal'}</h2>
              <small>Sistem Informasi Penerbitan Buku &amp; Katalog Digital</small>
            </div>
          </div>

          <div className="tb-right">
            <button className="pub-btn" onClick={() => setViewPublicLanding(true)}>
              <span>Katalog Publik</span> ↗
            </button>
            <div className="profile-btn-wrap" style={{ position: 'relative' }}>
              <button
                className="profile-btn"
                onClick={() => setProfileOpen((o) => !o)}
                aria-haspopup="true"
                aria-expanded={profileOpen}
              >
                <div className="av-sm">{currentUser?.avatar || 'MK'}</div>
                <span>{currentUser?.name?.split(' ')[0] || 'Penulis'}</span>
                <small>▼</small>
              </button>
              <ProfileMenu open={profileOpen} onClose={() => setProfileOpen(false)} />
            </div>
          </div>
        </header>

        {/* CONTENT PANELS */}
        <div className="content-pane">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="tab-pane">
              <div className="hero-banner">
                <div className="hb-text">
                  <h1>Selamat Datang, {currentUser?.name}!</h1>
                  <p>
                    Portal Pengajuan Naskah &amp; Penerbitan Buku Resmi Politeknik Negeri Bali.
                    Kini terhubung langsung dengan modul verifikasi AI (NLP &amp; Fuzzy Sugeno) serta Tim Produksi PNB Press.
                  </p>
                  <div className="hb-actions">
                    <button className="btn-pri" onClick={() => go('pengajuan')}>
                      + Ajukan Naskah Baru
                    </button>
                    <button className="btn-sec" onClick={() => go('naskah')}>
                      Pantau Progres Naskah ({inProgressCount})
                    </button>
                  </div>
                </div>
              </div>

              {/* STATS CARDS */}
              <div className="stats-row">
                <div className="stat-card">
                  <div className="sc-icon blue">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  </div>
                  <div className="sc-data">
                    <small>Total Naskah</small>
                    <AnimatedStatValue value={totalCount} />
                    <span>Seluruh riwayat pengajuan</span>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="sc-icon yellow">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  </div>
                  <div className="sc-data">
                    <small>Sedang Berjalan</small>
                    <AnimatedStatValue value={inProgressCount} />
                    <span>Dalam 8 siklus alur penerbitan</span>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="sc-icon green">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </div>
                  <div className="sc-data">
                    <small>Buku Terbit Resmi</small>
                    <AnimatedStatValue value={publishedCount} />
                    <span>Ber-ISBN Perpusnas RI</span>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="sc-icon purple">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </div>
                  <div className="sc-data">
                    <small>Draft Perlu Feedback</small>
                    <AnimatedStatValue value={needFeedbackCount} />
                    <span>Menunggu respon review</span>
                  </div>
                </div>
              </div>

              {/* RECENT MANUSCRIPTS TABLE */}
              <div className="panel-box">
                <div className="pb-header">
                  <div>
                    <h3>Naskah Terkini &amp; Status 8 Tahapan</h3>
                    <p>Pemantauan alur penerbitan dari pengajuan awal hingga penerbitan ISBN.</p>
                  </div>
                  <button className="link-btn" onClick={() => go('naskah')}>Lihat Semua →</button>
                </div>

                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Kode Ref</th>
                        <th>Judul Naskah</th>
                        <th>Kategori</th>
                        <th>Hasil AI</th>
                        <th>Status Alur</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {manuscripts.slice(0, 4).map((m) => (
                        <tr key={m.id}>
                          <td><b>{m.kode_referensi}</b></td>
                          <td style={{ maxWidth: '300px' }}>
                            <div className="tbl-title">{m.judul}</div>
                            <small className="tbl-sub">
                              {getJurusanNama(m.id_jurusan)} · {m.tipe_penulis === 'tim' ? `Tim (${m.anggota_penulis?.length + 1} Penulis)` : 'Penulis Tunggal'}
                            </small>
                          </td>
                          <td><span className="tbl-cat">{m.kategori_buku}</span></td>
                          <td>
                            <div className="ai-score-pill" title={m.ai_catatan}>
                              <span>Skor AI: {m.ai_skor_fuzzy || 90}/100</span>
                              <small>Struktur: {m.ai_skor_struktur}%</small>
                            </div>
                          </td>
                          <td>
                            <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>
                              {m.status}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn-tbl"
                              onClick={() => {
                                setActiveDetailNaskah(m);
                                go('naskah');
                              }}
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: NASKAH SAYA */}
          {activeTab === 'naskah' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Daftar Naskah &amp; Pelacakan Status</h2>
                  <p>Pantau kemajuan setiap tahapan naskah sesuai Siklus 8 Status PRD PNB Press.</p>
                </div>
                <button className="btn-pri" onClick={() => go('pengajuan')}>
                  + Ajukan Naskah Baru
                </button>
              </div>

              {/* FILTER CHIPS */}
              <div className="filter-chips-bar">
                <span className="fc-label">Filter Status:</span>
                <button
                  className={`chip-btn ${statusFilter === 'Semua' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('Semua')}
                >
                  Semua ({manuscripts.length})
                </button>
                {STATUS_STEPS.map((s) => (
                  <button
                    key={s.key}
                    className={`chip-btn ${statusFilter === s.key ? 'active' : ''}`}
                    onClick={() => setStatusFilter(s.key)}
                  >
                    {s.num}. {s.short}
                  </button>
                ))}
              </div>

              {/* SEARCH BAR */}
              <div className="search-bar-row">
                <input
                  type="text"
                  placeholder="Cari berdasarkan judul naskah atau kode referensi..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="search-input"
                />
              </div>

              {/* MANUSCRIPT CARDS LIST */}
              <div className="manuscripts-grid">
                {filteredManuscripts.map((m) => (
                  <div className="manu-card" key={m.id}>
                    <div className="mc-head">
                      <div className="mc-ref">
                        <span className="ref-tag">{m.kode_referensi}</span>
                        <span className="dept-tag">{getJurusanNama(m.id_jurusan)}</span>
                      </div>
                      <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>
                        {m.status}
                      </span>
                    </div>

                    <h3 className="mc-title">{m.judul}</h3>
                    <p className="mc-desc">{m.deskripsi}</p>

                    {/* Co-Authors Info */}
                    {m.tipe_penulis === 'tim' && m.anggota_penulis?.length > 0 && (
                      <div className="mc-team">
                        <small><b>Penulis Bersama:</b> {m.nama_penulis_utama}, {m.anggota_penulis.map((a) => a.nama_anggota).join(', ')}</small>
                      </div>
                    )}

                    {/* AI Scoring Box (FR-04) */}
                    <div className="mc-ai-box">
                      <div className="ai-metric">
                        <small>Jumlah Halaman</small>
                        <b>{m.ai_jumlah_halaman || 148} Hal</b>
                      </div>
                      <div className="ai-metric">
                        <small>Kelengkapan Struktur</small>
                        <b>{m.ai_skor_struktur || 100}%</b>
                      </div>
                      <div className="ai-metric">
                        <small>Kemiripan / Similarity</small>
                        <b>{m.ai_skor_kemiripan || 12.5}%</b>
                      </div>
                      <div className="ai-metric highlight">
                        <small>Skor Fuzzy Sugeno</small>
                        <b>{m.ai_skor_fuzzy || 90}/100</b>
                      </div>
                    </div>

                    {/* Progress Tracker (8 Status PRD) */}
                    <div className="mc-stepper">
                      {STATUS_STEPS.map((step, idx) => {
                        const currentIdx = STATUS_STEPS.findIndex((s) => s.key === m.status);
                        const isDone = idx < currentIdx || m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT;
                        const isCurrent = idx === currentIdx && m.status !== STATUS_NASKAH.SELESAI_SIAP_TERBIT;
                        return (
                          <div
                            key={step.key}
                            className={`step-dot ${isDone ? 'done' : ''} ${isCurrent ? 'active' : ''}`}
                            title={`${step.num}. ${step.label}`}
                          >
                            <span>{step.num}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Contextual Action Buttons based on status */}
                    <div className="mc-footer">
                      {/* Step 2: Menunggu MoU Penulis */}
                      {m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS && (
                        <div className="action-row">
                          <button
                            className="btn-action-pri"
                            onClick={() => {
                              showToast(`Mengunduh file ${m.file_mou_admin || 'MOU_Template.pdf'}...`);
                            }}
                          >
                            ⬇ Unduh Template MoU
                          </button>
                          <button
                            className="btn-action-suc"
                            onClick={() => {
                              setActiveDetailNaskah(m);
                              setMouUploadModalOpen(true);
                            }}
                          >
                            ⬆ Unggah MoU Bertanda Tangan
                          </button>
                        </div>
                      )}

                      {/* Step 4: Menunggu Feedback Penulis */}
                      {m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS && (
                        <div className="action-row">
                          <button
                            className="btn-action-pri"
                            onClick={() => {
                              showToast(`Membuka pratinjau ${m.file_draft_layout} & cover...`);
                            }}
                          >
                            Pratinjau Draft
                          </button>
                          <button
                            className="btn-action-warn"
                            onClick={() => {
                              setActiveDetailNaskah(m);
                              setRevisiModalOpen(true);
                            }}
                          >
                            Ajukan Revisi
                          </button>
                          <button
                            className="btn-action-suc"
                            onClick={() => accDraft(m.id)}
                          >
                            ACC (Setujui Draft)
                          </button>
                        </div>
                      )}

                      {/* Step 6: Menunggu Pembayaran Administrasi */}
                      {m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI && (
                        <div className="action-row">
                          <button
                            className="btn-action-suc"
                            onClick={() => {
                              setActiveDetailNaskah(m);
                              setPaymentModalOpen(true);
                            }}
                          >
                            {m.file_bukti_bayar ? 'Perbarui Bukti Pembayaran' : 'Unggah Bukti Bayar'}
                          </button>
                        </div>
                      )}

                      {/* Step 8: Selesai */}
                      {m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT && (
                        <div className="action-row">
                          <span className="isbn-badge">ISBN: {m.isbn}</span>
                          <button
                            className="btn-action-pri"
                            onClick={() => setViewPublicLanding(true)}
                          >
                            Lihat di Katalog Publik ↗
                          </button>
                        </div>
                      )}

                      <button
                        className="btn-detail-link"
                        onClick={() => setActiveDetailNaskah(m)}
                      >
                        Detail &amp; Audit Log
                      </button>
                    </div>
                  </div>
                ))}

                {filteredManuscripts.length === 0 && (
                  <div className="empty-box">
                    <p>Tidak ada naskah yang cocok dengan filter yang dipilih.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: FORM PENGAJUAN BARU (FR-03) */}
          {activeTab === 'pengajuan' && (
            <div className="tab-pane">
              <div className="form-page-container">
                <div className="form-header">
                  <h2>Formulir Pengajuan Naskah Buku Baru</h2>
                  <p>
                    Lengkapi metadata buku, data penulis utama &amp; anggota tim co-author, serta unggah berkas naskah.
                    Sistem akan memproses naskah dengan modul AI (NLP &amp; Logika Fuzzy Sugeno Orde Nol) untuk pengecekan awal kelayakan.
                  </p>
                </div>

                <form className="prd-form" onSubmit={handleSubmitNaskah}>
                  {/* SEKSI 1: METADATA BUKU */}
                  <div className="form-section">
                    <h3 className="fs-title">1. Informasi &amp; Metadata Buku</h3>
                    <div className="form-group">
                      <label>Judul Naskah Buku *</label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Penerapan Smart Grid &amp; IoT pada Sistem Tenaga Vokasi"
                        value={judul}
                        onChange={(e) => setJudul(e.target.value)}
                      />
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Kategori / Jenis Buku *</label>
                        <select value={kategoriBuku} onChange={(e) => setKategoriBuku(e.target.value)}>
                          {KATEGORI_BUKU.map((k) => (
                            <option key={k} value={k}>{k}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Estimasi Jumlah Halaman *</label>
                        <input
                          type="number"
                          min="40"
                          max="800"
                          value={estimasiHalaman}
                          onChange={(e) => setEstimasiHalaman(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Abstrak / Deskripsi Singkat Naskah *</label>
                      <textarea
                        rows={4}
                        required
                        placeholder="Uraikan intisari pembahasan, tujuan penulisan buku, dan target pembaca..."
                        value={deskripsi}
                        onChange={(e) => setDeskripsi(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* SEKSI 2: DATA PENULIS UTAMA */}
                  <div className="form-section">
                    <h3 className="fs-title">2. Biodata Penulis Utama</h3>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Nama Lengkap &amp; Gelar *</label>
                        <input
                          type="text"
                          required
                          value={namaPenulisUtama}
                          onChange={(e) => setNamaPenulisUtama(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Nomor Identitas (NIP / NIM / NIK) *</label>
                        <input
                          type="text"
                          required
                          value={nipPenulis}
                          onChange={(e) => setNipPenulis(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-row-3">
                      <div className="form-group">
                        <label>Status / Kategori Penulis *</label>
                        <select value={kategoriPenulis} onChange={(e) => setKategoriPenulis(e.target.value)}>
                          {KATEGORI_PENULIS.map((kp) => (
                            <option key={kp.id} value={kp.id}>{kp.label}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label>Pilihan Jurusan di PNB *</label>
                        <select
                          value={jurusanPenulis}
                          onChange={(e) => setJurusanPenulis(Number(e.target.value))}
                        >
                          {JURUSAN_LIST.map((j) => (
                            <option key={j.id} value={j.id}>
                              {j.nama} ({j.kode})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label>Nomor WhatsApp Aktif *</label>
                        <input
                          type="text"
                          required
                          placeholder="08123456789"
                          value={noWaPenulis}
                          onChange={(e) => setNoWaPenulis(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* SEKSI 3: TIPE PENULIS & ANGGOTA TIM DINAMIS (FR-03) */}
                  <div className="form-section">
                    <h3 className="fs-title">3. Status Kepenulisan &amp; Anggota Tim (Co-Authors)</h3>
                    <div className="radio-group-row">
                      <label className="radio-label">
                        <input
                          type="radio"
                          name="tipe_penulis"
                          value="tunggal"
                          checked={tipePenulis === 'tunggal'}
                          onChange={() => setTipePenulis('tunggal')}
                        />
                        <span>Penulis Tunggal</span>
                      </label>
                      <label className="radio-label">
                        <input
                          type="radio"
                          name="tipe_penulis"
                          value="tim"
                          checked={tipePenulis === 'tim'}
                          onChange={() => {
                            setTipePenulis('tim');
                            if (anggotaTim.length === 0) addAnggotaTim();
                          }}
                        />
                        <span>Penulis Tim / Bersama (Co-Author)</span>
                      </label>
                    </div>

                    {tipePenulis === 'tim' && (
                      <div className="team-form-box">
                        <div className="tfb-hd">
                          <div>
                            <h4>Daftar Anggota Tim Penulis</h4>
                            <p>Tambahkan anggota tim tanpa mewajibkan anggota memiliki akun PNB Press.</p>
                          </div>
                          <button type="button" className="btn-add-team" onClick={addAnggotaTim}>
                            + Tambah Anggota
                          </button>
                        </div>

                        {anggotaTim.map((ang, idx) => (
                          <div className="team-row-card" key={idx}>
                            <div className="trc-head">
                              <b>Penulis #{idx + 2}</b>
                              <button
                                type="button"
                                className="trc-del"
                                onClick={() => removeAnggotaTim(idx)}
                              >
                                Hapus
                              </button>
                            </div>
                            <div className="trc-fields">
                              <div className="form-group">
                                <label>Nama Lengkap Anggota *</label>
                                <input
                                  type="text"
                                  required
                                  placeholder="Nama &amp; gelar anggota"
                                  value={ang.nama_anggota}
                                  onChange={(e) => updateAnggotaTim(idx, 'nama_anggota', e.target.value)}
                                />
                              </div>
                              <div className="form-group">
                                <label>Jurusan *</label>
                                <select
                                  value={ang.id_jurusan}
                                  onChange={(e) => updateAnggotaTim(idx, 'id_jurusan', Number(e.target.value))}
                                >
                                  {JURUSAN_LIST.map((j) => (
                                    <option key={j.id} value={j.id}>{j.nama}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="form-group">
                                <label>Kategori *</label>
                                <select
                                  value={ang.kategori_anggota}
                                  onChange={(e) => updateAnggotaTim(idx, 'kategori_anggota', e.target.value)}
                                >
                                  {KATEGORI_PENULIS.map((kp) => (
                                    <option key={kp.id} value={kp.id}>{kp.label}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="form-group">
                                <label>NIP / NIM / NIK</label>
                                <input
                                  type="text"
                                  placeholder="Nomor identitas"
                                  value={ang.nomor_identitas}
                                  onChange={(e) => updateAnggotaTim(idx, 'nomor_identitas', e.target.value)}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* SEKSI 4: UNGGAH FILE NASKAH */}
                  <div className="form-section">
                    <h3 className="fs-title">4. Berkas Naskah Mentah</h3>
                    <label className="file-upload-box">
                      <input
                        type="file"
                        accept=".docx,.pdf,.doc"
                        onChange={(e) => setNaskahFile(e.target.files[0] || null)}
                      />
                      <div className="fub-icon">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
                      </div>
                      <b>Pilih Berkas Naskah Lengkap</b>
                      <span>Format .docx atau .pdf (Maks. 50 MB)</span>
                      {naskahFile && <div className="fub-file">Terpilih: {naskahFile.name}</div>}
                    </label>

                    <div className="form-agreement">
                      <label className="checkbox-label">
                        <input type="checkbox" required />
                        <span>Naskah adalah karya orisinal, bebas plagiasi, dan belum pernah diterbitkan di penerbit manapun.</span>
                      </label>
                      <label className="checkbox-label">
                        <input type="checkbox" required />
                        <span>Saya menyetujui proses skrining otomatis AI, penandatanganan MoU resmi, dan alur peninjauan PNB Press.</span>
                      </label>
                    </div>
                  </div>

                  {/* SUBMIT BUTTON */}
                  <div className="form-actions">
                    <button type="button" className="btn-sec" onClick={() => go('naskah')}>
                      Batal
                    </button>
                    <button type="submit" className="btn-pri submit-btn" disabled={isSubmitting}>
                      {isSubmitting ? 'Memproses Naskah...' : 'Ajukan Naskah & Jalankan Evaluasi AI'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: DOKUMEN MOU */}
          {activeTab === 'mou' && (() => {
            const countDownloadReady = manuscripts.filter((m) => m.file_mou_admin).length;
            const countNeedUpload = manuscripts.filter(
              (m) => !m.file_mou_ttd && (m.file_mou_admin || m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS)
            ).length;
            const countCompleted = manuscripts.filter((m) => m.file_mou_ttd).length;

            const mouFilteredList = manuscripts.filter((m) => {
              if (mouFilter === 'download') return Boolean(m.file_mou_admin);
              if (mouFilter === 'upload') return !m.file_mou_ttd && (Boolean(m.file_mou_admin) || m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS);
              if (mouFilter === 'done') return Boolean(m.file_mou_ttd);
              return true;
            });

            return (
              <div className="tab-pane">
                <div className="panel-hd-action">
                  <div>
                    <h2>Dokumen Perjanjian Kerjasama (MoU)</h2>
                    <p>Kelola dokumen MoU dalam 3 bagian terstruktur: informasi naskah, unduh draf resmi dari Admin PNB Press, dan unggah kembali dokumen bertanda tangan (basah / TTE).</p>
                  </div>
                </div>

                {/* 3 BAGIAN CARD RINGKASAN & NAVIGASI FILTER */}
                <div className="mou-summary-grid">
                  <div
                    className={`mou-step-card ${mouFilter === 'download' ? 'active' : ''}`}
                    onClick={() => setMouFilter(mouFilter === 'download' ? 'all' : 'download')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setMouFilter(mouFilter === 'download' ? 'all' : 'download')}
                  >
                    <div className="msc-icon blue">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                    </div>
                    <div className="msc-body">
                      <span className="msc-tag">Bagian 1 · Download MoU</span>
                      <b>{countDownloadReady} Draf Tersedia</b>
                      <small>Unduh draf MoU resmi dari Admin PNB Press</small>
                    </div>
                  </div>

                  <div
                    className={`mou-step-card ${mouFilter === 'upload' ? 'active' : ''}`}
                    onClick={() => setMouFilter(mouFilter === 'upload' ? 'all' : 'upload')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setMouFilter(mouFilter === 'upload' ? 'all' : 'upload')}
                  >
                    <div className="msc-icon amber">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                    </div>
                    <div className="msc-body">
                      <span className="msc-tag">Bagian 2 · Upload MoU</span>
                      <b>{countNeedUpload} Perlu Diunggah</b>
                      <small>Unggah file PDF MoU yang sudah ditandatangani</small>
                    </div>
                  </div>

                  <div
                    className={`mou-step-card ${mouFilter === 'done' ? 'active' : ''}`}
                    onClick={() => setMouFilter(mouFilter === 'done' ? 'all' : 'done')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setMouFilter(mouFilter === 'done' ? 'all' : 'done')}
                  >
                    <div className="msc-icon green">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                      </svg>
                    </div>
                    <div className="msc-body">
                      <span className="msc-tag">Bagian 3 · Status Selesai</span>
                      <b>{countCompleted} MoU Lengkap</b>
                      <small>MoU bertanda tangan telah diterima sistem</small>
                    </div>
                  </div>
                </div>

                {/* FILTER CHIPS */}
                <div className="filter-chips-bar" style={{ marginBottom: '18px' }}>
                  <span className="fc-label">Tampilkan:</span>
                  {[
                    { id: 'all', label: `Semua (${manuscripts.length})` },
                    { id: 'download', label: `Siap Download (${countDownloadReady})` },
                    { id: 'upload', label: `Perlu Upload (${countNeedUpload})` },
                    { id: 'done', label: `Selesai (${countCompleted})` }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`chip-btn ${mouFilter === tab.id ? 'active' : ''}`}
                      onClick={() => setMouFilter(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* DAFTAR CARD MOU (DIBAGI 3 BAGIAN PER CARD) */}
                <div className="mou-cards-list">
                  {mouFilteredList.length > 0 ? (
                    mouFilteredList.map((m) => (
                      <div className="mou-card" key={m.id}>
                        {/* BAGIAN 1: INFORMASI NASKAH */}
                        <div className="mou-part-info">
                          <div className="mpi-tags">
                            <span className="ref-tag">{m.kode_referensi}</span>
                            <span className="dept-tag">{getJurusanNama(m.id_jurusan)}</span>
                            <span className="tbl-cat">{m.kategori_buku}</span>
                          </div>
                          <h4>{m.judul}</h4>
                          <div className="mpi-meta">
                            <span>Penulis: <b>{m.nama_penulis_utama}</b></span>
                          </div>
                          <div className="mpi-status">
                            <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>{m.status}</span>
                          </div>
                        </div>

                        {/* BAGIAN 2: DOWNLOAD MOU */}
                        <div className="mou-part-box">
                          <div className="mpb-header">
                            <span className="mpb-step">1</span>
                            <span className="mpb-title">Download MoU</span>
                          </div>
                          <div className="mpb-content">
                            {m.file_mou_admin ? (
                              <>
                                <div className="mpb-file">
                                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1e3a8a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                    <polyline points="14 2 14 8 20 8" />
                                  </svg>
                                  <span title={m.file_mou_admin}>{m.file_mou_admin}</span>
                                </div>
                                <button
                                  type="button"
                                  className="btn-mou-dl"
                                  onClick={() => showToast(`Mengunduh draf ${m.file_mou_admin}...`)}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="7 10 12 15 17 10" />
                                    <line x1="12" y1="15" x2="12" y2="3" />
                                  </svg>
                                  Unduh MoU Admin
                                </button>
                              </>
                            ) : (
                              <div className="mpb-waiting">
                                <b>Belum Tersedia</b>
                                <small>Menunggu Admin PNB Press mengunggah draf MoU resmi.</small>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* BAGIAN 3: UPLOAD MOU */}
                        <div className="mou-part-box">
                          <div className="mpb-header">
                            <span className="mpb-step">2</span>
                            <span className="mpb-title">Upload MoU TTD</span>
                          </div>
                          <div className="mpb-content">
                            {m.file_mou_ttd ? (
                              <div className="mpb-done">
                                <span className="mpb-done-badge">
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                  Sudah Diunggah
                                </span>
                                <div className="mpb-file done" title={m.file_mou_ttd}>
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                    <polyline points="14 2 14 8 20 8" />
                                  </svg>
                                  <span>{m.file_mou_ttd}</span>
                                </div>
                              </div>
                            ) : m.file_mou_admin || m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS ? (
                              <>
                                <small className="mpb-hint">Tandatangani draf (basah / TTE) lalu unggah PDF.</small>
                                <button
                                  type="button"
                                  className="btn-mou-ul"
                                  onClick={() => {
                                    setActiveDetailNaskah(m);
                                    setSelectedMouFile(null);
                                    setMouUploadModalOpen(true);
                                  }}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="17 8 12 3 7 8" />
                                    <line x1="12" y1="3" x2="12" y2="15" />
                                  </svg>
                                  Unggah MoU TTD
                                </button>
                              </>
                            ) : (
                              <div className="mpb-waiting">
                                <b>Belum Tahap Upload</b>
                                <small>Dapat diunggah setelah draf MoU dari Admin tersedia.</small>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="mou-empty-card">
                      <p>Tidak ada naskah pada kategori MoU ini.</p>
                      <button type="button" className="btn-tbl" onClick={() => setMouFilter('all')}>
                        Tampilkan Semua Naskah
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB 5: TINJAUAN DRAFT */}
          {activeTab === 'draft' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Tinjauan Draft Layout &amp; Cover Buku</h2>
                  <p>Periksa pratinjau draft yang telah disiapkan oleh tim produksi PNB Press. Anda dapat mengajukan catatan revisi atau menyetujui (ACC).</p>
                </div>
              </div>

              <div className="drafts-container">
                {manuscripts.filter((m) => m.file_draft_layout || m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS || m.status === STATUS_NASKAH.REVISI_DRAFT).map((m) => (
                  <div className="draft-review-card" key={m.id}>
                    <div className="drc-head">
                      <div>
                        <span className="ref-tag">{m.kode_referensi}</span>
                        <h3>{m.judul}</h3>
                      </div>
                      <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>{m.status}</span>
                    </div>

                    <div className="drc-preview-row">
                      <div className="preview-box">
                        <div className="pv-header">Draft Layout Interior</div>
                        <div className="pv-body">
                          <p><b>Berkas:</b> {m.file_draft_layout || 'Draft_Layout_v1.pdf'}</p>
                          <small>Ukuran B5, Font Times New Roman 11pt, Margin Mirror</small>
                          <button
                            type="button"
                            className="btn-tbl"
                            onClick={() =>
                              setPreviewDraftModal({
                                type: 'layout',
                                fileName: m.file_draft_layout || 'Draft_Layout_v1.pdf',
                                manuscript: m
                              })
                            }
                          >
                            Pratinjau PDF
                          </button>
                        </div>
                      </div>

                      <div className="preview-box">
                        <div className="pv-header">Draft Desain Sampul (Cover)</div>
                        <div className="pv-body">
                          <p><b>Berkas:</b> {m.file_draft_cover || 'Draft_Cover_Mockup.jpg'}</p>
                          <small>Softcover Doff, Finishing Spot UV, Barcode Placeholder</small>
                          <button
                            type="button"
                            className="btn-tbl"
                            onClick={() =>
                              setPreviewDraftModal({
                                type: 'cover',
                                fileName: m.file_draft_cover || 'Draft_Cover_Mockup.jpg',
                                manuscript: m
                              })
                            }
                          >
                            Pratinjau Cover
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Revision History */}
                    {m.revisi_naskah?.length > 0 && (
                      <div className="revision-history-box">
                        <b>Riwayat Catatan Revisi:</b>
                        <ul>
                          {m.revisi_naskah.map((r, i) => (
                            <li key={i}>
                              <span>Revisi #{r.revisi_ke}:</span> {r.catatan_revisi}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS && (
                      <div className="drc-actions">
                        <button
                          className="btn-action-warn"
                          onClick={() => {
                            setActiveDetailNaskah(m);
                            setRevisiModalOpen(true);
                          }}
                        >
                          Ajukan Catatan Revisi
                        </button>
                        <button
                          className="btn-action-suc"
                          onClick={() => accDraft(m.id)}
                        >
                          ACC (Setujui Draft &amp; Lanjut Administrasi)
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: ADMINISTRASI & PEMBAYARAN */}
          {activeTab === 'pembayaran' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Validasi Biaya Administrasi Penerbitan</h2>
                  <p>Lakukan pembayaran biaya administrasi penerbitan buku setelah draft disetujui (ACC).</p>
                </div>
              </div>

              <div className="payment-guide-box">
                <h4>Informasi Rekening Resmi Penerbitan PNB Press:</h4>
                <div className="bank-info-grid">
                  <div><b>Bank Tujuan:</b> Bank BPD Bali / BNI Cabang Jimbaran</div>
                  <div><b>Nomor Rekening:</b> 012-02-04-12345-6 (RPL 037 PNB DIPA BLU)</div>
                  <div><b>Nama Penerima:</b> BPN 037 Politeknik Negeri Bali</div>
                  <div><b>Biaya Administrasi:</b> Rp 1.500.000 (Paket Penerbitan Vokasi Standar)</div>
                </div>
              </div>

              <div className="payment-manuscripts-list">
                {manuscripts.map((m) => (
                  <div className="pm-card" key={m.id}>
                    <div>
                      <span className="ref-tag">{m.kode_referensi}</span>
                      <h4>{m.judul}</h4>
                      <p>Status: <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>{m.status}</span></p>
                    </div>

                    <div>
                      {m.file_bukti_bayar ? (
                        <div className="p-success-badge">
                          <span>✓ Bukti Diunggah: {m.file_bukti_bayar}</span>
                          <small>Menunggu verifikasi Admin PNB</small>
                        </div>
                      ) : m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI ? (
                        <button
                          className="btn-action-suc"
                          onClick={() => {
                            setActiveDetailNaskah(m);
                            setPaymentModalOpen(true);
                          }}
                        >
                          ⬆ Unggah Bukti Transfer
                        </button>
                      ) : (
                        <span className="muted-text">Belum tahap pembayaran</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: BUKU TERBIT & KATALOG */}
          {activeTab === 'katalog' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Buku Terbit Resmi Ber-ISBN</h2>
                  <p>Daftar buku karya Anda yang telah selesai terbit dan tayang di Katalog Publik PNB Press.</p>
                </div>
                <button className="btn-sec" onClick={() => setViewPublicLanding(true)}>
                  Buka Katalog Publik ↗
                </button>
              </div>

              <div className="published-books-grid">
                {manuscripts.filter((m) => m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT || m.is_published).map((m) => (
                  <div className="pub-book-card" key={m.id}>
                    <img
                      src={m.file_cover_final || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400'}
                      alt={m.judul}
                      className="pbc-cover"
                    />
                    <div className="pbc-info">
                      <span className="pbc-cat">{m.kategori_buku}</span>
                      <h4 className="pbc-title">{m.judul}</h4>
                      <p className="pbc-author">Oleh: {m.nama_penulis_utama}</p>
                      <div className="pbc-meta">
                        <span>ISBN: <b>{m.isbn || 'Proses Perpusnas'}</b></span>
                        <span>Harga: <b>Rp {(m.harga || 85000).toLocaleString('id-ID')}</b></span>
                      </div>
                      <a
                        href={`https://wa.me/6281234567890?text=Halo%20PNB%20Press%2C%20saya%20tertarik%20membeli%20buku%20%22${encodeURIComponent(m.judul)}%22%20dengan%20Kode%20Referensi%20${m.kode_referensi}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-wa-buy"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/>
                        </svg>
                        Beli via WA
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 8: BANTUAN */}
          {activeTab === 'bantuan' && (
            <div className="tab-pane">
              <div className="faq-container">
                <h2>Panduan &amp; FAQ Penerbitan PNB Press</h2>
                <div className="faq-item">
                  <h4>1. Bagaimana alur 8 status penerbitan buku di PNB Press?</h4>
                  <p>
                    Alur dimulai dari: (1) Menunggu Pengecekan Awal oleh AI &amp; Admin, (2) Penandatanganan MoU Penulis, (3) Antrean Review &amp; Produksi Tim Penerbitan PNB Press, (4) Menunggu Feedback Draft Cover &amp; Layout, (5) Revisi Draft (jika ada catatan), (6) Menunggu Pembayaran Administrasi setelah di-ACC, (7) Proses Pengajuan ISBN Perpusnas &amp; Tayang Katalog, hingga (8) Selesai / Siap Terbit.
                  </p>
                </div>
                <div className="faq-item">
                  <h4>2. Apakah penulis pendamping (co-author) harus punya akun di web PNB Press?</h4>
                  <p>
                    Tidak. Sesuai PRD PNB Press, penulis utama dapat menambahkan anggota tim langsung melalui form dinamis kepenulisan tim dengan mengisi Nama, Jurusan, Kategori, dan NIP/NIM tanpa mewajibkan anggota mendaftar akun.
                  </p>
                </div>
                <div className="faq-item">
                  <h4>3. Bagaimana cara kerja modul skrining awal AI?</h4>
                  <p>
                    Modul AI memproses berkas secara otomatis menggunakan NLP lokal untuk mengekstrak jumlah halaman, memeriksa 6 komponen standar buku (Halaman Judul, Kata Pengantar, Daftar Isi, Bab Utama, Daftar Pustaka, Profil Penulis), mendeteksi kemiripan internal dengan TF-IDF, serta menghitung Skor Kelayakan Akhir menggunakan Logika Fuzzy Sugeno Orde Nol.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL SIMULASI AI SCREENING (FR-04) */}
      {aiProcessingModal && (
        <div className="modal-overlay">
          <div className="modal-card ai-modal">
            <div className="ai-spinner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#1e3a8a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1.5s linear infinite' }}><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>
            </div>
            <h3>Pengecekan Naskah Berbasis AI Sedang Berjalan</h3>
            <p className="ai-step-text">{aiProcessingModal.text}</p>
            <div className="ai-progress-bar">
              <div
                className="ai-progress-fill"
                style={{ width: `${(aiProcessingModal.step / 3) * 100}%` }}
              />
            </div>
            <small>Memproses NLP Lokal &amp; Inferensi Logika Fuzzy Sugeno Orde Nol...</small>
          </div>
        </div>
      )}

      {/* MODAL DETAIL NASKAH & AUDIT LOG */}
      {activeDetailNaskah && !revisiModalOpen && !mouUploadModalOpen && !paymentModalOpen && (
        <div className="modal-overlay" onClick={(e) => { if (e.target.classList.contains('modal-overlay')) setActiveDetailNaskah(null); }}>
          <div className="modal-card detail-modal">
            <div className="modal-hd">
              <div>
                <span className="ref-tag">{activeDetailNaskah.kode_referensi}</span>
                <h3>{activeDetailNaskah.judul}</h3>
              </div>
              <button className="c-btn" onClick={() => setActiveDetailNaskah(null)}>✕</button>
            </div>

            <div className="modal-scroll">
              <div className="det-section">
                <b>Status Saat Ini:</b>
                <span className={`status-pill ${getStatusBadgeClass(activeDetailNaskah.status)}`}>
                  {activeDetailNaskah.status}
                </span>
              </div>

              {/* AI Details */}
              <div className="det-section">
                <h4>Hasil Skrining AI Cek Naskah:</h4>
                <div className="ai-detail-box">
                  <p><b>Skor Kelayakan Fuzzy Sugeno:</b> {activeDetailNaskah.ai_skor_fuzzy || 90} / 100</p>
                  <p><b>Kelengkapan Struktur Buku:</b> {activeDetailNaskah.ai_skor_struktur || 100}%</p>
                  <p><b>Kemiripan Similarity:</b> {activeDetailNaskah.ai_skor_kemiripan || 12.5}%</p>
                  <p><b>Jumlah Halaman:</b> {activeDetailNaskah.ai_jumlah_halaman || 148} Halaman</p>
                  <p className="ai-note"><b>Catatan AI:</b> {activeDetailNaskah.ai_catatan || 'Naskah memenuhi standar kelayakan PNB Press.'}</p>
                </div>
              </div>

              {/* Catatan Admin PNB bila ada revisi awal */}
              {activeDetailNaskah.catatan_penolakan && (
                <div className="det-section">
                  <h4>Catatan Revisi Berkas Awal (Admin PNB):</h4>
                  <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', padding: '10px 12px', borderRadius: '8px', fontSize: '12.5px' }}>
                    {activeDetailNaskah.catatan_penolakan}
                  </div>
                </div>
              )}

              {/* Audit Log (Section 5.3: riwayat_status_naskah) */}
              <div className="det-section">
                <h4>Audit Log Riwayat Perubahan Status (State Machine):</h4>
                <ul className="audit-timeline">
                  {(activeDetailNaskah.riwayat_status_naskah || []).map((log, idx) => (
                    <li key={idx} className="atl-item">
                      <div className="atl-badge">{idx + 1}</div>
                      <div className="atl-content">
                        <b>{log.status_baru}</b>
                        <small>
                          {log.waktu} · Diubah oleh:{' '}
                          {/mitra|deepublish/i.test(log.diubah_oleh || '') ? 'Tim Produksi PNB Press' : log.diubah_oleh}
                        </small>
                        <p>{log.keterangan}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="modal-ft">
              <button className="btn-sec" onClick={() => setActiveDetailNaskah(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL AJUKAN REVISI (FR-09) */}
      {revisiModalOpen && activeDetailNaskah && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target.classList.contains('modal-overlay')) {
              setRevisiModalOpen(false);
              setActiveDetailNaskah(null);
            }
          }}
        >
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Ajukan Catatan Perbaikan Draft</h3>
              <button
                type="button"
                className="c-btn"
                onClick={() => {
                  setRevisiModalOpen(false);
                  setActiveDetailNaskah(null);
                }}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '12px' }}>
                Tuliskan bagian-bagian layout atau sampul yang perlu diperbaiki oleh tim produksi.
                Draft perbaikan akan menimpa versi sebelumnya untuk efisiensi penyimpanan.
              </p>
              <textarea
                rows={5}
                required
                placeholder="Contoh: Mohon perbaiki penomoran halaman pada Bab 2 dan tata letak gambar diagram di halaman 35..."
                value={catatanRevisiText}
                onChange={(e) => setCatatanRevisiText(e.target.value)}
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
              />
            </div>
            <div className="modal-ft">
              <button
                type="button"
                className="btn-sec"
                onClick={() => {
                  setRevisiModalOpen(false);
                  setActiveDetailNaskah(null);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-pri"
                onClick={() => {
                  if (!catatanRevisiText.trim()) {
                    showToast('Harap isi catatan revisi.');
                    return;
                  }
                  submitRevisionNotes(activeDetailNaskah.id, catatanRevisiText);
                  setRevisiModalOpen(false);
                  setActiveDetailNaskah(null);
                  setCatatanRevisiText('');
                }}
              >
                Kirim Catatan Revisi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL UNGGAH MOU (FR-06) */}
      {mouUploadModalOpen && activeDetailNaskah && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target.classList.contains('modal-overlay')) {
              setMouUploadModalOpen(false);
              setActiveDetailNaskah(null);
              setSelectedMouFile(null);
            }
          }}
        >
          <div className="modal-card">
            <div className="modal-hd">
              <div>
                <span className="ref-tag" style={{ marginBottom: '4px', display: 'inline-block' }}>{activeDetailNaskah.kode_referensi}</span>
                <h3>Unggah Dokumen MoU Bertanda Tangan</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMouUploadModalOpen(false);
                  setActiveDetailNaskah(null);
                  setSelectedMouFile(null);
                }}
                style={{ background: 'none', border: 0, fontSize: '18px', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '12px', color: '#334155', lineHeight: 1.5 }}>
                Naskah: <b>{activeDetailNaskah.judul}</b>
              </p>
              <p style={{ marginBottom: '16px', color: '#64748b', fontSize: '12.5px' }}>
                Silakan unggah dokumen MoU yang telah ditandatangani basah atau TTE digital dalam format PDF.
              </p>
              <label
                className="drop"
                style={{
                  display: 'block',
                  padding: '28px 20px',
                  textAlign: 'center',
                  border: '2px dashed #93c5fd',
                  background: '#f8faff',
                  borderRadius: '12px',
                  cursor: 'pointer'
                }}
              >
                <input
                  type="file"
                  accept=".pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => setSelectedMouFile(e.target.files?.[0] || null)}
                />
                <div style={{ color: '#1e3a8a', fontWeight: '700', fontSize: '13.5px', marginBottom: '4px' }}>
                  {selectedMouFile ? `File Terpilih: ${selectedMouFile.name}` : 'Pilih File MoU Bertanda Tangan (.pdf)'}
                </div>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Klik untuk menelusuri berkas PDF dari perangkat Anda
                </span>
              </label>
            </div>
            <div className="modal-ft">
              <button
                type="button"
                onClick={() => {
                  setMouUploadModalOpen(false);
                  setActiveDetailNaskah(null);
                  setSelectedMouFile(null);
                }}
                style={{
                  background: '#f1f5f9',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  padding: '9px 16px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-pri"
                onClick={() => {
                  const fileName = selectedMouFile ? selectedMouFile.name : `MOU_Signed_${activeDetailNaskah.kode_referensi}.pdf`;
                  uploadSignedMou(activeDetailNaskah.id, fileName);
                  setMouUploadModalOpen(false);
                  setActiveDetailNaskah(null);
                  setSelectedMouFile(null);
                }}
              >
                Konfirmasi &amp; Kirim MoU
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL UNGGAH BUKTI BAYAR (FR-10) */}
      {paymentModalOpen && activeDetailNaskah && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target.classList.contains('modal-overlay')) {
              setPaymentModalOpen(false);
              setActiveDetailNaskah(null);
            }
          }}
        >
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Unggah Bukti Pembayaran Administrasi</h3>
              <button
                type="button"
                className="c-btn"
                onClick={() => {
                  setPaymentModalOpen(false);
                  setActiveDetailNaskah(null);
                }}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '14px' }}>
                Unggah resi/bukti transfer pembayaran biaya administrasi penerbitan buku sebesar <b>Rp 1.500.000</b>.
              </p>
              <label
                className="drop"
                style={{
                  display: 'block',
                  padding: '26px 20px',
                  textAlign: 'center',
                  border: '2px dashed #93c5fd',
                  background: '#f8faff',
                  borderRadius: '12px',
                  cursor: 'pointer'
                }}
              >
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  style={{ display: 'none' }}
                  onChange={(e) => setSelectedPaymentFile(e.target.files?.[0] || null)}
                />
                <b style={{ color: '#1e3a8a', fontSize: '13.5px' }}>
                  {selectedPaymentFile ? `Berkas Terpilih: ${selectedPaymentFile.name}` : 'Pilih Bukti Transfer (.pdf / .jpg)'}
                </b>
                <span style={{ display: 'block', fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Klik untuk memilih berkas bukti transfer bank
                </span>
              </label>
            </div>
            <div className="modal-ft">
              <button
                type="button"
                className="btn-sec"
                onClick={() => {
                  setPaymentModalOpen(false);
                  setActiveDetailNaskah(null);
                  setSelectedPaymentFile(null);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-pri"
                onClick={() => {
                  const fileName = selectedPaymentFile
                    ? selectedPaymentFile.name
                    : `Bukti_Bayar_${activeDetailNaskah.kode_referensi}.jpg`;
                  uploadPaymentReceipt(activeDetailNaskah.id, fileName);
                  setPaymentModalOpen(false);
                  setActiveDetailNaskah(null);
                  setSelectedPaymentFile(null);
                }}
              >
                Kirim Bukti Pembayaran
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PRATINJAU DRAFT LAYOUT & COVER (FR-09) */}
      {previewDraftModal && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target.classList.contains('modal-overlay')) setPreviewDraftModal(null);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '560px' }}>
            <div className="modal-hd">
              <h3>
                {previewDraftModal.type === 'cover' ? 'Pratinjau Desain Sampul (Cover)' : 'Pratinjau Draft Layout Interior'}
              </h3>
              <button type="button" className="c-btn" onClick={() => setPreviewDraftModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '12px' }}>
                <span className="ref-tag">{previewDraftModal.manuscript.kode_referensi}</span>
                <h4 style={{ margin: '6px 0 2px', color: '#0f172a' }}>{previewDraftModal.manuscript.judul}</h4>
                <small style={{ color: '#64748b' }}>Berkas: <b>{previewDraftModal.fileName}</b> · Tim Produksi PNB Press</small>
              </div>
              {previewDraftModal.type === 'cover' ? (
                <div style={{ textAlign: 'center', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
                  <img
                    src={
                      previewDraftModal.manuscript.file_cover_final ||
                      'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop&q=80'
                    }
                    alt={previewDraftModal.manuscript.judul}
                    style={{ maxHeight: '240px', borderRadius: '8px', objectFit: 'cover', boxShadow: '0 8px 20px rgba(0,0,0,0.12)' }}
                  />
                  <p style={{ fontSize: '12px', color: '#475569', marginTop: '10px', marginBottom: 0 }}>
                    Spesifikasi: Softcover Doff · Finishing Spot UV · Identitas Resmi Penerbit PNB Press
                  </p>
                </div>
              ) : (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px', fontSize: '12.5px', color: '#334155', lineHeight: 1.6 }}>
                  <b>Ringkasan Spesifikasi Tata Letak Isi:</b>
                  <ul style={{ margin: '8px 0 0 18px', padding: 0 }}>
                    <li>Format Kertas: Standar UNESCO / B5 (18,2 x 25,7 cm)</li>
                    <li>Tipografi: Times New Roman 11 pt, Spasi 1.15, Margin Mirror</li>
                    <li>Estimasi Tebal Isi: {previewDraftModal.manuscript.ai_jumlah_halaman || 150} Halaman</li>
                    <li>Kelengkapan Struktur Awal: {previewDraftModal.manuscript.ai_skor_struktur || 100}% sesuai standar PNB Press</li>
                  </ul>
                </div>
              )}
            </div>
            <div className="modal-ft">
              <button
                type="button"
                className="btn-sec"
                onClick={() => {
                  showToast(`Mengunduh berkas ${previewDraftModal.fileName}...`);
                }}
              >
                Unduh Berkas Asli
              </button>
              <button type="button" className="btn-pri" onClick={() => setPreviewDraftModal(null)}>
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FR-16: Chatbot Bantuan / Asisten Virtual PNB Press (sesi sementara di Dashboard Penulis) */}
      <FloatingChatbot modeLabel="Asisten Virtual Portal Penulis PNB Press" />
    </div>
  );
}
