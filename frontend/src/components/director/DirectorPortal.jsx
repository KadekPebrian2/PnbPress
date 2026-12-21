import React, { useState, useRef, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import { api } from '../../services/api';
import '../../styles/exec-portal.css';
import ProfileMenu from '../ProfileMenu';
import PnbEmblem from '../PnbEmblem';
import {
  JURUSAN_LIST,
  KATEGORI_PENULIS,
  STATUS_NASKAH
} from '../../data/masterData';
import { SvgBarChart, SvgDonutChart } from './DirectorCharts';

export default function DirectorPortal() {
  const { logout, showToast, setViewPublicLanding } = useAuth();
  const { manuscripts } = useManuscripts();

  const [activeTab, setActiveTab] = useState('dir');
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  // FR-15 Filters (berlaku di Dashboard Statistik & Rekapitulasi)
  const [jurusanFilter, setJurusanFilter] = useState('Semua');
  const [kategoriPenulisFilter, setKategoriPenulisFilter] = useState('Semua');
  const [tahunFilter, setTahunFilter] = useState('Semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const mainRef = useRef(null);

  const navItems = [
    { id: 'dir', label: 'Dashboard Eksekutif' },
    { id: 'pemeringkatan', label: 'Peringkat 8 Jurusan' },
    { id: 'laporan_rekap', label: 'Ekspor Laporan & Filter' },
    { id: 'buku_direktur', label: 'Data Buku Terbit' }
  ];

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  const getJurusanNama = (id) => JURUSAN_LIST.find((j) => j.id === Number(id))?.nama || 'Umum / Eksternal';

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

  // Basis data statistik yang mengikuti filter Jurusan & Rentang Waktu (FR-14 & FR-15)
  const statsSource = useMemo(() => {
    return (manuscripts || []).filter((m) => {
      const matchJurusan = jurusanFilter === 'Semua' || String(m.id_jurusan) === String(jurusanFilter);
      const refDate = (m.tanggal_terbit || m.created_at || '').substring(0, 10);
      const mYear = refDate.substring(0, 4);
      const matchTahun = tahunFilter === 'Semua' || mYear === tahunFilter;
      const matchFrom = !dateFrom || (refDate && refDate >= dateFrom);
      const matchTo = !dateTo || (refDate && refDate <= dateTo);
      return matchJurusan && matchTahun && matchFrom && matchTo;
    });
  }, [manuscripts, jurusanFilter, tahunFilter, dateFrom, dateTo]);

  // Real-time calculation based on PRD
  const publishedBooks = useMemo(() => {
    return statsSource.filter((m) => m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT || m.is_published);
  }, [statsSource]);

  const runningManuscripts = useMemo(() => {
    return statsSource.filter((m) => m.status !== STATUS_NASKAH.SELESAI_SIAP_TERBIT);
  }, [statsSource]);

  // Proportions for Donut Chart
  const authorTypePercentages = useMemo(() => {
    let dosen = 0, mahasiswa = 0, tendik = 0, umum = 0;
    statsSource.forEach((m) => {
      const k = m.kategori_penulis || 'dosen';
      if (k === 'dosen') dosen++;
      else if (k === 'mahasiswa') mahasiswa++;
      else if (k === 'tendik') tendik++;
      else umum++;
    });
    const total = dosen + mahasiswa + tendik + umum || 1;
    const pDosen = Math.round((dosen / total) * 100);
    const pMhs = Math.round((mahasiswa / total) * 100);
    const pUmum = Math.max(0, 100 - pDosen - pMhs);
    return [pDosen, pMhs, pUmum];
  }, [statsSource]);

  // Unique authors count (penulis terbit vs seluruh penulis aktif)
  const totalPenulisTerbitCount = useMemo(() => {
    const set = new Set();
    publishedBooks.forEach((m) => {
      set.add(m.nama_penulis_utama);
      (m.anggota_penulis || []).forEach((a) => set.add(a.nama_anggota));
    });
    return set.size;
  }, [publishedBooks]);

  const totalPenulisCount = useMemo(() => {
    const set = new Set();
    statsSource.forEach((m) => {
      set.add(m.nama_penulis_utama);
      (m.anggota_penulis || []).forEach((a) => set.add(a.nama_anggota));
    });
    return set.size;
  }, [statsSource]);

  const availableYears = useMemo(() => {
    const set = new Set(['2026', '2025', '2024']);
    manuscripts.forEach((m) => {
      const y = (m.tanggal_terbit || m.created_at || '').substring(0, 4);
      if (/^\d{4}$/.test(y)) set.add(y);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [manuscripts]);

  // Productivity Ranking per Department (FR-14, mengikuti filter rentang waktu & jurusan)
  const rankingJurusan = useMemo(() => {
    const sourceList = jurusanFilter === 'Semua'
      ? JURUSAN_LIST
      : JURUSAN_LIST.filter((j) => String(j.id) === String(jurusanFilter));
    return sourceList.map((jur) => {
      const jManuscripts = statsSource.filter((m) => Number(m.id_jurusan) === Number(jur.id));
      const jBukuTerbit = jManuscripts.filter((m) => m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT || m.is_published).length;
      const jBerjalan = jManuscripts.filter((m) => m.status !== STATUS_NASKAH.SELESAI_SIAP_TERBIT).length;

      const authorSet = new Set();
      jManuscripts.forEach((m) => {
        authorSet.add(m.nama_penulis_utama);
        (m.anggota_penulis || []).forEach((a) => {
          if (Number(a.id_jurusan) === Number(jur.id)) authorSet.add(a.nama_anggota);
        });
      });

      return {
        id: jur.id,
        kode: jur.kode,
        nama: jur.nama,
        totalBuku: jBukuTerbit,
        totalNaskah: jManuscripts.length,
        naskahBerjalan: jBerjalan,
        totalPenulis: authorSet.size,
        skorProduktivitas: jBukuTerbit * 20 + jBerjalan * 5 + authorSet.size * 10
      };
    }).sort((a, b) => b.skorProduktivitas - a.skorProduktivitas);
  }, [statsSource, jurusanFilter]);

  // Filtered list for Table (FR-15)
  const filteredData = useMemo(() => {
    return statsSource.filter((m) => {
      const matchKategori = kategoriPenulisFilter === 'Semua' || m.kategori_penulis === kategoriPenulisFilter;
      const matchSearch = !searchQuery ||
        m.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.nama_penulis_utama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.kode_referensi.toLowerCase().includes(searchQuery.toLowerCase());

      return matchKategori && matchSearch;
    });
  }, [statsSource, kategoriPenulisFilter, searchQuery]);
// Data tabel rekap penulis — otomatis mengikuti Filter Jurusan, Tahun Terbit, Dari Tanggal, dan Sampai Tanggal di atas
  const rekapPenulisRows = useMemo(() => {
    const rows = [];

    statsSource.forEach((m) => {
      const kodeRef = m.kode_referensi || '-';
      const judul = m.judul || '-';

      if (m.nama_penulis_utama) {
        rows.push({
          kode_referensi: kodeRef,
          judul,
          peran: 'Penulis Utama',
          nama_penulis: m.nama_penulis_utama,
          kategori_penulis: m.kategori_penulis || '-'
        });
      }

      (m.anggota_penulis || []).forEach((a) => {
        if (!a?.nama_anggota) return;
        rows.push({
          kode_referensi: kodeRef,
          judul,
          peran: 'Anggota Penulis',
          nama_penulis: a.nama_anggota,
          kategori_penulis: a.kategori_penulis || a.kategori_anggota || a.kategori || '-'
        });
      });
    });

    return rows;
  }, [statsSource]);

  // Export Excel (.xlsx) Multi-Sheet langsung dari Database Backend (FR-15)
  const handleExportExcel = async (includeKategori = false) => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const params = {
        id_jurusan: jurusanFilter !== 'Semua' ? jurusanFilter : undefined,
        tahun: tahunFilter !== 'Semua' ? tahunFilter : undefined,
        ...(includeKategori && kategoriPenulisFilter !== 'Semua'
          ? { kategori_penulis: kategoriPenulisFilter }
          : {}),
      };
      await api.downloadDirectorReport('xlsx', params);
      showToast('File Excel (.xlsx) lengkap dari database berhasil diunduh!');
    } catch (err) {
      showToast(`Gagal mengekspor Excel: ${err.message}`);
    } finally {
      setIsExportingExcel(false);
    }
  };

  // Export PDF (FR-15)
  const handleExportPDF = () => {
    window.print();
    showToast('Menyiapkan format cetak PDF...');
  };

  return (
    <div className="exec-shell">
      {/* SIDEBAR */}
      <aside>
        <div className="br" style={{ justifyContent: 'center' }}>
          <PnbEmblem height={62} className="pnb-logo-sq" />
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '10px' }}>
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`m ${activeTab === item.id ? 'cur' : ''}`}
              onClick={() => switchTab(item.id)}
            >
              <i style={{ display: 'inline-flex', alignItems: 'center' }}>
                {item.id === 'dir' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>}
                {item.id === 'pemeringkatan' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>}
                {item.id === 'laporan_rekap' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>}
                {item.id === 'buku_direktur' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
              </i>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.1)', position: 'relative' }}>
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setProfileOpen((o) => !o)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.16)',
              color: '#fff',
              padding: '8px 10px',
              borderRadius: '12px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: '600',
              textAlign: 'left'
            }}
          >
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#0c1a52', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: '11px', flexShrink: 0 }}>
              DIR
            </div>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>Direktur PNB</span>
            <small style={{ opacity: 0.75, flexShrink: 0 }}>▲</small>
          </button>
          <ProfileMenu open={profileOpen} onClose={() => setProfileOpen(false)} placement="bottom-left" />
        </div>
      </aside>

      {/* TOPBAR */}
      <header className="exec-tb pnb-topbar" style={{ gridColumn: 2 }}>
        <div className="pnb-tb-left">
          <span className="pnb-tb-accent" aria-hidden="true" />
          <div className="pnb-tb-text">
            <b>{navItems.find((n) => n.id === activeTab)?.label}</b>
            <small>Dashboard Statistik Pimpinan Politeknik Negeri Bali</small>
          </div>
        </div>

        <div className="pnb-tb-right">
          <span className="pnb-role-chip">
            <span className="pnb-role-dot" />
            Direktur PNB
          </span>
          <button type="button" className="pnb-pub-pill" onClick={() => setViewPublicLanding(true)}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            <span>Katalog Publik</span>
            <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main ref={mainRef} style={{ gridColumn: 2, overflowY: 'auto', padding: '24px', background: '#f8fafc' }}>
        {/* TAB 1: DASHBOARD EKSEKUTIF (FR-14 & FR-15 LIVE FILTER) */}
        {activeTab === 'dir' && (
          <div>
            {/* FILTER BAR DASHBOARD STATISTIK (FR-15) */}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 18px', marginBottom: '20px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}>
              <div style={{ minWidth: '200px', flex: 1 }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Filter Jurusan:</label>
                <select
                  value={jurusanFilter}
                  onChange={(e) => setJurusanFilter(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                >
                  <option value="Semua">Semua Jurusan &amp; Umum</option>
                  {JURUSAN_LIST.map((j) => (
                    <option key={j.id} value={j.id}>{j.nama} ({j.kode})</option>
                  ))}
                </select>
              </div>
              <div style={{ minWidth: '140px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Tahun Terbit:</label>
                <select
                  value={tahunFilter}
                  onChange={(e) => setTahunFilter(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                >
                  <option value="Semua">Semua Tahun</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>Tahun {yr}</option>
                  ))}
                </select>
              </div>
              <div style={{ minWidth: '140px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Dari Tanggal:</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  style={{ width: '100%', padding: '6px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
              </div>
              <div style={{ minWidth: '140px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Sampai Tanggal:</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  style={{ width: '100%', padding: '6px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
              </div>
              {(jurusanFilter !== 'Semua' || tahunFilter !== 'Semua' || dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setJurusanFilter('Semua');
                    setTahunFilter('Semua');
                    setDateFrom('');
                    setDateTo('');
                  }}
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', padding: '7px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Reset Filter
                </button>
              )}
            </div>

            {/* KPI METRIC CARDS (FR-14) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '18px', marginBottom: '24px' }}>
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#eff6ff', color: '#1e3a8a', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <small style={{ fontSize: '11.5px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Total Penulis Terbit</small>
                  <b style={{ fontSize: '26px', color: '#0f172a', lineHeight: 1.1, display: 'block' }}>{totalPenulisTerbitCount}</b>
                  <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', display: 'block', marginTop: '4px' }}>Dari {totalPenulisCount} Penulis Aktif</span>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f0fdf4', color: '#16a34a', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <small style={{ fontSize: '11.5px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Total Buku Terbit</small>
                  <b style={{ fontSize: '26px', color: '#0f172a', lineHeight: 1.1, display: 'block' }}>{publishedBooks.length}</b>
                  <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', display: 'block', marginTop: '4px' }}>Ber-ISBN / Siap Beli</span>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fefce8', color: '#ca8a04', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <small style={{ fontSize: '11.5px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Total Naskah Berjalan</small>
                  <b style={{ fontSize: '26px', color: '#0f172a', lineHeight: 1.1, display: 'block' }}>{runningManuscripts.length}</b>
                  <span style={{ fontSize: '11px', color: '#ca8a04', fontWeight: '600', display: 'block', marginTop: '4px' }}>Dalam Alur 8 Tahap</span>
                </div>
              </div>

              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#faf5ff', color: '#9333ea', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <small style={{ fontSize: '11.5px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Jurusan Terproduktif</small>
                  <b style={{ fontSize: '18px', color: '#0f172a', lineHeight: 1.2, display: 'block' }}>{rankingJurusan[0]?.nama || 'Teknologi Informasi'}</b>
                  <span style={{ fontSize: '11px', color: '#9333ea', fontWeight: '600', display: 'block', marginTop: '4px' }}>Peringkat #1 PNB</span>
                </div>
              </div>
            </div>

            {/* CHARTS ROW */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginBottom: '24px' }}>
              {/* BAR CHART PRODUKTIVITAS JURUSAN */}
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <div>
                    <b style={{ fontSize: '14.5px', color: '#0f172a' }}>Perbandingan Produktivitas Buku Terbit per Jurusan</b>
                    <small style={{ display: 'block', color: '#64748b' }}>Data akreditasi 8 Jurusan Politeknik Negeri Bali</small>
                  </div>
                  <button onClick={() => switchTab('pemeringkatan')} style={{ background: 'none', border: 0, color: '#1e3a8a', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                    Detail Tabel →
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {rankingJurusan.map((j) => (
                    <div key={j.id} style={{ display: 'grid', gridTemplateColumns: '140px 1fr 50px', alignItems: 'center', gap: '12px', fontSize: '12px' }}>
                      <span style={{ color: '#334155', fontWeight: '500' }}>{j.nama}</span>
                      <div style={{ height: '14px', background: '#f1f5f9', borderRadius: '8px', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.max(12, (j.totalBuku / (publishedBooks.length || 1)) * 100)}%`,
                            background: j.id === 1 ? '#1e3a8a' : j.id === 3 ? '#2563eb' : '#3b82f6',
                            borderRadius: '8px'
                          }}
                        />
                      </div>
                      <b style={{ textAlign: 'right', color: '#0f172a' }}>{j.totalBuku} Buku</b>
                    </div>
                  ))}
                </div>
              </div>

              {/* DONUT PROPORSI KATEGORI */}
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <b style={{ fontSize: '14.5px', color: '#0f172a' }}>Proporsi Status Penulis</b>
                  <small style={{ display: 'block', color: '#64748b', marginBottom: '14px' }}>Distribusi asal naskah</small>
                  <SvgDonutChart percentages={authorTypePercentages} />
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '12px', borderTop: '1px solid #f1f5f9', paddingTop: '8px' }}>
                  Proporsi aktual: Dosen ({authorTypePercentages[0]}%), Mahasiswa ({authorTypePercentages[1]}%), Tendik &amp; Umum ({authorTypePercentages[2]}%).
                </div>
              </div>
            </div>

            {/* QUICK ACTIONS ROW */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <b style={{ fontSize: '14px', color: '#0f172a' }}>Unduh Rekapitulasi Eksekutif untuk Rapat Pimpinan</b>
                <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>Ekspor seluruh data naskah, rekap jurusan, dan daftar penulis dari database ke Excel multi-sheet.</p>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => handleExportExcel(false)}
                  disabled={isExportingExcel}
                  style={{
                    background: '#10b981',
                    color: '#fff',
                    border: 0,
                    padding: '8px 16px',
                    borderRadius: '7px',
                    fontSize: '12.5px',
                    fontWeight: '600',
                    cursor: isExportingExcel ? 'not-allowed' : 'pointer',
                    opacity: isExportingExcel ? 0.65 : 1
                  }}
                >
                  {isExportingExcel ? 'Menyiapkan Excel...' : 'Ekspor Excel (.xlsx)'}
                </button>
                <button
                  type="button"
                  onClick={handleExportPDF}
                  style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '8px 16px', borderRadius: '7px', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Cetak Laporan PDF
                </button>
              </div>
            </div>
            {/* REKAP DAFTAR PENULIS UTAMA & ANGGOTA PENULIS */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px 22px', marginTop: '20px' }}>
              <div style={{ marginBottom: '14px' }}>
                <b style={{ fontSize: '14.5px', color: '#0f172a', display: 'block', letterSpacing: '0.2px' }}>
                  DAFTAR PENULIS UTAMA & ANGGOTA PENULIS
                </b>
                <small style={{ color: '#64748b' }}>
                  Rekap penulis per naskah mengikuti Filter Jurusan, Tahun Terbit, dan rentang tanggal di bagian atas.
                </small>
              </div>

              {/* TABEL 6 KOLOM MENIRU SHEET EXCEL */}
              <div style={{ overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#1e3a8a' }}>
                      <th style={{ padding: '10px 12px', width: '52px', textAlign: 'center', color: '#ffffff', background: '#1e3a8a' }}>No</th>
                      <th style={{ padding: '10px 12px', width: '140px', whiteSpace: 'nowrap', color: '#ffffff', background: '#1e3a8a' }}>Kode Referensi</th>
                      <th style={{ padding: '10px 12px', color: '#ffffff', background: '#1e3a8a' }}>Judul Naskah</th>
                      <th style={{ padding: '10px 12px', width: '145px', whiteSpace: 'nowrap', color: '#ffffff', background: '#1e3a8a' }}>Peran</th>
                      <th style={{ padding: '10px 12px', color: '#ffffff', background: '#1e3a8a' }}>Nama Penulis</th>
                      <th style={{ padding: '10px 12px', width: '140px', whiteSpace: 'nowrap', color: '#ffffff', background: '#1e3a8a' }}>Kategori Penulis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rekapPenulisRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ padding: '22px', textAlign: 'center', color: '#64748b' }}>
                          Tidak ada data penulis sesuai filter yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      rekapPenulisRows.map((row, idx) => (
                        <tr
                          key={`${row.kode_referensi}-${row.peran}-${row.nama_penulis}-${idx}`}
                          style={{
                            borderBottom: '1px solid #e2e8f0',
                            background: idx % 2 === 0 ? '#ffffff' : '#f8fafc'
                          }}
                        >
                          <td style={{ padding: '10px 12px', textAlign: 'center', color: '#334155' }}>{idx + 1}</td>
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', color: '#0f172a', fontWeight: '500' }}>{row.kode_referensi}</td>
                          <td style={{ padding: '10px 12px', color: '#0f172a' }}>{row.judul}</td>
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '11.5px',
                              fontWeight: '600',
                              background: row.peran === 'Penulis Utama' ? '#dbeafe' : '#dcfce7',
                              color: row.peran === 'Penulis Utama' ? '#1e40af' : '#166534'
                            }}>
                              {row.peran}
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px', color: '#0f172a' }}>{row.nama_penulis}</td>
                          <td style={{ padding: '10px 12px', color: '#334155', textTransform: 'capitalize' }}>{row.kategori_penulis}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PERINGKAT 8 JURUSAN (FR-14) */}
        {activeTab === 'pemeringkatan' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Pemeringkatan Produktivitas Penerbitan 8 Jurusan</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Sesuai FR-14: Perbandingan jumlah penulis dan jumlah buku dari Jurusan Teknologi Informasi, Teknik Elektro, Teknik Mesin, Teknik Sipil, Akuntansi, Administrasi Bisnis, Pariwisata, dan Umum/Eksternal untuk evaluasi kinerja &amp; akreditasi institusi.
              </p>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '10px 12px' }}>Peringkat</th>
                    <th style={{ padding: '10px 12px' }}>Nama Jurusan</th>
                    <th style={{ padding: '10px 12px' }}>Total Penulis</th>
                    <th style={{ padding: '10px 12px' }}>Buku Terbit Resmi</th>
                    <th style={{ padding: '10px 12px' }}>Naskah Berjalan</th>
                    <th style={{ padding: '10px 12px' }}>Total Pengajuan</th>
                    <th style={{ padding: '10px 12px' }}>Status Akreditasi</th>
                  </tr>
                </thead>
                <tbody>
                  {rankingJurusan.map((j, idx) => (
                    <tr key={j.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          display: 'inline-grid',
                          placeItems: 'center',
                          width: '26px',
                          height: '26px',
                          borderRadius: '50%',
                          background: idx === 0 ? '#fbc02d' : idx === 1 ? '#cbd5e1' : idx === 2 ? '#b45309' : '#f1f5f9',
                          color: idx < 3 ? '#0c1a52' : '#64748b',
                          fontWeight: '700',
                          fontSize: '11px'
                        }}>
                          {idx + 1}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <b style={{ color: '#0f172a' }}>{j.nama}</b>
                        <small style={{ display: 'block', color: '#64748b' }}>Kode: {j.kode}</small>
                      </td>
                      <td style={{ padding: '12px' }}><b>{j.totalPenulis}</b> Orang</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{ background: '#dcfce7', color: '#166534', padding: '3px 8px', borderRadius: '6px', fontWeight: '700' }}>
                          {j.totalBuku} Judul
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>{j.naskahBerjalan} Tahap</td>
                      <td style={{ padding: '12px', fontWeight: '600' }}>{j.totalNaskah} Naskah</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{ color: j.totalBuku >= 1 ? '#16a34a' : '#d97706', fontSize: '11.5px', fontWeight: '600' }}>
                          {j.totalBuku >= 1 ? 'Memenuhi Indikator Vokasi' : 'Perlu Ditingkatkan'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: FILTER & EKSPOR LAPORAN (FR-15) */}
        {activeTab === 'laporan_rekap' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Rekapitulasi Laporan &amp; Filter Multidimensi</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Sesuai FR-15: Filter data penerbitan berdasarkan Jurusan, Status Penulis, dan Tahun/Periode Terbit dengan tombol ekspor langsung ke Excel (.xlsx) dan PDF.
              </p>
            </div>

            {/* FILTER CONTROLS */}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', marginBottom: '20px' }}>
              <b style={{ fontSize: '13px', color: '#0f172a', display: 'block', marginBottom: '12px' }}>Parameter Filter Laporan:</b>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Filter Jurusan PNB:</label>
                  <select
                    value={jurusanFilter}
                    onChange={(e) => setJurusanFilter(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                  >
                    <option value="Semua">Semua Jurusan</option>
                    {JURUSAN_LIST.map((j) => (
                      <option key={j.id} value={j.id}>{j.nama}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Status Penulis:</label>
                  <select
                    value={kategoriPenulisFilter}
                    onChange={(e) => setKategoriPenulisFilter(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                  >
                    <option value="Semua">Semua Status Penulis</option>
                    {KATEGORI_PENULIS.map((kp) => (
                      <option key={kp.id} value={kp.id}>{kp.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Tahun / Periode Terbit:</label>
                  <select
                    value={tahunFilter}
                    onChange={(e) => setTahunFilter(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                  >
                    <option value="Semua">Semua Tahun</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>Tahun {yr}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Menampilkan <b>{filteredData.length}</b> naskah / buku sesuai filter
                </span>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => handleExportExcel(true)}
                    disabled={isExportingExcel}
                    style={{
                      background: '#10b981',
                      color: '#fff',
                      border: 0,
                      padding: '7px 16px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: isExportingExcel ? 'not-allowed' : 'pointer',
                      opacity: isExportingExcel ? 0.65 : 1
                    }}
                  >
                    {isExportingExcel ? 'Menyiapkan Excel...' : 'Ekspor ke Excel (.xlsx)'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPDF}
                    style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '7px 16px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                  >
                    Ekspor / Cetak PDF
                  </button>
                </div>
              </div>
            </div>

            {/* FILTERED RESULTS TABLE */}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Kode Ref</th>
                    <th style={{ padding: '8px 10px' }}>Judul Naskah</th>
                    <th style={{ padding: '8px 10px' }}>Jurusan</th>
                    <th style={{ padding: '8px 10px' }}>Penulis</th>
                    <th style={{ padding: '8px 10px' }}>Kategori</th>
                    <th style={{ padding: '8px 10px' }}>Status Alur</th>
                    <th style={{ padding: '8px 10px' }}>ISBN</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredData.map((m) => (
                    <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px', fontWeight: '700', color: '#1e3a8a' }}>{m.kode_referensi}</td>
                      <td style={{ padding: '10px', maxWidth: '280px' }}>
                        <b>{m.judul}</b>
                      </td>
                      <td style={{ padding: '10px' }}>{getJurusanNama(m.id_jurusan)}</td>
                      <td style={{ padding: '10px' }}>
                        {m.nama_penulis_utama}
                        <small style={{ display: 'block', color: '#64748b' }}>({m.kategori_penulis})</small>
                      </td>
                      <td style={{ padding: '10px' }}>{m.kategori_buku}</td>
                      <td style={{ padding: '10px' }}>
                        <span className={`status-pill ${getStatusBadge(m.status)}`}>
                          {m.status}
                        </span>
                      </td>
                      <td style={{ padding: '10px', fontFamily: 'monospace' }}>{m.isbn || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: DATA BUKU TERBIT */}
        {activeTab === 'buku_direktur' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Katalog Terbitan Resmi PNB Press</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>Buku yang telah menyelesaikan seluruh siklus penerbitan dan tayang di katalog publik.</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '18px' }}>
              {publishedBooks.map((m) => (
                <div key={m.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  <img
                    src={m.file_cover_final || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400'}
                    alt={m.judul}
                    style={{ width: '100%', height: '150px', objectFit: 'cover' }}
                  />
                  <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <small style={{ color: '#1e3a8a', fontWeight: '700', fontSize: '10.5px' }}>{m.kategori_buku} · {getJurusanNama(m.id_jurusan)}</small>
                    <h4 style={{ fontSize: '14px', color: '#0f172a', margin: '4px 0 6px' }}>{m.judul}</h4>
                    <p style={{ fontSize: '11.5px', color: '#64748b', margin: 0 }}>Penulis: {m.nama_penulis_utama}</p>

                    <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#334155' }}>
                        {m.isbn || 'Pra-ISBN'}
                      </span>
                      <b style={{ fontSize: '12.5px', color: '#16a34a' }}>
                        Rp {(m.harga || 85000).toLocaleString('id-ID')}
                      </b>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}