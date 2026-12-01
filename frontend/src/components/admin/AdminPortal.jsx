import React, { useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import '../../styles/exec-portal.css';
import ProfileMenu from '../ProfileMenu';
import PnbEmblem from '../PnbEmblem';
import {
  STATUS_NASKAH,
  STATUS_STEPS,
  JURUSAN_LIST,
  KATEGORI_BUKU
} from '../../data/masterData';

export default function AdminPortal() {
  const { currentUser, logout, showToast, setViewPublicLanding } = useAuth();
  const {
    manuscripts,
    approveAndUploadMou,
    requestInitialRevision,
    validatePaymentAndPublish,
    updateCatalogDetails
  } = useManuscripts();

  const [activeTab, setActiveTab] = useState('adash');
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [jurusanFilter, setJurusanFilter] = useState('Semua');

  // Modal State
  const [selectedManuscript, setSelectedManuscript] = useState(null);
  const [mouModalOpen, setMouModalOpen] = useState(false);
  const [mouFileName, setMouFileName] = useState('MOU_Resmi_PNB_Press_2025.pdf');
  const [initialRevisionModalOpen, setInitialRevisionModalOpen] = useState(false);
  const [initialRevisionNote, setInitialRevisionNote] = useState('');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [publishPraIsbn, setPublishPraIsbn] = useState(true);
  const [catalogEditModalOpen, setCatalogEditModalOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  // Form edit catalog
  const [editCover, setEditCover] = useState('');
  const [editSinopsis, setEditSinopsis] = useState('');
  const [editHarga, setEditHarga] = useState(85000);
  const [editPublished, setEditPublished] = useState(true);

  const mainRef = useRef(null);

  const navItems = [
    { id: 'adash', label: 'Dashboard & Antrean' },
    { id: 'verif_ai', label: 'Verifikasi & Skrining AI' },
    { id: 'bayar', label: 'Validasi Pembayaran' },
    { id: 'katalog_adm', label: 'Kelola Katalog Pra-ISBN' },
    { id: 'all_manu', label: 'Semua Naskah & Audit' }
  ];

  const switchTab = (id) => {
    setActiveTab(id);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  // Counts
  const countAwal = manuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL).length;
  const countMoU = manuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS).length;
  const countPayment = manuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI && m.file_bukti_bayar).length;
  const countPraIsbn = manuscripts.filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN).length;

  const getJurusanNama = (id) => JURUSAN_LIST.find((j) => j.id === Number(id))?.nama || 'Umum';

  const getStatusBadge = (status) => {
    switch (status) {
      case STATUS_NASKAH.SELESAI_SIAP_TERBIT: return 'badge-success';
      case STATUS_NASKAH.PROSES_PENGAJUAN_ISBN: return 'badge-info';
      case STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS: return 'badge-warning';
      case STATUS_NASKAH.REVISI_DRAFT: return 'badge-danger';
      case STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI: return 'badge-purple';
      default: return 'badge-neutral';
    }
  };

  const filteredManuscripts = manuscripts.filter((m) => {
    const matchStatus = statusFilter === 'Semua' || m.status === statusFilter;
    const matchJurusan = jurusanFilter === 'Semua' || String(m.id_jurusan) === String(jurusanFilter);
    const matchSearch = !searchQuery ||
      m.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.kode_referensi.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.nama_penulis_utama.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchJurusan && matchSearch;
  });

  return (
    <div className="exec-shell">
      {/* SIDEBAR */}
      <aside>
        <div className="br">
          <PnbEmblem size={38} className="pnb-logo-sq" />
          <div>
            <b>PNB PRESS</b>
            <small>Admin Portal (Internal)</small>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '10px' }}>
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`m ${activeTab === item.id ? 'cur' : ''}`}
              onClick={() => switchTab(item.id)}
            >
              <i style={{ display: 'inline-flex', alignItems: 'center' }}>
                {item.id === 'adash' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>}
                {item.id === 'verif_ai' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
                {item.id === 'bayar' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>}
                {item.id === 'katalog_adm' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
                {item.id === 'all_manu' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>}
              </i>
              <span>{item.label}</span>
              {item.id === 'verif_ai' && countAwal > 0 && (
                <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px' }}>
                  {countAwal}
                </span>
              )}
              {item.id === 'bayar' && countPayment > 0 && (
                <span style={{ marginLeft: 'auto', background: '#f59e0b', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px' }}>
                  {countPayment}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ padding: '8px 12px', fontSize: '11px', color: '#9fb1ea' }}>
            Masuk sebagai: <b style={{ color: '#fff' }}>Admin PNB Press</b>
            <div style={{ fontSize: '10px', marginTop: '2px' }}>Sekretariat Redaksi</div>
          </div>
          <button className="m" onClick={() => setViewPublicLanding(true)} style={{ width: '100%', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <i style={{ display: 'inline-flex', alignItems: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            </i>
            <span>Website Publik</span>
          </button>
          <button className="m" onClick={logout} style={{ width: '100%', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <i style={{ display: 'inline-flex', alignItems: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            </i>
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* TOPBAR */}
      <header className="exec-tb" style={{ gridColumn: 2, background: '#fff', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px' }}>
        <div>
          <b style={{ fontSize: '16px', color: '#111827' }}>
            {navItems.find((n) => n.id === activeTab)?.label}
          </b>
          <span style={{ fontSize: '12px', color: '#6b7280', marginLeft: '12px' }}>
            Pengelolaan Alur Penerbitan &amp; Skrining Cerdas PNB Press
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button
            onClick={() => setViewPublicLanding(true)}
            style={{ background: '#f0f4ff', border: '1px solid #dbeafe', color: '#1e3a8a', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
          >
            Katalog Publik ↗
          </button>

          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setProfileOpen((o) => !o)}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f9fafb', border: '1px solid #e5e7eb', padding: '5px 12px 5px 6px', borderRadius: '20px', cursor: 'pointer', fontSize: '12px', fontWeight: '600' }}
            >
              <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#d97706', color: '#fff', display: 'grid', placeItems: 'center', fontSize: '11px' }}>
                AP
              </div>
              <span>Admin PNB</span>
              <small>▼</small>
            </button>
            <ProfileMenu open={profileOpen} onClose={() => setProfileOpen(false)} />
          </div>
        </div>
      </header>

      {/* MAIN VIEW */}
      <main ref={mainRef} style={{ gridColumn: 2, overflowY: 'auto', padding: '24px', background: '#f8fafc' }}>
        {/* TAB 1: DASHBOARD */}
        {activeTab === 'adash' && (
          <div>
            {/* KPI STATS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#eff6ff', color: '#1e3a8a', display: 'grid', placeItems: 'center' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div>
                  <small style={{ fontSize: '11px', color: '#64748b' }}>Perlu Skrining AI</small>
                  <b style={{ fontSize: '22px', display: 'block', color: '#0f172a' }}>{countAwal} Naskah</b>
                  <span style={{ fontSize: '10.5px', color: '#2563eb' }}>Tahap 1 Verifikasi</span>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#fefce8', color: '#ca8a04', display: 'grid', placeItems: 'center' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15l2 2 4-4"/></svg>
                </div>
                <div>
                  <small style={{ fontSize: '11px', color: '#64748b' }}>Menunggu MoU Penulis</small>
                  <b style={{ fontSize: '22px', display: 'block', color: '#0f172a' }}>{countMoU} Berkas</b>
                  <span style={{ fontSize: '10.5px', color: '#ca8a04' }}>Tahap 2 MoU</span>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#faf5ff', color: '#9333ea', display: 'grid', placeItems: 'center' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                </div>
                <div>
                  <small style={{ fontSize: '11px', color: '#64748b' }}>Verifikasi Bayar</small>
                  <b style={{ fontSize: '22px', display: 'block', color: '#0f172a' }}>{countPayment} Naskah</b>
                  <span style={{ fontSize: '10.5px', color: '#9333ea' }}>Siap validasi rekening</span>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#f0fdf4', color: '#16a34a', display: 'grid', placeItems: 'center' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                </div>
                <div>
                  <small style={{ fontSize: '11px', color: '#64748b' }}>Pra-ISBN Tayang</small>
                  <b style={{ fontSize: '22px', display: 'block', color: '#0f172a' }}>{countPraIsbn} Judul</b>
                  <span style={{ fontSize: '10.5px', color: '#16a34a' }}>Tampil di katalog web</span>
                </div>
              </div>
            </div>

            {/* QUICK ACTIONS BANNER */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px 24px', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '15px', color: '#0f172a', marginBottom: '4px' }}>Alur Kerja Utama Admin PNB Press:</h3>
              <p style={{ fontSize: '12.5px', color: '#64748b', marginBottom: '14px' }}>
                Berdasarkan PRD, tugas utama Admin PNB adalah menyaring naskah dengan bantuan hasil skor AI (NLP &amp; Fuzzy Sugeno), mengunggah MoU resmi, memvalidasi bukti bayar, dan menayangkan buku ke katalog pra-ISBN.
              </p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={() => switchTab('verif_ai')}
                  style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '8px 16px', borderRadius: '7px', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Buka Verifikasi Naskah &amp; Hasil AI ({countAwal})
                </button>
                <button
                  onClick={() => switchTab('bayar')}
                  style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', padding: '8px 16px', borderRadius: '7px', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Cek Bukti Pembayaran Masuk ({countPayment})
                </button>
              </div>
            </div>

            {/* RECENT TABLE */}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <b style={{ fontSize: '14.5px', color: '#0f172a' }}>Naskah Masuk &amp; Antrean Penerbitan Terkini</b>
                <button onClick={() => switchTab('all_manu')} style={{ background: 'none', border: 0, color: '#1e3a8a', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                  Lihat Semua Naskah →
                </button>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '10px 12px' }}>Kode Ref</th>
                      <th style={{ padding: '10px 12px' }}>Judul &amp; Penulis</th>
                      <th style={{ padding: '10px 12px' }}>Jurusan</th>
                      <th style={{ padding: '10px 12px' }}>Skor AI</th>
                      <th style={{ padding: '10px 12px' }}>Status Saat Ini</th>
                      <th style={{ padding: '10px 12px' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manuscripts.slice(0, 6).map((m) => (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 12px', fontWeight: '700', color: '#1e3a8a' }}>{m.kode_referensi}</td>
                        <td style={{ padding: '10px 12px', maxWidth: '320px' }}>
                          <b style={{ display: 'block', color: '#0f172a' }}>{m.judul}</b>
                          <small style={{ color: '#64748b' }}>{m.nama_penulis_utama} ({m.kategori_penulis})</small>
                        </td>
                        <td style={{ padding: '10px 12px' }}>{getJurusanNama(m.id_jurusan)}</td>
                        <td style={{ padding: '10px 12px' }}>
                          <span style={{ background: '#eef2ff', color: '#3730a3', padding: '3px 8px', borderRadius: '6px', fontWeight: '700', fontSize: '11px' }}>
                            {m.ai_skor_fuzzy || 90}/100
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span className={`status-pill ${getStatusBadge(m.status)}`}>
                            {m.status}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            onClick={() => {
                              setSelectedManuscript(m);
                              switchTab('verif_ai');
                            }}
                            style={{ background: '#ffffff', border: '1px solid #cbd5e1', padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', cursor: 'pointer' }}
                          >
                            Periksa
                          </button>
                          {m.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL && (
                            <button
                              onClick={() => {
                                setSelectedManuscript(m);
                                setMouFileName(`MOU_Resmi_${m.kode_referensi}.pdf`);
                                setMouModalOpen(true);
                              }}
                              style={{ background: '#16a34a', color: '#fff', border: 0, padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' }}
                            >
                              Setujui &amp; Unggah MoU
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: VERIFIKASI NASKAH & HASIL AI (FR-04 & FR-05) */}
        {activeTab === 'verif_ai' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Verifikasi Kelayakan Naskah &amp; Hasil Skrining AI</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Tinjau metadata naskah, jumlah halaman, kelengkapan 6 struktur buku, kemiripan teks, dan rekomendasi Logika Fuzzy Sugeno Orde Nol sebelum menyetujui dan mengunggah template MoU.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: selectedManuscript ? '1fr 400px' : '1fr', gap: '20px' }}>
              {/* LIST TABLE */}
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
                <b style={{ fontSize: '14px', color: '#0f172a', display: 'block', marginBottom: '12px' }}>
                  Daftar Naskah Masuk ({manuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL || m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS).length})
                </b>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '8px 10px' }}>Kode Ref</th>
                        <th style={{ padding: '8px 10px' }}>Judul &amp; Penulis</th>
                        <th style={{ padding: '8px 10px' }}>Halaman</th>
                        <th style={{ padding: '8px 10px' }}>Struktur</th>
                        <th style={{ padding: '8px 10px' }}>Kemiripan</th>
                        <th style={{ padding: '8px 10px' }}>Skor Fuzzy</th>
                        <th style={{ padding: '8px 10px' }}>Status</th>
                        <th style={{ padding: '8px 10px' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {manuscripts.map((m) => (
                        <tr
                          key={m.id}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            background: selectedManuscript?.id === m.id ? '#f0f4ff' : 'transparent',
                            cursor: 'pointer'
                          }}
                          onClick={() => setSelectedManuscript(m)}
                        >
                          <td style={{ padding: '10px', fontWeight: '700', color: '#1e3a8a' }}>{m.kode_referensi}</td>
                          <td style={{ padding: '10px', maxWidth: '220px' }}>
                            <b style={{ display: 'block', color: '#0f172a' }}>{m.judul}</b>
                            <small style={{ color: '#64748b' }}>{m.nama_penulis_utama}</small>
                          </td>
                          <td style={{ padding: '10px' }}>{m.ai_jumlah_halaman || 148} hal</td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ color: m.ai_skor_struktur >= 80 ? '#16a34a' : '#d97706', fontWeight: '600' }}>
                              {m.ai_skor_struktur || 100}%
                            </span>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ color: m.ai_skor_kemiripan <= 20 ? '#16a34a' : '#dc2626', fontWeight: '600' }}>
                              {m.ai_skor_kemiripan || 12.5}%
                            </span>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ background: '#dbeafe', color: '#1e3a8a', padding: '2px 7px', borderRadius: '4px', fontWeight: '700' }}>
                              {m.ai_skor_fuzzy || 90}/100
                            </span>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <span className={`status-pill ${getStatusBadge(m.status)}`}>
                              {m.status}
                            </span>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button
                                style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '4px 10px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedManuscript(m);
                                }}
                              >
                                Tinjau
                              </button>
                              {m.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL && (
                                <button
                                  style={{ background: '#16a34a', color: '#fff', border: 0, padding: '4px 10px', borderRadius: '5px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedManuscript(m);
                                    setMouFileName(`MOU_Resmi_${m.kode_referensi}.pdf`);
                                    setMouModalOpen(true);
                                  }}
                                >
                                  + Unggah MoU
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* INSPECTION SIDE PANE (FR-04 & FR-05) */}
              {selectedManuscript && (
                <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', height: 'fit-content' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div>
                      <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10px', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                        {selectedManuscript.kode_referensi}
                      </span>
                      <h3 style={{ fontSize: '15px', color: '#0f172a', marginTop: '4px' }}>{selectedManuscript.judul}</h3>
                    </div>
                    <button onClick={() => setSelectedManuscript(null)} style={{ background: 'none', border: 0, fontSize: '16px', cursor: 'pointer' }}>✕</button>
                  </div>

                  <div style={{ fontSize: '12px', color: '#475569', marginBottom: '14px', display: 'grid', gap: '4px' }}>
                    <div>
                      <b>Penulis:</b> {selectedManuscript.nama_penulis_utama} ({selectedManuscript.kategori_penulis} · {getJurusanNama(selectedManuscript.id_jurusan)})
                    </div>
                    <div>
                      <b>Identitas / WA:</b> {selectedManuscript.nomor_identitas_penulis || '-'} · {selectedManuscript.no_wa_penulis || '-'}
                    </div>
                    {selectedManuscript.anggota_penulis?.length > 0 && (
                      <div>
                        <b>Tim Co-Author:</b> {selectedManuscript.anggota_penulis.map((a) => a.nama_anggota).join(', ')}
                      </div>
                    )}
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '7px 9px', marginTop: '4px', lineHeight: 1.45 }}>
                      <b style={{ display: 'block', color: '#0f172a', marginBottom: '2px' }}>Abstrak / Deskripsi Naskah:</b>
                      <span>{selectedManuscript.deskripsi || selectedManuscript.sinopsis || '-'}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <b>File:</b> <span>{selectedManuscript.file_naskah_mentah || 'Naskah.docx'}</span>
                      <button
                        type="button"
                        onClick={() => showToast(`Mengunduh berkas naskah ${selectedManuscript.file_naskah_mentah || 'Naskah.docx'}...`)}
                        style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '2px 8px', fontSize: '11px', cursor: 'pointer', color: '#1e3a8a', fontWeight: '600' }}
                      >
                        Unduh Naskah
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailModalOpen(true)}
                        style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px', padding: '2px 8px', fontSize: '11px', cursor: 'pointer', color: '#1e3a8a', fontWeight: '600' }}
                      >
                        Detail &amp; Berkas Lengkap
                      </button>
                    </div>
                  </div>

                  {/* AI SCORE BREAKDOWN CARD */}
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <b style={{ fontSize: '13px', color: '#1e3a8a' }}>Evaluasi Modul AI Cek Naskah</b>
                      <span style={{ background: '#10b981', color: '#fff', fontSize: '11px', padding: '2px 8px', borderRadius: '6px', fontWeight: '700' }}>
                        Skor: {selectedManuscript.ai_skor_fuzzy || 90} / 100
                      </span>
                    </div>

                    <div style={{ fontSize: '11.5px', color: '#334155', display: 'grid', gap: '6px' }}>
                      <div>
                        <b>Jumlah Halaman:</b> {selectedManuscript.ai_jumlah_halaman || 148} Halaman (
                        {(selectedManuscript.ai_jumlah_halaman || 148) >= 100
                          ? 'Ideal'
                          : (selectedManuscript.ai_jumlah_halaman || 148) >= 60
                            ? 'Cukup'
                            : 'Kurang'}
                        )
                      </div>
                      <div>
                        <b>Kelengkapan 6 Struktur Buku:</b> {selectedManuscript.ai_skor_struktur ?? 100}%
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                          {['Halaman Judul', 'Kata Pengantar', 'Daftar Isi', 'Bab / Isi Utama', 'Daftar Pustaka', 'Profil Penulis'].map((part, idx) => {
                            const noteLower = (selectedManuscript.ai_catatan || '').toLowerCase();
                            const token = part === 'Bab / Isi Utama' ? 'bab' : part.toLowerCase();
                            const isExplicitMissing = noteLower.includes('belum terdeteksi') && noteLower.includes(token);
                            const approxIncluded = (selectedManuscript.ai_skor_struktur ?? 100) >= Math.round(((idx + 1) / 6) * 100) - 5;
                            const present = !isExplicitMissing && (noteLower.includes('belum terdeteksi') ? true : approxIncluded);
                            return (
                              <span
                                key={part}
                                style={{
                                  background: present ? '#dcfce7' : '#fee2e2',
                                  color: present ? '#166534' : '#991b1b',
                                  padding: '1px 5px',
                                  borderRadius: '3px',
                                  fontSize: '10px'
                                }}
                              >
                                {present ? '✓' : '✗'} {part}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <div><b>Kemiripan Teks (TF-IDF):</b> {selectedManuscript.ai_skor_kemiripan ?? 12.5}% (Standar PNB: &lt; 25%)</div>
                      <div style={{ background: '#eff6ff', padding: '6px 8px', borderRadius: '6px', marginTop: '4px' }}>
                        <b>Catatan Inferensi Fuzzy:</b> {selectedManuscript.ai_catatan || 'Naskah orisinal dan struktur lengkap.'}
                      </div>
                    </div>
                  </div>

                  {/* ADMIN ACTION: APPROVE & UPLOAD MOU (FR-05) */}
                  {selectedManuscript.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        onClick={() => setMouModalOpen(true)}
                        style={{ background: '#16a34a', color: '#fff', border: 0, padding: '9px', borderRadius: '7px', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer' }}
                      >
                        ✓ Setujui Kelayakan &amp; Unggah MoU Resmi
                      </button>
                      <button
                        onClick={() => {
                          setInitialRevisionNote(selectedManuscript.catatan_penolakan || '');
                          setInitialRevisionModalOpen(true);
                        }}
                        style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '7px', borderRadius: '7px', fontSize: '12px', cursor: 'pointer' }}
                      >
                        Minta Revisi Berkas Awal
                      </button>
                    </div>
                  )}

                  {selectedManuscript.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS && (
                    <div style={{ background: '#fef3c7', padding: '10px', borderRadius: '8px', fontSize: '11.5px', color: '#92400e', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <span>
                        MoU resmi telah diunggah (<b>{selectedManuscript.file_mou_admin}</b>). Menunggu Penulis mengunggah dokumen bertanda tangan.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setMouFileName(selectedManuscript.file_mou_admin || `MOU_Resmi_${selectedManuscript.kode_referensi}.pdf`);
                          setMouModalOpen(true);
                        }}
                        style={{ background: '#fff', color: '#92400e', border: '1px solid #f59e0b', padding: '5px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer', alignSelf: 'flex-start' }}
                      >
                        Perbarui / Unggah Ulang File MoU
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: VALIDASI PEMBAYARAN (FR-10) */}
        {activeTab === 'bayar' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Validasi Bukti Pembayaran Biaya Administrasi</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Periksa resi transfer pembayaran biaya penerbitan dari penulis. Validasi akan mengalihkan status naskah ke "Proses Pengajuan ISBN" dan memungkinkan penayangan pra-ISBN ke katalog publik.
              </p>
            </div>

            <div style={{ display: 'grid', gap: '16px' }}>
              {manuscripts.map((m) => (
                <div key={m.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                  <div>
                    <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '4px' }}>
                      {m.kode_referensi}
                    </span>
                    <h3 style={{ fontSize: '15px', color: '#0f172a', margin: '4px 0 2px' }}>{m.judul}</h3>
                    <small style={{ color: '#64748b' }}>
                      Penulis: <b>{m.nama_penulis_utama}</b> · Status: <span style={{ color: '#1e3a8a', fontWeight: '600' }}>{m.status}</span>
                    </small>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {m.file_bukti_bayar ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          onClick={() => showToast(`Membuka berkas ${m.file_bukti_bayar}...`)}
                          style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                        >
                          Lihat Resi ({m.file_bukti_bayar})
                        </button>
                        {m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI && (
                          <button
                            onClick={() => {
                              setSelectedManuscript(m);
                              setPaymentModalOpen(true);
                            }}
                            style={{ background: '#16a34a', color: '#fff', border: 0, padding: '7px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                          >
                            ✓ Validasi Pembayaran
                          </button>
                        )}
                      </div>
                    ) : (
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>Belum ada bukti bayar</span>
                    )}

                    {(m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN || m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT) && (
                      <span style={{ background: '#dcfce7', color: '#166534', fontSize: '11.5px', padding: '4px 10px', borderRadius: '6px', fontWeight: '600' }}>
                        ✓ Pembayaran Tervalidasi ({m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT ? 'Siap Terbit' : 'Pengajuan ISBN'})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: KELOLA KATALOG PRA-ISBN (FR-11) */}
        {activeTab === 'katalog_adm' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Manajemen Katalog Buku &amp; Publikasi Pra-ISBN</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Sesuai FR-11: Saat status naskah dalam "Proses Pengajuan ISBN", Admin atau Mitra dapat melengkapi cover final, harga, dan sinopsis serta mengaktifkan status tayang katalog (is_published = true) agar dapat dilihat di web publik.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '18px' }}>
              {manuscripts.map((m) => (
                <div key={m.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ height: '140px', background: '#f1f5f9', position: 'relative' }}>
                    {m.file_cover_final ? (
                      <img src={m.file_cover_final} alt={m.judul} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#94a3b8', fontSize: '12px' }}>
                        Belum Ada Cover Final
                      </div>
                    )}
                    <span style={{ position: 'absolute', top: '8px', right: '8px', background: m.is_published ? '#16a34a' : '#64748b', color: '#fff', fontSize: '10px', padding: '2px 8px', borderRadius: '10px', fontWeight: '700' }}>
                      {m.is_published ? 'TAYANG DI KATALOG' : 'DRAFT KATALOG'}
                    </span>
                  </div>

                  <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <small style={{ color: '#1e3a8a', fontWeight: '700', fontSize: '10.5px' }}>{m.kode_referensi} · {m.kategori_buku}</small>
                    <h4 style={{ fontSize: '13.5px', color: '#0f172a', margin: '4px 0 6px' }}>{m.judul}</h4>
                    <small style={{ color: '#64748b' }}>Penulis: {m.nama_penulis_utama}</small>

                    <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <small style={{ display: 'block', fontSize: '10px', color: '#64748b' }}>Harga Jual</small>
                        <b style={{ fontSize: '13px', color: '#0f172a' }}>Rp {(m.harga || 85000).toLocaleString('id-ID')}</b>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedManuscript(m);
                          setEditCover(m.file_cover_final || '');
                          setEditSinopsis(m.sinopsis || m.deskripsi || '');
                          setEditHarga(m.harga || 85000);
                          setEditPublished(Boolean(m.is_published));
                          setCatalogEditModalOpen(true);
                        }}
                        style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '5px 12px', borderRadius: '6px', fontSize: '11.5px', cursor: 'pointer' }}
                      >
                        Edit Katalog
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: SEMUA NASKAH & AUDIT LOG */}
        {activeTab === 'all_manu' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Master Data Naskah &amp; Audit Log Perubahan Status</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Pencatatan riwayat siklus hidup 8 status alur penerbitan (State Machine) sesuai skema tabel riwayat_status_naskah PRD.
              </p>
            </div>

            {/* FILTERS */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Cari judul, penulis, kode ref..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', minWidth: '240px' }}
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                <option value="Semua">Semua Status (8 Alur)</option>
                {STATUS_STEPS.map((s) => (
                  <option key={s.key} value={s.key}>{s.num}. {s.label}</option>
                ))}
              </select>

              <select
                value={jurusanFilter}
                onChange={(e) => setJurusanFilter(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                <option value="Semua">Semua Jurusan</option>
                {JURUSAN_LIST.map((j) => (
                  <option key={j.id} value={j.id}>{j.nama}</option>
                ))}
              </select>
            </div>

            {/* TABLE */}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '10px' }}>Kode Ref</th>
                    <th style={{ padding: '10px' }}>Judul Naskah</th>
                    <th style={{ padding: '10px' }}>Penulis</th>
                    <th style={{ padding: '10px' }}>Jurusan</th>
                    <th style={{ padding: '10px' }}>Status Naskah</th>
                    <th style={{ padding: '10px' }}>ISBN</th>
                    <th style={{ padding: '10px' }}>Audit Log</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredManuscripts.map((m) => (
                    <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px', fontWeight: '700', color: '#1e3a8a' }}>{m.kode_referensi}</td>
                      <td style={{ padding: '10px', maxWidth: '280px' }}>
                        <b>{m.judul}</b>
                        <small style={{ display: 'block', color: '#64748b' }}>{m.kategori_buku}</small>
                      </td>
                      <td style={{ padding: '10px' }}>{m.nama_penulis_utama}</td>
                      <td style={{ padding: '10px' }}>{getJurusanNama(m.id_jurusan)}</td>
                      <td style={{ padding: '10px' }}>
                        <span className={`status-pill ${getStatusBadge(m.status)}`}>
                          {m.status}
                        </span>
                      </td>
                      <td style={{ padding: '10px', fontFamily: 'monospace' }}>
                        {m.isbn || <span style={{ color: '#94a3b8' }}>-</span>}
                      </td>
                      <td style={{ padding: '10px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            onClick={() => {
                              setSelectedManuscript(m);
                              setDetailModalOpen(true);
                            }}
                            style={{ background: '#1e3a8a', border: 0, color: '#fff', padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' }}
                          >
                            Cek Naskah
                          </button>
                          <button
                            onClick={() => {
                              setSelectedManuscript(m);
                              setAuditModalOpen(true);
                            }}
                            style={{ background: '#f8fafc', border: '1px solid #cbd5e1', color: '#1e3a8a', padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' }}
                          >
                            {m.riwayat_status_naskah?.length || 1} Log
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* MODAL APPROVE & UNGGAH MOU (FR-05) */}
      {mouModalOpen && selectedManuscript && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Setujui Kelayakan Awal &amp; Unggah Template MoU</h3>
              <button className="c-btn" onClick={() => setMouModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p>
                Hasil skrining otomatis AI untuk naskah <b>{selectedManuscript.judul}</b> memenuhi standar kelayakan PNB Press (Skor: {selectedManuscript.ai_skor_fuzzy}/100).
              </p>
              <div style={{ marginTop: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '6px' }}>Unggah Berkas Template MoU Resmi (.pdf / .docx):</label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setMouFileName(f.name);
                  }}
                  style={{ width: '100%', marginBottom: '8px', fontSize: '12px' }}
                />
                <input
                  type="text"
                  value={mouFileName}
                  onChange={(e) => setMouFileName(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '12.5px' }}
                />
              </div>
            </div>
            <div className="modal-ft">
              <button className="btn-sec" onClick={() => setMouModalOpen(false)}>Batal</button>
              <button
                className="btn-pri"
                onClick={() => {
                  approveAndUploadMou(selectedManuscript.id, mouFileName);
                  setMouModalOpen(false);
                  setSelectedManuscript(null);
                }}
              >
                Setujui &amp; Kirim Template MoU ke Penulis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL VALIDASI PEMBAYARAN & PRA-ISBN (FR-10 & FR-11) */}
      {paymentModalOpen && selectedManuscript && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Validasi Pembayaran Administrasi &amp; Publikasi Pra-ISBN</h3>
              <button className="c-btn" onClick={() => setPaymentModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p>
                Verifikasi resi pembayaran dari Penulis: <b>{selectedManuscript.file_bukti_bayar}</b>.
                Setelah divalidasi, naskah akan berlanjut ke tahap pengurusan ISBN.
              </p>

              <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', margin: '14px 0' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={publishPraIsbn}
                    onChange={(e) => setPublishPraIsbn(e.target.checked)}
                  />
                  <span>Aktifkan Tayang di Web Katalog Publik (Pra-ISBN) [is_published = true]</span>
                </label>
                <small style={{ color: '#64748b', display: 'block', marginTop: '4px' }}>
                  Sesuai FR-11: Buku dapat langsung dipromosikan di katalog web sebelum nomor ISBN resmi terbit.
                </small>
              </div>
            </div>
            <div className="modal-ft">
              <button className="btn-sec" onClick={() => setPaymentModalOpen(false)}>Batal</button>
              <button
                className="btn-pri"
                onClick={() => {
                  validatePaymentAndPublish(selectedManuscript.id, { isPublished: publishPraIsbn });
                  setPaymentModalOpen(false);
                  setSelectedManuscript(null);
                }}
              >
                Konfirmasi Pembayaran Valid
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT KATALOG DETAIL */}
      {catalogEditModalOpen && selectedManuscript && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Perbarui Informasi Katalog Publik ({selectedManuscript.kode_referensi})</h3>
              <button className="c-btn" onClick={() => setCatalogEditModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>URL Cover Final / Mockup:</label>
                  <input
                    type="text"
                    value={editCover}
                    onChange={(e) => setEditCover(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '12.5px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>Harga Buku (Rp):</label>
                  <input
                    type="number"
                    value={editHarga}
                    onChange={(e) => setEditHarga(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '12.5px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>Sinopsis Katalog:</label>
                  <textarea
                    rows={4}
                    value={editSinopsis}
                    onChange={(e) => setEditSinopsis(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '12.5px' }}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editPublished}
                    onChange={(e) => setEditPublished(e.target.checked)}
                  />
                  <span>Tampilkan di Halaman Katalog Publik (is_published = true)</span>
                </label>
              </div>
            </div>
            <div className="modal-ft">
              <button className="btn-sec" onClick={() => setCatalogEditModalOpen(false)}>Batal</button>
              <button
                className="btn-pri"
                onClick={() => {
                  updateCatalogDetails(selectedManuscript.id, {
                    coverFinal: editCover,
                    sinopsis: editSinopsis,
                    harga: editHarga,
                    isPublished: editPublished
                  });
                  setCatalogEditModalOpen(false);
                  setSelectedManuscript(null);
                }}
              >
                Simpan Informasi Katalog
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL REVISI BERKAS AWAL (FR-05: catatan_penolakan) */}
      {initialRevisionModalOpen && selectedManuscript && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Catatan Perbaikan Berkas Awal</h3>
              <button className="c-btn" onClick={() => setInitialRevisionModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p>
                Tuliskan catatan kelengkapan atau perbaikan awal untuk naskah <b>{selectedManuscript.judul}</b> agar dapat dilengkapi oleh Penulis.
              </p>
              <textarea
                rows={4}
                value={initialRevisionNote}
                onChange={(e) => setInitialRevisionNote(e.target.value)}
                placeholder="Contoh: Mohon lengkapi bagian Daftar Pustaka dan Profil Penulis sesuai standar 6 komponen buku PNB Press."
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '12.5px', marginTop: '10px' }}
              />
            </div>
            <div className="modal-ft">
              <button className="btn-sec" onClick={() => setInitialRevisionModalOpen(false)}>Batal</button>
              <button
                className="btn-pri"
                onClick={() => {
                  if (!initialRevisionNote.trim()) {
                    showToast('Harap isi catatan perbaikan terlebih dahulu.');
                    return;
                  }
                  requestInitialRevision(selectedManuscript.id, initialRevisionNote.trim());
                  setInitialRevisionModalOpen(false);
                  setInitialRevisionNote('');
                }}
              >
                Kirim Catatan ke Penulis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL & PEMERIKSAAN NASKAH LENGKAP (ADMIN) */}
      {detailModalOpen && selectedManuscript && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target.classList.contains('modal-overlay')) setDetailModalOpen(false);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '680px' }}>
            <div className="modal-hd">
              <div>
                <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '4px', display: 'inline-block', marginBottom: '4px' }}>
                  {selectedManuscript.kode_referensi} · {selectedManuscript.kategori_buku}
                </span>
                <h3>Pemeriksaan Detail Naskah &amp; Kelengkapan Berkas</h3>
              </div>
              <button type="button" className="c-btn" onClick={() => setDetailModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body" style={{ maxHeight: '68vh', overflowY: 'auto', display: 'grid', gap: '14px' }}>
              <div>
                <h4 style={{ fontSize: '15.5px', color: '#0f172a', margin: '0 0 6px' }}>{selectedManuscript.judul}</h4>
                <span className={`status-pill ${getStatusBadge(selectedManuscript.status)}`}>
                  {selectedManuscript.status}
                </span>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                <b style={{ fontSize: '12.5px', color: '#1e3a8a', display: 'block', marginBottom: '6px' }}>1. Abstrak / Deskripsi Singkat Naskah</b>
                <p style={{ fontSize: '12.5px', color: '#334155', margin: 0, lineHeight: 1.55 }}>
                  {selectedManuscript.deskripsi || selectedManuscript.sinopsis || '-'}
                </p>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', fontSize: '12.5px', color: '#334155' }}>
                <b style={{ color: '#1e3a8a', display: 'block', marginBottom: '6px' }}>2. Biodata Penulis Utama &amp; Tim (Co-Author)</b>
                <div><b>Penulis Utama:</b> {selectedManuscript.nama_penulis_utama} ({selectedManuscript.kategori_penulis})</div>
                <div><b>Jurusan:</b> {getJurusanNama(selectedManuscript.id_jurusan)}</div>
                <div><b>NIP / NIM / NIK:</b> {selectedManuscript.nomor_identitas_penulis || '-'} · <b>WhatsApp:</b> {selectedManuscript.no_wa_penulis || '-'}</div>
                {selectedManuscript.anggota_penulis?.length > 0 && (
                  <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                    <b>Anggota Tim ({selectedManuscript.anggota_penulis.length} orang):</b>
                    <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                      {selectedManuscript.anggota_penulis.map((a, idx) => (
                        <li key={idx}>
                          {a.nama_anggota} ({a.kategori_anggota} · {getJurusanNama(a.id_jurusan)} · {a.nomor_identitas || '-'})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', fontSize: '12.5px', color: '#334155' }}>
                <b style={{ color: '#1e3a8a', display: 'block', marginBottom: '8px' }}>3. Berkas Naskah &amp; Dokumen Alur Penerbitan</b>
                <div style={{ display: 'grid', gap: '6px' }}>
                  {[
                    ['Naskah Mentah', selectedManuscript.file_naskah_mentah],
                    ['Template MoU Admin', selectedManuscript.file_mou_admin],
                    ['MoU Bertanda Tangan Penulis', selectedManuscript.file_mou_ttd],
                    ['Draft Layout', selectedManuscript.file_draft_layout],
                    ['Draft Cover', selectedManuscript.file_draft_cover],
                    ['Bukti Pembayaran', selectedManuscript.file_bukti_bayar]
                  ].map(([label, fname]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', padding: '6px 10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <span><b>{label}:</b> {fname || <span style={{ color: '#94a3b8' }}>Belum tersedia</span>}</span>
                      {fname && (
                        <button
                          type="button"
                          onClick={() => showToast(`Mengunduh berkas ${fname}...`)}
                          style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', padding: '2px 8px', borderRadius: '5px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}
                        >
                          Unduh
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '12px', fontSize: '12px', color: '#1e3a8a' }}>
                <b>4. Ringkasan Skrining AI:</b> Skor Fuzzy <b>{selectedManuscript.ai_skor_fuzzy ?? 90}/100</b> · Halaman: <b>{selectedManuscript.ai_jumlah_halaman || 148}</b> · Struktur: <b>{selectedManuscript.ai_skor_struktur ?? 100}%</b> · Kemiripan: <b>{selectedManuscript.ai_skor_kemiripan ?? 12.5}%</b>
                <p style={{ margin: '4px 0 0', color: '#334155' }}>{selectedManuscript.ai_catatan}</p>
              </div>
            </div>
            <div className="modal-ft">
              {selectedManuscript.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL && (
                <button
                  type="button"
                  className="btn-pri"
                  onClick={() => {
                    setDetailModalOpen(false);
                    setMouFileName(`MOU_Resmi_${selectedManuscript.kode_referensi}.pdf`);
                    setMouModalOpen(true);
                  }}
                >
                  ✓ Setujui &amp; Unggah MoU
                </button>
              )}
              <button type="button" className="btn-sec" onClick={() => setDetailModalOpen(false)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL AUDIT LOG RIWAYAT STATUS */}
      {auditModalOpen && selectedManuscript && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target.classList.contains('modal-overlay')) {
              setAuditModalOpen(false);
              setSelectedManuscript(null);
            }
          }}
        >
          <div className="modal-card">
            <div className="modal-hd">
              <div>
                <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '4px', display: 'inline-block', marginBottom: '4px' }}>
                  {selectedManuscript.kode_referensi}
                </span>
                <h3>Riwayat Audit Log Status Naskah</h3>
              </div>
              <button
                type="button"
                className="c-btn"
                onClick={() => {
                  setAuditModalOpen(false);
                  setSelectedManuscript(null);
                }}
              >
                ✕
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              <p style={{ marginBottom: '14px', color: '#0f172a' }}>
                <b>{selectedManuscript.judul}</b>
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {(selectedManuscript.riwayat_status_naskah || []).map((log, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      gap: '12px',
                      alignItems: 'flex-start',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '10px 14px'
                    }}
                  >
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: '#1e3a8a',
                        color: '#fff',
                        fontSize: '11px',
                        fontWeight: '700',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div style={{ flex: 1 }}>
                      <b style={{ fontSize: '12.5px', color: '#0f172a', display: 'block' }}>{log.status_baru}</b>
                      <small style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>
                        Oleh: {log.diubah_oleh} · {log.waktu}
                      </small>
                      {log.keterangan && (
                        <p style={{ fontSize: '12px', color: '#334155', margin: '4px 0 0' }}>{log.keterangan}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-ft">
              <button
                type="button"
                className="btn-sec"
                onClick={() => {
                  setAuditModalOpen(false);
                  setSelectedManuscript(null);
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
