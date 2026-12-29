import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import { api } from '../../services/api';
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
    loading,
    submitManuscript,
    reuploadInitialNaskah,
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
  const [namaPenulisUtama, setNamaPenulisUtama] = useState(currentUser?.name || '');
  const [nipPenulis, setNipPenulis] = useState('');
  const [noWaPenulis, setNoWaPenulis] = useState('');
  const [kategoriPenulis, setKategoriPenulis] = useState('dosen');
  const [jurusanPenulis, setJurusanPenulis] = useState(1);
  const [tipePenulis, setTipePenulis] = useState('tunggal'); // 'tunggal' | 'tim'
  const [anggotaTim, setAnggotaTim] = useState([]);
  const [naskahFile, setNaskahFile] = useState(null);
  const [estimasiHalaman, setEstimasiHalaman] = useState(150);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiProcessingModal, setAiProcessingModal] = useState(null);

  useEffect(() => {
    if (currentUser?.name) {
      setNamaPenulisUtama(currentUser.name);
    }
  }, [currentUser]);

  // Modal / Aksi State
  const [activeDetailNaskah, setActiveDetailNaskah] = useState(null);
  const [revisiModalOpen, setRevisiModalOpen] = useState(false);
  const [catatanRevisiText, setCatatanRevisiText] = useState('');
  const [mouUploadModalOpen, setMouUploadModalOpen] = useState(false);
  const [selectedMouFile, setSelectedMouFile] = useState(null);
  const [selectedMouPaymentFile, setSelectedMouPaymentFile] = useState(null);
  const [senderBankNote, setSenderBankNote] = useState('');
  const [mouFilter, setMouFilter] = useState('all');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedPaymentFile, setSelectedPaymentFile] = useState(null);
  const [previewDraftModal, setPreviewDraftModal] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [reuploadModalOpen, setReuploadModalOpen] = useState(false);
  const [selectedReuploadFile, setSelectedReuploadFile] = useState(null);

  const mainRef = useRef(null);

  useEffect(() => {
    if (activeDetailNaskah) {
      const updated = manuscripts.find((item) => item.id === activeDetailNaskah.id);
      if (updated) setActiveDetailNaskah(updated);
    }
  }, [manuscripts]);

  const navItems = [
    ['dashboard', 'Dashboard'],
    ['naskah', 'Naskah Saya'],
    ['pengajuan', 'Pengajuan Baru'],
    ['mou', 'Dokumen MoU'],
    ['draft', 'Tinjauan Draft'],
    ['katalog', 'Buku Terbit'],
    ['bantuan', 'Panduan & FAQ']
  ];

  const go = (tabId) => {
    setActiveTab(tabId);
    setDrawerOpen(false);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  // Co-Author Handlers
  const handleTipePenulisChange = (val) => {
    setTipePenulis(val);
    if (val === 'tim' && anggotaTim.length === 0) {
      setAnggotaTim([
        {
          nama_anggota: '',
          id_jurusan: 1,
          kategori_anggota: 'dosen',
          nomor_identitas: ''
        }
      ]);
    }
  };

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

  // Helper buka dokumen privat melalui Signed URL backend
  const handleOpenPrivateDoc = async (folder, filename, naskahId, fallbackLabel) => {
    if (!filename) {
      showToast(`Dokumen ${fallbackLabel} belum tersedia.`);
      return;
    }
    const folderMap = {
      mou_admin: 'mou',
      mou_ttd: 'mou',
      draft_layout: 'draft',
      draft_cover: 'draft',
    };
    const normalizedFolder = folderMap[folder] || folder;
    try {
      const cleanName = filename.split('/').pop();
      const res = await api.getSignedUrl(normalizedFolder, cleanName, naskahId);
      const targetUrl = res?.signed_url || res?.url;
      if (targetUrl) {
        const fullUrl = targetUrl.startsWith('http')
          ? targetUrl
          : `${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1').replace('/api/v1', '')}${targetUrl}`;
        const link = document.createElement('a');
        link.href = fullUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = cleanName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }
    } catch (err) {
      showToast(err.message || `Gagal mengunduh ${fallbackLabel}.`);
      return;
    }
    showToast(`Membuka berkas: ${filename}`);
  };

  const validateUploadFile = (file, allowedExts, maxMb, label) => {
    if (!file) {
      showToast(`Pilih berkas ${label} terlebih dahulu.`);
      return false;
    }
    const ext = `.${(file.name.split('.').pop() || '').toLowerCase()}`;
    if (!allowedExts.includes(ext)) {
      showToast(`Format berkas ${label} tidak valid. Gunakan: ${allowedExts.join(', ')}`);
      return false;
    }
    if (file.size > maxMb * 1024 * 1024) {
      showToast(`Ukuran berkas ${label} melebihi batas maksimal ${maxMb} MB.`);
      return false;
    }
    return true;
  };

  const modalCloseBtnStyle = {
    display: 'inline-grid',
    placeItems: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    background: '#f1f5f9',
    border: '1px solid #e2e8f0',
    color: '#334155',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    flexShrink: 0,
  };

  // 1. Handler Submit Naskah Baru (FR-03)
  const handleSubmitNaskah = async (e) => {
    e.preventDefault();
    if (!judul.trim() || !deskripsi.trim()) {
      showToast('Mohon lengkapi judul dan deskripsi naskah.');
      return;
    }
    if (!validateUploadFile(naskahFile, ['.pdf', '.docx'], 50, 'Naskah')) {
      return;
    }
    if (tipePenulis === 'tim') {
      if (anggotaTim.length === 0) {
        showToast('Tambahkan minimal 1 anggota penulis untuk skema Tim / Co-Author.');
        return;
      }
      const incompleteMember = anggotaTim.find(
        (ang) => !ang.nama_anggota.trim() || !ang.nomor_identitas.trim()
      );
      if (incompleteMember) {
        showToast('Mohon lengkapi nama dan nomor identitas seluruh anggota tim penulis.');
        return;
      }
    }

    setIsSubmitting(true);
    setAiProcessingModal({
      step: 1,
      text: 'Mengunggah naskah dan memproses berkas ke sistem...'
    });

    try {
      const formattedMembers =
        tipePenulis === 'tim'
          ? anggotaTim.map((ang, idx) => ({
              nama_anggota: ang.nama_anggota.trim(),
              id_jurusan: Number(ang.id_jurusan) || 1,
              kategori_anggota: ang.kategori_anggota || 'dosen',
              nomor_identitas: ang.nomor_identitas.trim(),
              urutan_penulis: idx + 2
            }))
          : [];

      const result = await submitManuscript({
        judul: judul.trim(),
        deskripsi: deskripsi.trim(),
        kategori_buku: kategoriBuku,
        nama_penulis: namaPenulisUtama,
        id_jurusan: jurusanPenulis,
        kategori_penulis: kategoriPenulis,
        nomor_identitas_penulis: nipPenulis.trim() || '-',
        no_wa_penulis: noWaPenulis.trim() || '-',
        tipe_penulis: tipePenulis,
        anggota_penulis: formattedMembers,
        file: naskahFile,
        file_naskah: naskahFile,
        halamanEstimasi: estimasiHalaman
      });

      setJudul('');
      setDeskripsi('');
      setTipePenulis('tunggal');
      setAnggotaTim([]);
      setNaskahFile(null);
      if (result) setActiveDetailNaskah(result);
      setActiveTab('naskah');
    } catch (err) {
      showToast(err.message || 'Gagal mengajukan naskah ke server.');
    } finally {
      setIsSubmitting(false);
      setAiProcessingModal(null);
    }
  };

  // Handler Unggah MoU Bertanda Tangan + Bukti Transfer (+ Catatan Rekening Opsional)
  const handleConfirmUploadMou = async (e) => {
    e.preventDefault();
    if (!activeDetailNaskah || !validateUploadFile(selectedMouFile, ['.pdf'], 10, 'MoU Bertanda Tangan')) {
      return;
    }
    const mustIncludePayment = !activeDetailNaskah.file_bukti_bayar || Boolean(selectedMouPaymentFile);
    if (
      mustIncludePayment &&
      !validateUploadFile(selectedMouPaymentFile, ['.pdf', '.jpg', '.jpeg', '.png'], 10, 'Bukti Transfer')
    ) {
      return;
    }
    setActionLoading(true);
    try {
      await uploadSignedMou(
        activeDetailNaskah.id,
        selectedMouFile,
        selectedMouPaymentFile,
        senderBankNote.trim()
      );
      setMouUploadModalOpen(false);
      setSelectedMouFile(null);
      setSelectedMouPaymentFile(null);
      setSenderBankNote('');
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah dokumen MoU / bukti bayar.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handler Unggah Ulang Naskah Perbaikan Awal (setelah catatan Admin)
  const handleConfirmReuploadInitial = async (e) => {
    e.preventDefault();
    if (!activeDetailNaskah || !validateUploadFile(selectedReuploadFile, ['.pdf', '.docx'], 50, 'Naskah Perbaikan')) {
      return;
    }
    setActionLoading(true);
    try {
      await reuploadInitialNaskah(activeDetailNaskah.id, selectedReuploadFile);
      setReuploadModalOpen(false);
      setSelectedReuploadFile(null);
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah ulang naskah perbaikan.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handler Ajukan Revisi Draft
  const handleConfirmRevisi = async (e) => {
    e.preventDefault();
    if (!activeDetailNaskah || !catatanRevisiText.trim()) {
      showToast('Tuliskan catatan revisi terlebih dahulu.');
      return;
    }
    setActionLoading(true);
    try {
      await submitRevisionNotes(activeDetailNaskah.id, catatanRevisiText.trim());
      setRevisiModalOpen(false);
      setCatatanRevisiText('');
    } catch (err) {
      showToast(err.message || 'Gagal mengirim catatan revisi.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handler Unggah Bukti Pembayaran
  const handleConfirmUploadPayment = async (e) => {
    e.preventDefault();
    if (!activeDetailNaskah || !validateUploadFile(selectedPaymentFile, ['.pdf', '.jpg', '.jpeg', '.png'], 10, 'Bukti Transfer')) {
      return;
    }
    setActionLoading(true);
    try {
      await uploadPaymentReceipt(activeDetailNaskah.id, selectedPaymentFile);
      setPaymentModalOpen(false);
      setSelectedPaymentFile(null);
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setActionLoading(false);
    }
  };

  // Filter manuscripts for this author
  const authorManuscripts = manuscripts;
  const filteredManuscripts = authorManuscripts.filter((m) => {
    const matchStatus = statusFilter === 'Semua' || m.status === statusFilter;
    const matchQuery =
      !searchQuery ||
      (m.judul || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.kode_referensi || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchQuery;
  });

  const getJurusanNama = (id) => JURUSAN_LIST.find((j) => j.id === Number(id))?.nama || 'Umum';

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

  const totalCount = authorManuscripts.length;
  const publishedCount = authorManuscripts.filter((m) => m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT).length;
  const inProgressCount = totalCount - publishedCount;
  const needFeedbackCount = authorManuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS).length;

  const mouManuscripts = authorManuscripts.filter((m) => {
    if (mouFilter === 'download') return m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS && Boolean(m.file_mou_admin);
    if (mouFilter === 'upload') return m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS;
    if (mouFilter === 'done') return Boolean(m.file_mou_ttd);
    return (
      m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS ||
      Boolean(m.file_mou_admin) ||
      Boolean(m.file_mou_ttd)
    );
  });

  const draftManuscripts = authorManuscripts.filter(
    (m) =>
      m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS ||
      m.status === STATUS_NASKAH.REVISI_DRAFT ||
      Boolean(m.file_draft_layout) ||
      Boolean(m.file_draft_cover)
  );

  const paymentManuscripts = authorManuscripts.filter(
    (m) =>
      m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI ||
      m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN ||
      m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT ||
      Boolean(m.file_bukti_bayar)
  );

  const publishedManuscripts = authorManuscripts.filter(
    (m) => m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT || m.is_published
  );

  return (
    <div className="author-shell">
      {/* SIDEBAR */}
      <aside className={`as ${drawerOpen ? 'open' : ''}`}>
        <div className="as-hd" style={{ justifyContent: 'center', position: 'relative' }}>
          <div
            className="br-wrap"
            onClick={() => setViewPublicLanding(true)}
            title="Ke Website Publik"
            style={{ cursor: 'pointer', justifyContent: 'center', width: '100%' }}
          >
            <PnbEmblem height={62} className="pnb-logo-sq" />
          </div>
          <button className="c-btn" onClick={() => setDrawerOpen(false)} aria-label="Tutup menu" style={{ position: 'absolute', right: '14px' }}>✕</button>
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

        <div style={{ marginTop: 'auto', padding: '12px 14px', borderTop: '1px solid rgba(255,255,255,0.1)', position: 'relative' }}>
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setProfileOpen((o) => !o)}
            aria-haspopup="true"
            aria-expanded={profileOpen}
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
            <div className="av-sm" style={{ flexShrink: 0 }}>{currentUser?.avatar || 'PN'}</div>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
              {currentUser?.name || 'Penulis PNB Press'}
            </span>
            <small style={{ opacity: 0.75, flexShrink: 0 }}>▲</small>
          </button>
          <ProfileMenu open={profileOpen} onClose={() => setProfileOpen(false)} placement="bottom-left" />
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <div className="main-wrap" ref={mainRef}>
        {/* TOPBAR */}
        <header className="topbar pnb-topbar">
          <div className="pnb-tb-left">
            <button className="ham-btn" onClick={() => setDrawerOpen(true)} aria-label="Buka navigasi">☰</button>
            <span className="pnb-tb-accent" aria-hidden="true" />
            <div className="pnb-tb-text">
              <h2>{navItems.find((n) => n[0] === activeTab)?.[1] || 'Author Portal'}</h2>
              <small>Sistem Informasi Penerbitan Buku &amp; Katalog Digital</small>
            </div>
          </div>

          <div className="pnb-tb-right">
            <span className="pnb-role-chip">
              <span className="pnb-role-dot" />
              Portal Penulis
            </span>
            <button className="pnb-pub-pill" onClick={() => setViewPublicLanding(true)}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              <span>Katalog Publik</span>
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </header>

        {/* CONTENT PANELS */}
        <div className="content-pane">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="tab-pane">
              <div className="hero-banner">
                <div className="hb-text">
                  <h1>Selamat Datang, {currentUser?.name || 'Penulis PNB Press'}!</h1>
                  <p>
                    Portal Pengajuan Naskah &amp; Penerbitan Buku Resmi Politeknik Negeri Bali.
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
                    <h3>Naskah Terkini & Status 8 Tahapan</h3>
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
                        <th>Status Alur</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                            Memuat data naskah dari database...
                          </td>
                        </tr>
                      ) : manuscripts.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                            Belum ada naskah terdaftar untuk akun ini. Klik <b>+ Ajukan Naskah Baru</b> untuk mulai mengirim naskah.
                          </td>
                        </tr>
                      ) : (
                        manuscripts.slice(0, 4).map((m) => (
                          <tr key={m.id}>
                            <td><b>{m.kode_referensi}</b></td>
                            <td style={{ maxWidth: '300px' }}>
                              <div className="tbl-title">{m.judul}</div>
                              <small className="tbl-sub">
                                {getJurusanNama(m.id_jurusan)} · {m.tipe_penulis === 'tim' ? `Tim (${(m.anggota_penulis?.length || 0) + 1} Penulis)` : 'Penulis Tunggal'}
                              </small>
                              {m.catatan_penolakan && (
                                <div style={{ marginTop: '4px', fontSize: '11.5px', color: '#dc2626', fontWeight: 600 }}>
                                  ⚠ Ada catatan perbaikan dari Admin
                                </div>
                              )}
                            </td>
                            <td><span className="tbl-cat">{m.kategori_buku}</span></td>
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
                        ))
                      )}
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
                  <h2>Daftar Naskah & Pelacakan Status</h2>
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
                        <small>
                          <b>Penulis Bersama:</b> {m.nama_penulis_utama},{' '}
                          {m.anggota_penulis.map((a) => a.nama_anggota).join(', ')}
                        </small>
                      </div>
                    )}

                    {/* Catatan Perbaikan Berkas Awal dari Admin */}
                    {m.catatan_penolakan && (
                      <div
                        style={{
                          margin: '10px 0 12px',
                          padding: '12px 14px',
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          borderLeft: '4px solid #dc2626',
                          borderRadius: '8px',
                          fontSize: '13px',
                          color: '#991b1b'
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: '4px' }}>
                          ⚠ Permintaan Perbaikan Berkas Awal dari Admin PNB Press:
                        </div>
                        <div style={{ color: '#7f1d1d', lineHeight: 1.5 }}>{m.catatan_penolakan}</div>
                      </div>
                    )}

                    {/* Progress Tracker (Alur Penerbitan PRD) */}
                    <div className="mc-stepper">
                      {STATUS_STEPS.map((step, idx) => {
                        const rawIdx = STATUS_STEPS.findIndex((s) => s.key === m.status);
                        const currentIdx =
                          rawIdx !== -1
                            ? rawIdx
                            : m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI
                              ? STATUS_STEPS.findIndex((s) => s.key === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN)
                              : -1;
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
                      {m.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL && m.catatan_penolakan && (
                        <div className="action-row">
                          <button
                            className="btn-action-warn"
                            onClick={() => {
                              setActiveDetailNaskah(m);
                              setSelectedReuploadFile(null);
                              setReuploadModalOpen(true);
                            }}
                          >
                            ⬆ Unggah Ulang Naskah Perbaikan
                          </button>
                        </div>
                      )}

                      {m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS && (
                        <div className="action-row">
                          <button
                            className="btn-action-pri"
                            onClick={() => handleOpenPrivateDoc('mou', m.file_mou_admin, m.id, 'Template MoU')}
                          >
                            ⬇ Unduh Template MoU
                          </button>
                          {m.file_mou_ttd ? (
                            <button
                              type="button"
                              disabled
                              style={{ background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', padding: '7px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'not-allowed' }}
                            >
                              ✓ MoU &amp; Bukti Bayar Terkirim
                            </button>
                          ) : (
                            <button
                              className="btn-action-suc"
                              onClick={() => {
                                setActiveDetailNaskah(m);
                                setSelectedMouFile(null);
                                setSelectedMouPaymentFile(null);
                                setSenderBankNote('');
                                setMouUploadModalOpen(true);
                              }}
                            >
                              ⬆ Unggah MoU &amp; Bukti Bayar
                            </button>
                          )}
                        </div>
                      )}

                      {m.status === STATUS_NASKAH.MENUNGGU_VERIFIKASI_MOU_ADMIN && (
                        <div className="action-row">
                          <span style={{ background: '#eff6ff', color: '#1e3a8a', border: '1px solid #bfdbfe', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}>
                            ✓ MoU {m.file_bukti_bayar ? '& Bukti Bayar ' : ''}Terkirim · Menunggu Verifikasi Admin
                          </span>
                        </div>
                      )}

                      {m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS && (
                        <div className="action-row">
                          <button
                            className="btn-action-pri"
                            onClick={() => setPreviewDraftModal(m)}
                          >
                            Pratinjau Draft
                          </button>
                          <button
                            className="btn-action-warn"
                            onClick={() => {
                              setActiveDetailNaskah(m);
                              setCatatanRevisiText('');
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

                      {m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI && (
                        <div className="action-row">
                          {m.file_bukti_bayar && (
                            <span style={{ background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}>
                              ✓ Bukti Transfer Terunggah (Menunggu Validasi Admin)
                            </span>
                          )}
                          <button
                            className={m.file_bukti_bayar ? 'btn-action-suc' : 'btn-action-suc btn-belum-bayar'}
                            onClick={() => {
                              setActiveDetailNaskah(m);
                              setSelectedPaymentFile(null);
                              setPaymentModalOpen(true);
                            }}
                          >
                            {m.file_bukti_bayar ? 'Perbarui Bukti Pembayaran' : 'Unggah Bukti Bayar'}
                          </button>
                        </div>
                      )}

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
                        Detail & Audit Log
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
                  </p>
                </div>

                <form className="prd-form" onSubmit={handleSubmitNaskah}>
                  {/* SEKSI 1: METADATA BUKU */}
                  <div className="form-section">
                    <h3 className="fs-title">1. Informasi & Metadata Buku</h3>
                    <div className="form-group">
                      <label>Judul Naskah Buku *</label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Penerapan Smart Grid & IoT pada Sistem Tenaga Vokasi"
                        value={judul}
                        onChange={(e) => setJudul(e.target.value)}
                      />
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Kategori / Jenis Buku *</label>
                        <select value={kategoriBuku} onChange={(e) => setKategoriBuku(e.target.value)}>
                          {(KATEGORI_BUKU || ['Buku Ajar', 'Buku Referensi', 'Monograf', 'Bunga Rampai']).map((k, idx) => {
                            const val = typeof k === 'string' ? k : k.value || k.nama;
                            const lbl = typeof k === 'string' ? k : k.label || k.nama;
                            return <option key={val || idx} value={val}>{lbl}</option>;
                          })}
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
                      <label>Sinopsis / Deskripsi Singkat Naskah *</label>
                      <textarea
                        rows="4"
                        required
                        placeholder="Tuliskan ringkasan materi, tujuan pembelajaran, dan target pembaca buku..."
                        value={deskripsi}
                        onChange={(e) => setDeskripsi(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* SEKSI 2: IDENTITAS PENULIS UTAMA & TIM */}
                  <div className="form-section">
                    <h3 className="fs-title">2. Identitas Penulis Utama & Tim Co-Author</h3>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Nama Lengkap & Gelar Penulis Utama *</label>
                        <input
                          type="text"
                          required
                          value={namaPenulisUtama}
                          onChange={(e) => setNamaPenulisUtama(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Kategori Penulis *</label>
                        <select value={kategoriPenulis} onChange={(e) => setKategoriPenulis(e.target.value)}>
                          {(KATEGORI_PENULIS || ['dosen', 'tendik', 'mahasiswa', 'umum']).map((item, idx) => {
                            const val = typeof item === 'string' ? item : item.value || item.id || item.kode;
                            const baseLbl = typeof item === 'string' ? item.toUpperCase() : item.label || item.nama;
                            const lbl = val === 'umum' || val === 'tendik' ? baseLbl : `${baseLbl} PNB`;
                            return <option key={val || idx} value={val}>{lbl}</option>;
                          })}
                        </select>
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Jurusan / Unit Asal *</label>
                        <select value={jurusanPenulis} onChange={(e) => setJurusanPenulis(Number(e.target.value))}>
                          {(JURUSAN_LIST || []).map((j) => {
                            const isUmum = j.kode === 'UMUM' || String(j.nama || '').toLowerCase().includes('umum');
                            return <option key={j.id} value={j.id}>{isUmum ? j.nama : `${j.nama} PNB`}</option>;
                          })}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>NIDN / NIP / NIM / NIK *</label>
                        <input
                          type="text"
                          required
                          placeholder="Masukkan nomor identitas resmi"
                          value={nipPenulis}
                          onChange={(e) => setNipPenulis(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Nomor WhatsApp Aktif *</label>
                        <input
                          type="text"
                          required
                          placeholder="Contoh: 081234567890"
                          value={noWaPenulis}
                          onChange={(e) => setNoWaPenulis(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Skema Kepenulisan *</label>
                        <select value={tipePenulis} onChange={(e) => handleTipePenulisChange(e.target.value)}>
                          <option value="tunggal">Penulis Tunggal</option>
                          <option value="tim">Tim / Co-Author</option>
                        </select>
                      </div>
                    </div>

                    {tipePenulis === 'tim' && (
                      <div
                        style={{
                          marginTop: '14px',
                          padding: '16px',
                          background: '#f8fafc',
                          borderRadius: '12px',
                          border: '1px solid #cbd5e1'
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '10px',
                            marginBottom: '12px'
                          }}
                        >
                          <div>
                            <b style={{ fontSize: '14px', color: '#0f172a' }}>
                              Daftar Anggota Penulis Bersama ({anggotaTim.length} Anggota)
                            </b>
                            <small style={{ display: 'block', color: '#64748b', marginTop: '2px' }}>
                              Anggota tim tidak perlu membuat akun sendiri; data akan tersimpan ke tabel anggota penulis.
                            </small>
                          </div>
                          <button
                            type="button"
                            onClick={addAnggotaTim}
                            style={{
                              background: '#1e3a8a',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '8px 14px',
                              fontSize: '13px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            <span>+ Tambah Anggota</span>
                          </button>
                        </div>

                        {anggotaTim.length === 0 && (
                          <div style={{ padding: '12px', background: '#ffffff', borderRadius: '8px', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '13px' }}>
                            Belum ada anggota tim ditambahkan. Klik tombol <b>+ Tambah Anggota</b> di kanan atas kotak ini.
                          </div>
                        )}

                        {anggotaTim.map((ang, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                              borderRadius: '10px',
                              padding: '14px',
                              marginTop: '10px'
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '10px'
                              }}
                            >
                              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e3a8a' }}>
                                Penulis ke-{idx + 2} (Co-Author)
                              </span>
                              <button
                                type="button"
                                onClick={() => removeAnggotaTim(idx)}
                                style={{
                                  background: '#fef2f2',
                                  color: '#dc2626',
                                  border: '1px solid #fecaca',
                                  borderRadius: '6px',
                                  padding: '4px 10px',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  cursor: 'pointer'
                                }}
                              >
                                Hapus
                              </button>
                            </div>

                            <div className="form-row-2">
                              <div className="form-group" style={{ marginBottom: '8px' }}>
                                <label>Nama Lengkap & Gelar *</label>
                                <input
                                  type="text"
                                  required
                                  placeholder="Contoh: Dr. Ni Luh Putu Sari, M.Kom."
                                  value={ang.nama_anggota}
                                  onChange={(e) => updateAnggotaTim(idx, 'nama_anggota', e.target.value)}
                                />
                              </div>
                              <div className="form-group" style={{ marginBottom: '8px' }}>
                                <label>Kategori Anggota *</label>
                                <select
                                  value={ang.kategori_anggota}
                                  onChange={(e) => updateAnggotaTim(idx, 'kategori_anggota', e.target.value)}
                                >
                                  {(KATEGORI_PENULIS || ['dosen', 'tendik', 'mahasiswa', 'umum']).map((item, kIdx) => {
                                    const val = typeof item === 'string' ? item : item.value || item.id || item.kode;
                                    const baseLbl = typeof item === 'string' ? item.toUpperCase() : item.label || item.nama;
                                    const lbl = val === 'umum' || val === 'tendik' ? baseLbl : `${baseLbl} PNB`;
                                    return <option key={val || kIdx} value={val}>{lbl}</option>;
                                  })}
                                </select>
                              </div>
                            </div>

                            <div className="form-row-2">
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label>Jurusan / Unit Asal *</label>
                                <select
                                  value={ang.id_jurusan}
                                  onChange={(e) => updateAnggotaTim(idx, 'id_jurusan', Number(e.target.value))}
                                >
                                  {(JURUSAN_LIST || []).map((j) => {
                                    const isUmum = j.kode === 'UMUM' || String(j.nama || '').toLowerCase().includes('umum');
                                    return <option key={j.id} value={j.id}>{isUmum ? j.nama : `${j.nama} PNB`}</option>;
                                  })}
                                </select>
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label>NIDN / NIP / NIM / NIK *</label>
                                <input
                                  type="text"
                                  required
                                  placeholder="Nomor identitas anggota"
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

                  {/* SEKSI 3: UNGGAH BERKAS NASKAH */}
                  <div className="form-section">
                    <h3 className="fs-title">3. Unggah Berkas Naskah Mentah</h3>
                    <div className="form-group">
                      <label>File Naskah (.docx atau .pdf, maks. 25 MB) *</label>
                      <input
                        type="file"
                        accept=".doc,.docx,.pdf"
                        required
                        onChange={(e) => setNaskahFile(e.target.files?.[0] || null)}
                      />
                      {naskahFile && (
                        <small style={{ display: 'block', marginTop: '6px', color: '#059669' }}>
                          Berkas terpilih: <b>{naskahFile.name}</b> ({(naskahFile.size / 1024 / 1024).toFixed(2)} MB)
                        </small>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
                    <button
                      type="button"
                      onClick={() => go('dashboard')}
                      style={{
                        background: '#ffffff',
                        color: '#334155',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                        padding: '10px 18px',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Batal
                    </button>
                    <button type="submit" className="btn-pri" disabled={isSubmitting}>
                      {isSubmitting ? 'Memproses & Mengevaluasi AI...' : 'Ajukan Naskah Sekarang'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: DOKUMEN MOU */}
          {activeTab === 'mou' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Manajemen Dokumen Perjanjian (MoU)</h2>
                  <p>Unduh draf perjanjian penerbitan dari Admin PNB Press dan unggah kembali versi bertanda tangan.</p>
                </div>
              </div>

              <div className="filter-chips-bar">
                <button className={`chip-btn ${mouFilter === 'all' ? 'active' : ''}`} onClick={() => setMouFilter('all')}>
                  Semua ({authorManuscripts.length})
                </button>
                <button className={`chip-btn ${mouFilter === 'upload' ? 'active' : ''}`} onClick={() => setMouFilter('upload')}>
                  Perlu Tanda Tangan
                </button>
                <button className={`chip-btn ${mouFilter === 'done' ? 'active' : ''}`} onClick={() => setMouFilter('done')}>
                  MoU Selesai Diunggah
                </button>
              </div>

              <div className="manuscripts-grid">
                {mouManuscripts.length === 0 ? (
                  <div className="empty-box">
                    <p>Belum ada dokumen MoU yang tersedia pada tahap ini.</p>
                  </div>
                ) : (
                  mouManuscripts.map((m) => (
                    <div className="manu-card" key={m.id}>
                      <div className="mc-head">
                        <span className="ref-tag">{m.kode_referensi}</span>
                        <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>{m.status}</span>
                      </div>
                      <h3 className="mc-title">{m.judul}</h3>
                      <p className="mc-desc">
                        Template Admin: <b>{m.file_mou_admin || 'Menunggu unggahan Admin'}</b> ·
                        MoU Penulis: <b>{m.file_mou_ttd || 'Belum diunggah'}</b> ·
                        Bukti Transfer: <b>{m.file_bukti_bayar || 'Belum diunggah'}</b>
                      </p>
                      <div className="mc-footer">
                        <div className="action-row">
                          {m.file_mou_admin && (
                            <button
                              className="btn-action-pri"
                              onClick={() => handleOpenPrivateDoc('mou', m.file_mou_admin, m.id, 'Template MoU')}
                            >
                              ⬇ Unduh Template MoU
                            </button>
                          )}
                          {m.status === STATUS_NASKAH.MENUNGGU_MOU_PENULIS && (
                            m.file_mou_ttd ? (
                              <button
                                type="button"
                                disabled
                                style={{ background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', padding: '7px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'not-allowed' }}
                              >
                                ✓ MoU &amp; Bukti Bayar Terkirim
                              </button>
                            ) : (
                              <button
                                className="btn-action-suc"
                                onClick={() => {
                                  setActiveDetailNaskah(m);
                                  setSelectedMouFile(null);
                                  setSelectedMouPaymentFile(null);
                                  setSenderBankNote('');
                                  setMouUploadModalOpen(true);
                                }}
                              >
                                ⬆ Unggah MoU &amp; Bukti Bayar
                              </button>
                            )
                          )}
                          {m.status === STATUS_NASKAH.MENUNGGU_VERIFIKASI_MOU_ADMIN && (
                            <span style={{ background: '#eff6ff', color: '#1e3a8a', border: '1px solid #bfdbfe', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}>
                              ✓ MoU {m.file_bukti_bayar ? '& Bukti Bayar ' : ''}Terkirim · Menunggu Verifikasi Admin
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5: TINJAUAN DRAFT */}
          {activeTab === 'draft' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Tinjauan Draft Layout & Desain Cover</h2>
                  <p>Periksa hasil tata letak dan desain sampul dari tim produksi sebelum memberikan persetujuan (ACC).</p>
                </div>
              </div>

              <div className="manuscripts-grid">
                {draftManuscripts.length === 0 ? (
                  <div className="empty-box">
                    <p>Belum ada draft layout atau cover yang siap ditinjau saat ini.</p>
                  </div>
                ) : (
                  draftManuscripts.map((m) => (
                    <div className="manu-card" key={m.id}>
                      <div className="mc-head">
                        <span className="ref-tag">{m.kode_referensi}</span>
                        <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>{m.status}</span>
                      </div>
                      <h3 className="mc-title">{m.judul}</h3>
                      <p className="mc-desc">
                        Draft Layout: <b>{m.file_draft_layout || '-'}</b> · Draft Cover: <b>{m.file_draft_cover || '-'}</b>
                      </p>
                      <div className="mc-footer">
                        <div className="action-row">
                          <button className="btn-action-pri" onClick={() => setPreviewDraftModal(m)}>
                            Pratinjau Draft
                          </button>
                          {m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS && (
                            <>
                              <button
                                className="btn-action-warn"
                                onClick={() => {
                                  setActiveDetailNaskah(m);
                                  setCatatanRevisiText('');
                                  setRevisiModalOpen(true);
                                }}
                              >
                                Ajukan Revisi
                              </button>
                              <button className="btn-action-suc" onClick={() => accDraft(m.id)}>
                                ACC (Setujui Draft)
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 6: ADMINISTRASI & BAYAR */}
          {activeTab === 'pembayaran' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Administrasi & Pembayaran Penerbitan</h2>
                  <p>Unggah bukti transfer biaya administrasi penerbitan setelah menyetujui (ACC) draft akhir.</p>
                </div>
              </div>

              <div className="panel-box" style={{ marginBottom: '18px' }}>
                <h4>Informasi Rekening Resmi PNB Press</h4>
                <p style={{ marginTop: '6px', color: '#475569' }}>
                  Bank BNI Virtual Account / Rekening Penerimaan PNBP Politeknik Negeri Bali · Cantumkan <b>Kode Referensi Naskah</b> pada berita transfer.
                </p>
              </div>

              <div className="manuscripts-grid">
                {paymentManuscripts.length === 0 ? (
                  <div className="empty-box">
                    <p>Belum ada tagihan administrasi aktif. Tahap ini terbuka setelah draft disetujui (ACC).</p>
                  </div>
                ) : (
                  paymentManuscripts.map((m) => (
                    <div className="manu-card" key={m.id}>
                      <div className="mc-head">
                        <span className="ref-tag">{m.kode_referensi}</span>
                        <span className={`status-pill ${getStatusBadgeClass(m.status)}`}>{m.status}</span>
                      </div>
                      <h3 className="mc-title">{m.judul}</h3>
                      <p className="mc-desc">
                        Bukti Transfer: <b>{m.file_bukti_bayar || 'Belum diunggah'}</b>
                      </p>
                      <div className="mc-footer">
                        {m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI && (
                          <button
                            className="btn-action-suc"
                            onClick={() => {
                              setActiveDetailNaskah(m);
                              setSelectedPaymentFile(null);
                              setPaymentModalOpen(true);
                            }}
                          >
                            {m.file_bukti_bayar ? 'Perbarui Bukti Pembayaran' : 'Unggah Bukti Bayar'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 7: BUKU TERBIT */}
          {activeTab === 'katalog' && (
            <div className="tab-pane">
              <div className="panel-hd-action">
                <div>
                  <h2>Koleksi Buku Terbit & Ber-ISBN</h2>
                  <p>Daftar buku karya Anda yang telah terbit dan tayang pada Katalog Digital PNB Press.</p>
                </div>
                <button className="btn-pri" onClick={() => setViewPublicLanding(true)}>
                  Buka Katalog Publik ↗
                </button>
              </div>

              <div className="manuscripts-grid">
                {publishedManuscripts.length === 0 ? (
                  <div className="empty-box">
                    <p>Belum ada buku yang selesai diterbitkan pada akun Anda.</p>
                  </div>
                ) : (
                  publishedManuscripts.map((m) => (
                    <div className="manu-card" key={m.id}>
                      <div className="mc-head">
                        <span className="ref-tag">{m.kode_referensi}</span>
                        <span className="isbn-badge">ISBN: {m.isbn || 'Proses Perpusnas'}</span>
                      </div>
                      <h3 className="mc-title">{m.judul}</h3>
                      <p className="mc-desc">{m.sinopsis || m.deskripsi}</p>
                      <div className="mc-footer">
                        <button className="btn-action-pri" onClick={() => setViewPublicLanding(true)}>
                          Lihat di Katalog Publik ↗
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 8: PANDUAN & FAQ */}
          {activeTab === 'bantuan' && (
            <div className="tab-pane">
              <div className="panel-box">
                <h2>Panduan 8 Tahapan Penerbitan PNB Press</h2>
                <p style={{ marginBottom: '16px', color: '#475569' }}>
                  Setiap naskah yang diajukan melalui Author Portal diproses secara transparan mengikuti alur berikut:
                </p>
                <ol style={{ paddingLeft: '20px', lineHeight: '1.8', color: '#1e293b' }}>
                  <li><b>Menunggu Pengecekan Awal:</b> Sistem memeriksa struktur bab, jumlah halaman, dan tingkat kemiripan naskah sebelum diverifikasi Admin PNB Press.</li>
                  <li><b>Menunggu MoU Penulis:</b> Admin menyiapkan template/draf MoU; Penulis mengunduh, menandatangani, lalu mengunggah MoU bertanda tangan sekaligus bukti transfer biaya administrasi penerbitan.</li>
                  <li><b>Menunggu Verifikasi MoU Admin:</b> Admin memeriksa kelengkapan MoU bertanda tangan dan bukti pembayaran yang sudah diunggah sebelum meneruskan naskah ke tim produksi (Mitra).</li>
                  <li><b>MoU Diterima, Menunggu Review:</b> Naskah masuk antrean penyuntingan, tata letak (layout), dan desain sampul oleh tim produksi.</li>
                  <li><b>Menunggu Feedback Penulis:</b> Penulis meninjau pratinjau draft layout &amp; cover untuk memberikan ACC atau catatan revisi.</li>
                  <li><b>Revisi Draft:</b> Tim produksi memperbaiki draft berdasarkan catatan revisi Penulis.</li>
                  <li><b>Proses Pengajuan ISBN:</b> Setelah ACC draft dan validasi administrasi selesai, tim mengajukan nomor ISBN resmi ke Perpusnas RI serta menayangkan buku di Katalog Pra-ISBN.</li>
                  <li><b>Selesai / Siap Terbit:</b> Nomor ISBN terbit dan buku dipublikasikan secara resmi di Katalog Digital PNB Press.</li>
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: PROSES SUBMIT NASKAH */}
      {aiProcessingModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '20px' }}
          onClick={() => setAiProcessingModal(null)}
        >
          <div
            style={{ background: '#fff', padding: '28px', borderRadius: '18px', border: '1px solid #e2e8f0', maxWidth: '480px', width: '100%', textAlign: 'center', position: 'relative', boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.24)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Tutup"
              onClick={() => setAiProcessingModal(null)}
              style={{ ...modalCloseBtnStyle, position: 'absolute', top: '14px', right: '14px' }}
            >
              ✕
            </button>
            <h3 style={{ marginBottom: '10px', paddingRight: '24px' }}>Memproses Pengajuan Naskah</h3>
            <p style={{ color: '#475569', fontSize: '14px', margin: 0, lineHeight: 1.55 }}>{aiProcessingModal.text}</p>
          </div>
        </div>
      )}

      {/* MODAL 2: DETAIL NASKAH & AUDIT LOG */}
      {activeDetailNaskah && !mouUploadModalOpen && !revisiModalOpen && !paymentModalOpen && !reuploadModalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '20px' }}
          onClick={() => setActiveDetailNaskah(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: '18px', border: '1px solid #e2e8f0', maxWidth: '760px', width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: '26px 28px', boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.24)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <div>
                <span className="ref-tag">{activeDetailNaskah.kode_referensi}</span>
                <h3 style={{ marginTop: '8px' }}>{activeDetailNaskah.judul}</h3>
              </div>
              <button type="button" aria-label="Tutup" style={modalCloseBtnStyle} onClick={() => setActiveDetailNaskah(null)}>✕</button>
            </div>

            <p style={{ marginTop: '10px', color: '#475569', fontSize: '14px' }}>{activeDetailNaskah.deskripsi}</p>

            {activeDetailNaskah.catatan_penolakan && (
              <div style={{ marginTop: '12px', padding: '12px', background: '#fef2f2', borderRadius: '8px', fontSize: '13px', color: '#991b1b' }}>
                <b>Catatan Perbaikan Admin:</b> {activeDetailNaskah.catatan_penolakan}
              </div>
            )}

            <h4 style={{ marginTop: '18px', marginBottom: '10px' }}>Riwayat Perubahan Status (Audit Log)</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(activeDetailNaskah.riwayat_status_naskah || []).length === 0 ? (
                <small style={{ color: '#64748b' }}>Status saat ini: {activeDetailNaskah.status}</small>
              ) : (
                activeDetailNaskah.riwayat_status_naskah.map((log, idx) => (
                  <div key={idx} style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', borderLeft: '3px solid #1e3a8a', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <b>{log.status_baru}</b>
                      <small style={{ color: '#64748b' }}>{log.waktu || log.created_at || ''}</small>
                    </div>
                    <div style={{ color: '#334155', marginTop: '4px' }}>{log.keterangan}</div>
                    {log.diubah_oleh && <small style={{ color: '#64748b' }}>Oleh: {log.diubah_oleh}</small>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: UNGGAH MOU BERTANDA TANGAN & BUKTI PEMBAYARAN (POIN 2) */}
      {mouUploadModalOpen && activeDetailNaskah && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, padding: '20px' }}
          onClick={() => setMouUploadModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmUploadMou}
            style={{ background: '#fff', borderRadius: '18px', border: '1px solid #e2e8f0', maxWidth: '650px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '26px 28px', boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.24)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <h3 style={{ margin: 0 }}>Unggah MoU &amp; Bukti Pembayaran</h3>
              <button type="button" style={modalCloseBtnStyle} aria-label="Tutup" onClick={() => setMouUploadModalOpen(false)}>✕</button>
            </div>
            <p style={{ fontSize: '13px', color: '#475569', margin: '8px 0 14px' }}>
              Naskah: <b>{activeDetailNaskah.judul}</b> ({activeDetailNaskah.kode_referensi})
            </p>

            {/* INFO REKENING TUJUAN BLU PNB PRESS */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '12px 14px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1e3a8a', textTransform: 'uppercase' }}>
                  Rekening Tujuan BLU Politeknik Negeri Bali
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText('0120204123456');
                    showToast('Nomor rekening BLU PNB Press disalin.');
                  }}
                  style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '6px', cursor: 'pointer' }}
                >
                  Salin No. Rek
                </button>
              </div>
              <div style={{ fontSize: '12.5px', color: '#334155', lineHeight: 1.55 }}>
                <div>Bank: <b>Bank BNI / Virtual Account PNBP PNB</b></div>
                <div>No. Rekening: <b style={{ fontFamily: 'monospace', fontSize: '13px', color: '#0f172a' }}>012-02-04-12345-6</b></div>
                <div>Atas Nama: <b>BLU Politeknik Negeri Bali</b> · Biaya Standar: <b>Rp 1.500.000</b></div>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '5px' }}>
                  1. Berkas MoU Bertanda Tangan *
                </label>
                <input
                  type="file"
                  accept=".pdf"
                  required
                  onChange={(e) => setSelectedMouFile(e.target.files?.[0] || null)}
                />
                <small style={{ display: 'block', color: '#64748b', fontSize: '11.5px', marginTop: '5px' }}>
                  Format wajib: <b>.pdf</b> · Maksimal <b>10 MB</b>
                </small>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '5px' }}>
                  2. Bukti Transfer Pembayaran (Opsional saat ini)
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setSelectedMouPaymentFile(e.target.files?.[0] || null)}
                />
                <small style={{ display: 'block', color: '#64748b', fontSize: '11.5px', marginTop: '5px' }}>
                  Format: <b>.pdf, .jpg, .jpeg, .png</b> · Maksimal <b>10 MB</b> (cantumkan kode <b>{activeDetailNaskah.kode_referensi}</b> pada berita transfer)
                </small>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                  3. Bank / Nama Pemilik Rekening Pengirim (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: BNI a.n. I Made Kertayasa"
                  value={senderBankNote}
                  onChange={(e) => setSenderBankNote(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button type="button" className="btn-sec" onClick={() => setMouUploadModalOpen(false)}>Batal</button>
              <button type="submit" className="btn-pri" disabled={actionLoading}>
                {actionLoading ? 'Mengunggah...' : 'Kirim MoU & Bukti Bayar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: PRATINJAU DRAFT LAYOUT & COVER */}
      {previewDraftModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, padding: '20px' }}
          onClick={() => setPreviewDraftModal(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: '18px', border: '1px solid #e2e8f0', maxWidth: '620px', width: '100%', padding: '26px 28px', boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.24)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Pratinjau Draft Produksi</h3>
              <button type="button" aria-label="Tutup" style={modalCloseBtnStyle} onClick={() => setPreviewDraftModal(null)}>✕</button>
            </div>
            <p style={{ fontSize: '14px', margin: '10px 0' }}><b>{previewDraftModal.judul}</b></p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '14px 0' }}>
              <button
                type="button"
                className="btn-action-pri"
                onClick={() => handleOpenPrivateDoc('draft', previewDraftModal.file_draft_layout, previewDraftModal.id, 'Draft Layout')}
              >
                Buka File Draft Layout ({previewDraftModal.file_draft_layout || 'Belum tersedia'})
              </button>
              <button
                type="button"
                className="btn-action-pri"
                onClick={() => handleOpenPrivateDoc('draft', previewDraftModal.file_draft_cover, previewDraftModal.id, 'Draft Cover')}
              >
                Buka File Draft Cover ({previewDraftModal.file_draft_cover || 'Belum tersedia'})
              </button>
            </div>
            {previewDraftModal.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button
                  type="button"
                  className="btn-action-warn"
                  onClick={() => {
                    const target = previewDraftModal;
                    setPreviewDraftModal(null);
                    setActiveDetailNaskah(target);
                    setCatatanRevisiText('');
                    setRevisiModalOpen(true);
                  }}
                >
                  Ajukan Revisi
                </button>
                <button
                  type="button"
                  className="btn-action-suc"
                  onClick={async () => {
                    const id = previewDraftModal.id;
                    setPreviewDraftModal(null);
                    await accDraft(id);
                  }}
                >
                  ACC (Setujui Draft)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 5: AJUKAN REVISI DRAFT */}
      {revisiModalOpen && activeDetailNaskah && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, padding: '20px' }}
          onClick={() => setRevisiModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmRevisi}
            style={{ background: '#fff', borderRadius: '18px', border: '1px solid #e2e8f0', maxWidth: '620px', width: '100%', padding: '26px 28px', boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.24)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>Ajukan Catatan Revisi Draft</h3>
              <button type="button" style={modalCloseBtnStyle} aria-label="Tutup" onClick={() => setRevisiModalOpen(false)}>✕</button>
            </div>
            <p style={{ fontSize: '13.5px', color: '#475569', margin: '10px 0 14px', lineHeight: 1.55 }}>
              Tuliskan detail bagian layout atau cover yang perlu diperbaiki pada naskah <b>{activeDetailNaskah.judul}</b>:
            </p>
            <textarea
              rows="5"
              required
              style={{ width: '100%', minHeight: '120px', padding: '10px 13px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px', lineHeight: 1.55, resize: 'vertical', boxSizing: 'border-box' }}
              placeholder="Contoh: Mohon perbaiki penomoran halaman pada Bab 3 dan subjudul cover..."
              value={catatanRevisiText}
              onChange={(e) => setCatatanRevisiText(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button type="button" className="btn-sec" onClick={() => setRevisiModalOpen(false)}>Batal</button>
              <button type="submit" className="btn-action-warn" disabled={actionLoading}>
                {actionLoading ? 'Mengirim...' : 'Kirim Catatan Revisi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 6: UNGGAH BUKTI PEMBAYARAN */}
      {paymentModalOpen && activeDetailNaskah && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, padding: '20px' }}
          onClick={() => setPaymentModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmUploadPayment}
            style={{ background: '#fff', borderRadius: '18px', border: '1px solid #e2e8f0', maxWidth: '600px', width: '100%', padding: '26px 28px', boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.24)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>Unggah Bukti Pembayaran Administrasi</h3>
              <button type="button" style={modalCloseBtnStyle} aria-label="Tutup" onClick={() => setPaymentModalOpen(false)}>✕</button>
            </div>
            <p style={{ fontSize: '13.5px', color: '#475569', margin: '10px 0 14px', lineHeight: 1.55 }}>
              Naskah: <b>{activeDetailNaskah.judul}</b> ({activeDetailNaskah.kode_referensi})
            </p>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              required
              onChange={(e) => setSelectedPaymentFile(e.target.files?.[0] || null)}
            />
            <small style={{ display: 'block', color: '#64748b', fontSize: '12px', marginTop: '6px' }}>
              Format yang didukung: <b>.pdf, .jpg, .jpeg, .png</b> · Maksimal <b>10 MB</b>
            </small>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button type="button" className="btn-sec" onClick={() => setPaymentModalOpen(false)}>Batal</button>
              <button type="submit" className="btn-action-suc" disabled={actionLoading}>
                {actionLoading ? 'Mengunggah...' : 'Kirim Bukti Bayar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 7: UNGGAH ULANG NASKAH PERBAIKAN AWAL */}
      {reuploadModalOpen && activeDetailNaskah && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, padding: '20px' }}
          onClick={() => setReuploadModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmReuploadInitial}
            style={{ background: '#fff', borderRadius: '18px', border: '1px solid #e2e8f0', maxWidth: '620px', width: '100%', padding: '26px 28px', boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.24)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <h3 style={{ margin: 0 }}>Unggah Ulang Naskah Perbaikan</h3>
              <button type="button" style={modalCloseBtnStyle} aria-label="Tutup" onClick={() => setReuploadModalOpen(false)}>✕</button>
            </div>
            <p style={{ fontSize: '13px', color: '#475569', margin: '8px 0 10px' }}>
              Naskah: <b>{activeDetailNaskah.judul}</b> ({activeDetailNaskah.kode_referensi})
            </p>
            {activeDetailNaskah.catatan_penolakan && (
              <div style={{ padding: '10px 12px', background: '#fef2f2', borderRadius: '8px', fontSize: '12.5px', color: '#991b1b', marginBottom: '14px' }}>
                <b>Catatan Admin:</b> {activeDetailNaskah.catatan_penolakan}
              </div>
            )}
            <input
              type="file"
              accept=".docx,.pdf"
              required
              onChange={(e) => setSelectedReuploadFile(e.target.files?.[0] || null)}
            />
            <small style={{ display: 'block', color: '#64748b', fontSize: '11.5px', marginTop: '6px' }}>
              Format yang didukung: <b>.pdf, .docx</b> · Maksimal <b>50 MB</b>
            </small>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button type="button" className="btn-sec" onClick={() => setReuploadModalOpen(false)}>Batal</button>
              <button type="submit" className="btn-pri" disabled={actionLoading}>
                {actionLoading ? 'Mengunggah...' : 'Kirim Naskah Perbaikan'}
              </button>
            </div>
          </form>
        </div>
      )}

      <FloatingChatbot />
    </div>
  );
}