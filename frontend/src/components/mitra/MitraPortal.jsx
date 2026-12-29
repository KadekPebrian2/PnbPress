import React, { useState, useRef, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import { api } from '../../services/api';
import '../../styles/exec-portal.css';
import ProfileMenu from '../ProfileMenu';
import PnbEmblem from '../PnbEmblem';
import {
  STATUS_NASKAH,
  JURUSAN_LIST
} from '../../data/masterData';

export default function MitraPortal() {
  const { currentUser, logout, showToast, setViewPublicLanding } = useAuth();
  const {
    manuscripts,
    uploadDraftProduction,
    inputFinalIsbn,
    updateCatalogDetails
  } = useManuscripts();

  const [activeTab, setActiveTab] = useState('antrean');
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Action states
  const [selectedManuscript, setSelectedManuscript] = useState(null);
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [layoutFile, setLayoutFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [layoutFileName, setLayoutFileName] = useState('');
  const [coverFileName, setCoverFileName] = useState('');
  const [isUploadingDraft, setIsUploadingDraft] = useState(false);

  const handleDownloadPrivateFile = async (folder, filename, naskahId, label) => {
    if (!filename) {
      showToast(`Berkas ${label} belum tersedia.`);
      return;
    }
    try {
      const cleanName = filename.split('/').pop();
      const res = await api.getSignedUrl(folder, cleanName, naskahId);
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
      showToast(err.message || `Gagal mengunduh ${label}.`);
      return;
    }
    showToast(`Mengunduh ${label}...`);
  };

  const [isbnModalOpen, setIsbnModalOpen] = useState(false);
  const [isbnInput, setIsbnInput] = useState('');

  // FR-11: Form Katalog Pra-ISBN Mitra (Cover Final, Harga, Sinopsis, Tayang Katalog)
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [editCover, setEditCover] = useState('');
  const [editHarga, setEditHarga] = useState(85000);
  const [editSinopsis, setEditSinopsis] = useState('');
  const [editPublished, setEditPublished] = useState(true);
  const [coverUploading, setCoverUploading] = useState(false);

  const mainRef = useRef(null);

  const navItems = [
    { id: 'antrean', label: 'Antrean Produksi Naskah' },
    { id: 'unggah_draft', label: 'Draft Layout & Cover' },
    { id: 'revisi_mitra', label: 'Perbaikan Revisi Draft' },
    { id: 'isbn_input', label: 'Katalog Pra-ISBN & Input ISBN' },
    { id: 'semua_mitra', label: 'Semua Naskah Mitra' }
  ];

  const switchTab = (id) => {
    setActiveTab(id);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  // Counts & Filtered list
  const countMoUReview = manuscripts.filter((m) => m.status === STATUS_NASKAH.MOU_DITERIMA_MENUNGGU_REVIEW).length;
  const countDraftFeedback = manuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS).length;
  const countRevisi = manuscripts.filter((m) => m.status === STATUS_NASKAH.REVISI_DRAFT).length;
  const countIsbnQueue = manuscripts.filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN).length;
  const countSelesai = manuscripts.filter((m) => m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT).length;

  const filteredManuscripts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return manuscripts;
    return manuscripts.filter((m) =>
      (m.judul || '').toLowerCase().includes(q) ||
      (m.kode_referensi || '').toLowerCase().includes(q) ||
      (m.nama_penulis_utama || '').toLowerCase().includes(q) ||
      (m.kategori_buku || '').toLowerCase().includes(q)
    );
  }, [manuscripts, searchQuery]);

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
                {item.id === 'antrean' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>}
                {item.id === 'unggah_draft' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>}
                {item.id === 'revisi_mitra' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>}
                {item.id === 'isbn_input' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
                {item.id === 'semua_mitra' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>}
              </i>
              <span>{item.label}</span>
              {item.id === 'antrean' && countMoUReview > 0 && (
                <span style={{ marginLeft: 'auto', background: '#10b981', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px' }}>
                  {countMoUReview}
                </span>
              )}
              {item.id === 'revisi_mitra' && countRevisi > 0 && (
                <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px' }}>
                  {countRevisi}
                </span>
              )}
              {item.id === 'isbn_input' && countIsbnQueue > 0 && (
                <span style={{ marginLeft: 'auto', background: '#3b82f6', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px' }}>
                  {countIsbnQueue}
                </span>
              )}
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
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#059669', color: '#fff', display: 'grid', placeItems: 'center', fontSize: '11px', flexShrink: 0 }}>
              DP
            </div>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>Mitra Deepublish</span>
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
            <small>Sistem Produksi Tata Letak, Desain Sampul, &amp; Registrasi ISBN</small>
          </div>
        </div>

        <div className="pnb-tb-right">
          <span className="pnb-role-chip">
            <span className="pnb-role-dot" />
            Mitra Deepublish
          </span>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main ref={mainRef} style={{ gridColumn: 2, overflowY: 'auto', padding: '24px clamp(16px, 3vw, 32px) 48px', background: '#f1f5f9' }}>
        <div style={{ maxWidth: '1160px', margin: '0 auto' }}>
          {/* SEARCH BAR CEPAT */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '8px 14px',
            marginBottom: '20px',
            boxShadow: '0 1px 4px rgba(15, 23, 42, 0.03)',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berdasarkan judul buku, kode referensi (mis. PNB-2025), nama penulis, atau kategori..."
              style={{
                flex: 1,
                border: 0,
                outline: 'none',
                fontSize: '13px',
                color: '#0f172a',
                background: 'transparent',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  background: '#f1f5f9',
                  border: 0,
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: '#475569',
                  cursor: 'pointer',
                }}
              >
                Reset
              </button>
            )}
          </div>

        {/* TAB 1: ANTREAN PRODUKSI (FR-07) */}
        {activeTab === 'antrean' && (
          <div>
            <div style={{
              background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}>
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', margin: '0 0 4px' }}>Antrean Produksi Naskah (MoU Diterima)</h2>
                <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                  Unduh naskah mentah &amp; MoU bertanda tangan, lalu unggah Draft Layout (.pdf) dan Draft Cover (.jpg/.png).
                </p>
              </div>
              <span style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontSize: '12px', fontWeight: 700, padding: '5px 12px', borderRadius: '99px' }}>
                {countMoUReview} Naskah Menunggu
              </span>
            </div>

            <div style={{ display: 'grid', gap: '14px' }}>
              {filteredManuscripts.filter((m) => m.status === STATUS_NASKAH.MOU_DITERIMA_MENUNGGU_REVIEW).map((m) => (
                <div key={m.id} style={{
                  background: '#fff',
                  border: '1px solid #e2e8f0',
                  borderLeft: '4px solid #059669',
                  borderRadius: '14px',
                  padding: '18px 20px',
                  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '16px',
                }}>
                  <div style={{ flex: '1 1 380px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '11px', fontWeight: '700', padding: '3px 9px', borderRadius: '6px', letterSpacing: '0.02em' }}>
                        {m.kode_referensi}
                      </span>
                      <span style={{ background: '#ecfdf5', color: '#047857', fontSize: '11px', fontWeight: '600', padding: '3px 9px', borderRadius: '99px' }}>
                        MoU Diterima
                      </span>
                      <span style={{ background: '#f1f5f9', color: '#475569', fontSize: '11px', fontWeight: '600', padding: '3px 9px', borderRadius: '99px' }}>
                        {m.kategori_buku}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px', lineHeight: 1.35 }}>{m.judul}</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12.5px', color: '#475569' }}>
                      <span>Penulis: <b style={{ color: '#0f172a' }}>{m.nama_penulis_utama}</b></span>
                      <span>Jurusan: <b style={{ color: '#0f172a' }}>{getJurusanNama(m.id_jurusan)}</b></span>
                      <span>Estimasi: <b style={{ color: '#0f172a' }}>{m.ai_jumlah_halaman || 150} Hal</b></span>
                    </div>
                    {m.anggota_penulis?.length > 0 && (
                      <small style={{ color: '#64748b', display: 'block', marginTop: '5px', fontSize: '12px' }}>
                        Tim Co-Author: {m.anggota_penulis.map((a) => a.nama_anggota).join(', ')}
                      </small>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => handleDownloadPrivateFile('naskah', m.file_naskah_mentah, m.id, 'Naskah Mentah')}
                      style={{ background: '#f8fafc', color: '#1e293b', border: '1px solid #cbd5e1', padding: '8px 13px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      Unduh Naskah
                    </button>
                    <button
                      onClick={() => handleDownloadPrivateFile('mou', m.file_mou_ttd, m.id, 'MoU Bertanda Tangan')}
                      style={{ background: '#f8fafc', color: '#1e293b', border: '1px solid #cbd5e1', padding: '8px 13px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                      Unduh MoU TTD
                    </button>
                    <button
                      onClick={() => {
                        setSelectedManuscript(m);
                        setLayoutFile(null);
                        setCoverFile(null);
                        setLayoutFileName('');
                        setCoverFileName('');
                        setDraftModalOpen(true);
                      }}
                      style={{ background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)', color: '#fff', border: 0, padding: '8px 16px', borderRadius: '8px', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      Unggah Draft Layout &amp; Cover
                    </button>
                  </div>
                </div>
              ))}

              {filteredManuscripts.filter((m) => m.status === STATUS_NASKAH.MOU_DITERIMA_MENUNGGU_REVIEW).length === 0 && (
                <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: '14px', padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  {searchQuery ? 'Tidak ada naskah yang cocok dengan pencarian Anda.' : 'Tidak ada naskah baru dalam antrean "MoU Diterima, Menunggu Review" saat ini.'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: UNGGAH DRAFT & NOTIFIKASI EMAIL WHITE-LABEL (FR-08) */}
        {activeTab === 'unggah_draft' && (
          <div>
            <div style={{
              background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '16px',
            }}>
              <h2 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', margin: '0 0 4px' }}>Manajemen Draft Layout &amp; Desain Sampul</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                Notifikasi email resmi dikirim otomatis ke Penulis atas nama <b>PNB Press</b> (identitas Mitra tetap white-label).
              </p>
            </div>

            <div style={{ display: 'grid', gap: '14px' }}>
              {filteredManuscripts.filter((m) => m.file_draft_layout || m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS).map((m) => (
                <div key={m.id} style={{
                  background: '#fff',
                  border: '1px solid #e2e8f0',
                  borderLeft: '4px solid #d97706',
                  borderRadius: '14px',
                  padding: '18px 20px',
                  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                    <div>
                      <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '11px', fontWeight: '700', padding: '3px 9px', borderRadius: '6px' }}>
                        {m.kode_referensi}
                      </span>
                      <h3 style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a', margin: '6px 0 4px' }}>{m.judul}</h3>
                      <small style={{ color: '#64748b', fontSize: '12.5px' }}>Penulis: <b style={{ color: '#0f172a' }}>{m.nama_penulis_utama}</b> ({getJurusanNama(m.id_jurusan)})</small>
                    </div>
                    <span className={`status-pill ${getStatusBadge(m.status)}`}>
                      {m.status}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '12px 14px', borderRadius: '10px', marginBottom: '14px' }}>
                    <div>
                      <small style={{ color: '#64748b', display: 'block', fontSize: '11px', marginBottom: '2px' }}>Berkas Layout Terunggah:</small>
                      <b style={{ fontSize: '12.5px', color: '#1e3a8a', wordBreak: 'break-all' }}>{m.file_draft_layout || 'Draft_Layout.pdf'}</b>
                    </div>
                    <div>
                      <small style={{ color: '#64748b', display: 'block', fontSize: '11px', marginBottom: '2px' }}>Berkas Cover Terunggah:</small>
                      <b style={{ fontSize: '12.5px', color: '#1e3a8a', wordBreak: 'break-all' }}>{m.file_draft_cover || 'Draft_Cover.jpg'}</b>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <small style={{ color: '#15803d', fontWeight: '600', background: '#f0fdf4', padding: '4px 10px', borderRadius: '99px', border: '1px solid #bbf7d0' }}>
                      ✓ Notifikasi white-label PNB Press telah dikirim ke penulis
                    </small>
                    <button
                      onClick={() => {
                        setSelectedManuscript(m);
                        setLayoutFile(null);
                        setCoverFile(null);
                        setLayoutFileName('');
                        setCoverFileName('');
                        setDraftModalOpen(true);
                      }}
                      style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '8px 15px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Unggah Versi Pembaruan
                    </button>
                  </div>
                </div>
              ))}

              {filteredManuscripts.filter((m) => m.file_draft_layout || m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS).length === 0 && (
                <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: '14px', padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  Belum ada draft layout &amp; cover yang sedang ditinjau penulis.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PERBAIKAN REVISI DRAFT (FR-09) */}
        {activeTab === 'revisi_mitra' && (
          <div>
            <div style={{
              background: 'linear-gradient(135deg, #ffffff 0%, #fff1f2 100%)',
              border: '1px solid #fecdd3',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '16px',
            }}>
              <h2 style={{ fontSize: '17px', fontWeight: 700, color: '#881337', margin: '0 0 4px' }}>Permintaan Revisi Draft dari Penulis</h2>
              <p style={{ fontSize: '12.5px', color: '#9f1239', margin: 0, lineHeight: 1.5 }}>
                File draft perbaikan terbaru akan menimpa versi sebelumnya secara otomatis, lalu status kembali ke &quot;Menunggu Feedback Penulis&quot;.
              </p>
            </div>

            <div style={{ display: 'grid', gap: '14px' }}>
              {filteredManuscripts.filter((m) => m.status === STATUS_NASKAH.REVISI_DRAFT).map((m) => (
                <div key={m.id} style={{
                  background: '#fff',
                  border: '1px solid #fecaca',
                  borderLeft: '4px solid #dc2626',
                  borderRadius: '14px',
                  padding: '18px 20px',
                  boxShadow: '0 2px 10px rgba(220, 38, 38, 0.06)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div>
                      <span style={{ background: '#dc2626', color: '#fff', fontSize: '11px', fontWeight: '700', padding: '3px 9px', borderRadius: '6px' }}>
                        {m.kode_referensi} · PERLU REVISI
                      </span>
                      <h3 style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a', margin: '6px 0 4px' }}>{m.judul}</h3>
                      <small style={{ color: '#64748b', fontSize: '12.5px' }}>Penulis: <b style={{ color: '#0f172a' }}>{m.nama_penulis_utama}</b> ({getJurusanNama(m.id_jurusan)})</small>
                    </div>
                  </div>

                  {/* REVISION NOTES BOX */}
                  <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '10px', padding: '12px 14px', marginBottom: '14px' }}>
                    <b style={{ color: '#9f1239', fontSize: '12px', display: 'block', marginBottom: '4px' }}>
                      Catatan Perbaikan dari Penulis:
                    </b>
                    <p style={{ fontSize: '13px', color: '#881337', margin: 0, lineHeight: 1.5 }}>
                      {m.revisi_naskah?.slice(-1)[0]?.catatan_revisi || 'Mohon sesuaikan font judul dan tata letak gambar di bab 2.'}
                    </p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button
                      onClick={() => {
                        setSelectedManuscript(m);
                        setLayoutFile(null);
                        setCoverFile(null);
                        setLayoutFileName('');
                        setCoverFileName('');
                        setDraftModalOpen(true);
                      }}
                      style={{ background: '#dc2626', color: '#fff', border: 0, padding: '8px 16px', borderRadius: '8px', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(220, 38, 38, 0.22)' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      Unggah Draft Perbaikan
                    </button>
                  </div>
                </div>
              ))}

              {filteredManuscripts.filter((m) => m.status === STATUS_NASKAH.REVISI_DRAFT).length === 0 && (
                <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: '14px', padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  Tidak ada naskah yang memerlukan revisi saat ini.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: KATALOG PRA-ISBN & INPUT ISBN PERPUSNAS (FR-11 & FR-12) */}
        {activeTab === 'isbn_input' && (
          <div>
            <div style={{
              background: 'linear-gradient(135deg, #ffffff 0%, #eff6ff 100%)',
              border: '1px solid #bfdbfe',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '16px',
            }}>
              <h2 style={{ fontSize: '17px', fontWeight: 700, color: '#1e3a8a', margin: '0 0 4px' }}>Publikasi Katalog Pra-ISBN &amp; Input Nomor ISBN Resmi</h2>
              <p style={{ fontSize: '12.5px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                Unggah Cover Final, harga, dan sinopsis ke katalog publik (Pra-ISBN), lalu input nomor ISBN resmi Perpusnas RI setelah terbit.
              </p>
            </div>

            <div style={{ display: 'grid', gap: '14px' }}>
              {filteredManuscripts
                .filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN || m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT)
                .map((m) => (
                <div key={m.id} style={{
                  background: '#fff',
                  border: '1px solid #e2e8f0',
                  borderLeft: `4px solid ${m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT ? '#16a34a' : '#2563eb'}`,
                  borderRadius: '14px',
                  padding: '18px 20px',
                  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '14px',
                }}>
                  <div style={{ flex: '1 1 420px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span style={{ background: '#2563eb', color: '#fff', fontSize: '11px', fontWeight: '700', padding: '3px 9px', borderRadius: '6px' }}>
                        {m.kode_referensi}
                      </span>
                      <span style={{ background: m.is_published ? '#dcfce7' : '#f1f5f9', color: m.is_published ? '#166534' : '#475569', fontSize: '11px', fontWeight: '700', padding: '3px 9px', borderRadius: '99px' }}>
                        {m.is_published ? 'TAYANG KATALOG PUBLIK' : 'BELUM TAYANG'}
                      </span>
                      {m.isbn && (
                        <span style={{ background: '#eff6ff', color: '#1e3a8a', fontSize: '11px', fontWeight: '700', padding: '3px 9px', borderRadius: '6px', fontFamily: 'monospace' }}>
                          ISBN: {m.isbn}
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>{m.judul}</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12.5px', color: '#475569' }}>
                      <span>Penulis: <b style={{ color: '#0f172a' }}>{m.nama_penulis_utama}</b> ({getJurusanNama(m.id_jurusan)})</span>
                      <span>Harga: <b style={{ color: '#0f172a' }}>Rp {(m.harga || 85000).toLocaleString('id-ID')}</b></span>
                      <span style={{ color: '#16a34a', fontWeight: '600' }}>✓ Tervalidasi Admin PNB</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => {
                        setSelectedManuscript(m);
                        setEditCover(m.file_cover_final || m.file_draft_cover || '');
                        setEditHarga(m.harga || 85000);
                        setEditSinopsis(m.sinopsis || m.deskripsi || '');
                        setEditPublished(Boolean(m.is_published));
                        setCatalogModalOpen(true);
                      }}
                      style={{ background: '#f8fafc', color: '#1e3a8a', border: '1px solid #cbd5e1', padding: '8px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      Kelola Cover, Harga &amp; Sinopsis
                    </button>

                    {m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN && (
                      <button
                        onClick={() => {
                          setSelectedManuscript(m);
                          setIsbnInput(m.isbn || '978-623-8821-');
                          setIsbnModalOpen(true);
                        }}
                        style={{ background: '#2563eb', color: '#fff', border: 0, padding: '8px 16px', borderRadius: '8px', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)' }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                        Input Nomor ISBN Resmi
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {filteredManuscripts.filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN || m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT).length === 0 && (
                <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: '14px', padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  Belum ada naskah pada tahap Pengajuan ISBN / Publikasi Katalog saat ini.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SEMUA NASKAH MITRA */}
        {activeTab === 'semua_mitra' && (
          <div>
            <div style={{
              background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}>
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', margin: '0 0 4px' }}>Monitoring Seluruh Naskah di Jalur Produksi Mitra</h2>
                <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>Rekapitulasi naskah yang telah terbit atau sedang dalam pengerjaan tim Mitra Deepublish.</p>
              </div>
              <span style={{ background: '#eff6ff', color: '#1e3a8a', fontSize: '12px', fontWeight: 700, padding: '5px 12px', borderRadius: '99px' }}>
                {filteredManuscripts.length} Naskah
              </span>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '6px 16px 14px', overflowX: 'auto', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    <th style={{ padding: '12px 10px' }}>Kode Ref</th>
                    <th style={{ padding: '12px 10px' }}>Judul Buku</th>
                    <th style={{ padding: '12px 10px' }}>Penulis</th>
                    <th style={{ padding: '12px 10px' }}>Status Saat Ini</th>
                    <th style={{ padding: '12px 10px' }}>Nomor ISBN</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredManuscripts.map((m) => (
                    <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 10px', fontWeight: '700', color: '#1e3a8a', whiteSpace: 'nowrap' }}>{m.kode_referensi}</td>
                      <td style={{ padding: '12px 10px', maxWidth: '320px' }}>
                        <b style={{ color: '#0f172a', display: 'block', lineHeight: 1.35 }}>{m.judul}</b>
                        <small style={{ display: 'block', color: '#64748b', marginTop: '2px' }}>{m.kategori_buku}</small>
                      </td>
                      <td style={{ padding: '12px 10px', color: '#334155' }}>{m.nama_penulis_utama}</td>
                      <td style={{ padding: '12px 10px' }}>
                        <span className={`status-pill ${getStatusBadge(m.status)}`}>
                          {m.status}
                        </span>
                      </td>
                      <td style={{ padding: '12px 10px', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                        {m.isbn || <span style={{ color: '#94a3b8', fontFamily: 'inherit' }}>Belum terbit</span>}
                      </td>
                    </tr>
                  ))}
                  {filteredManuscripts.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                        Tidak ada naskah yang sesuai dengan pencarian.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </div>
      </main>

      {/* MODAL UPLOAD DRAFT LAYOUT & COVER (FR-08) */}
      {draftModalOpen && selectedManuscript && (
        <div
          className="modal-overlay"
          onClick={() => !isUploadingDraft && setDraftModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-hd">
              <h3>Unggah Draft Produksi (White-Label PNB Press)</h3>
              <button className="c-btn" disabled={isUploadingDraft} onClick={() => setDraftModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '13.5px', lineHeight: 1.55, marginBottom: '16px' }}>
                Unggah draft tata letak isi dan desain sampul untuk naskah <b>{selectedManuscript.judul}</b>.
                Sistem akan otomatis mengirim notifikasi email resmi kepada Penulis <b>atas nama PNB Press</b>.
              </p>

              <div style={{ display: 'grid', gap: '16px' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '6px' }}>Unggah Berkas Draft Layout (.pdf) *:</label>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setLayoutFile(f);
                      setLayoutFileName(f ? f.name : '');
                    }}
                    style={{ width: '100%', fontSize: '13px' }}
                  />
                  {layoutFileName && (
                    <small style={{ display: 'block', marginTop: '6px', color: '#16a34a', fontWeight: '600' }}>Terpilih: {layoutFileName}</small>
                  )}
                </div>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '6px' }}>Unggah Berkas Draft Cover (.jpg / .png) *:</label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setCoverFile(f);
                      setCoverFileName(f ? f.name : '');
                    }}
                    style={{ width: '100%', fontSize: '13px' }}
                  />
                  {coverFileName && (
                    <small style={{ display: 'block', marginTop: '6px', color: '#16a34a', fontWeight: '600' }}>Terpilih: {coverFileName}</small>
                  )}
                </div>
              </div>
            </div>
            <div className="modal-ft">
              <button className="btn-sec" disabled={isUploadingDraft} onClick={() => setDraftModalOpen(false)}>Batal</button>
              <button
                className="btn-pri"
                disabled={isUploadingDraft}
                onClick={async () => {
                  if (!layoutFile || !coverFile) {
                    showToast('Harap pilih file Draft Layout (.pdf) dan Draft Cover (.jpg/.png) terlebih dahulu.');
                    return;
                  }
                  setIsUploadingDraft(true);
                  try {
                    await uploadDraftProduction(selectedManuscript.id, {
                      draftLayout: layoutFile,
                      draftCover: coverFile
                    });
                    setDraftModalOpen(false);
                    setSelectedManuscript(null);
                    setLayoutFile(null);
                    setCoverFile(null);
                    setLayoutFileName('');
                    setCoverFileName('');
                  } catch (err) {
                    showToast(err.message || 'Gagal mengunggah draft layout & cover.');
                  } finally {
                    setIsUploadingDraft(false);
                  }
                }}
              >
                {isUploadingDraft ? 'Mengunggah Draft...' : 'Kirim Draft & Kirim Email Notifikasi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL UNGGAH COVER FINAL, HARGA & SINOPSIS KATALOG PRA-ISBN (FR-11) */}
      {catalogModalOpen && selectedManuscript && (
        <div
          className="modal-overlay"
          onClick={() => !coverUploading && setCatalogModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-hd">
              <h3>Katalog Publik Pra-ISBN ({selectedManuscript.kode_referensi})</h3>
              <button className="c-btn" disabled={coverUploading} onClick={() => setCatalogModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '16px', fontSize: '13.5px', lineHeight: 1.55 }}>
                Lengkapi Cover Final, harga jual resmi, dan sinopsis buku <b>{selectedManuscript.judul}</b> untuk ditayangkan di Katalog Publik PNB Press.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '6px' }}>
                    Unggah Gambar Cover Final (.jpg, .png, .webp):
                  </label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    disabled={coverUploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        showToast('Ukuran gambar cover maksimal 5 MB.');
                        return;
                      }
                      setCoverUploading(true);
                      try {
                        const res = await api.uploadPublicCover(file);
                        const baseHost = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1').replace('/api/v1', '');
                        const url = res?.public_url
                          ? (res.public_url.startsWith('http') ? res.public_url : `${baseHost}${res.public_url}`)
                          : (res?.filename || file.name);
                        setEditCover(url);
                        showToast('Gambar cover final berhasil diunggah.');
                      } catch (err) {
                        showToast(err.message || 'Gagal mengunggah gambar cover.');
                      } finally {
                        setCoverUploading(false);
                      }
                    }}
                    style={{ fontSize: '13px', width: '100%' }}
                  />
                  {coverUploading ? (
                    <small style={{ display: 'block', color: '#1e3a8a', fontWeight: 600, fontSize: '12px', marginTop: '6px' }}>
                      Mengunggah gambar cover...
                    </small>
                  ) : editCover ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px', padding: '6px 10px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                      {(editCover.startsWith('http') || editCover.startsWith('/api/')) && (
                        <img
                          src={editCover}
                          alt="Preview Cover"
                          style={{ width: '36px', height: '48px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #cbd5e1', flexShrink: 0 }}
                        />
                      )}
                      <small style={{ color: '#334155', fontSize: '12px', wordBreak: 'break-word' }}>
                        Cover aktif: <b>{editCover.split('/').pop()}</b>
                      </small>
                    </div>
                  ) : (
                    <small style={{ display: 'block', color: '#64748b', fontSize: '11.5px', marginTop: '6px' }}>
                      Format: .jpg, .jpeg, .png, .webp · Maksimal 5 MB
                    </small>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '6px' }}>Harga Jual Buku (Rp):</label>
                  <input
                    type="number"
                    min="0"
                    value={editHarga}
                    onChange={(e) => setEditHarga(e.target.value)}
                    style={{ width: '100%', padding: '10px 13px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '6px' }}>Sinopsis Buku Publik:</label>
                  <textarea
                    rows={6}
                    value={editSinopsis}
                    onChange={(e) => setEditSinopsis(e.target.value)}
                    style={{ width: '100%', minHeight: '136px', padding: '10px 13px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', lineHeight: 1.55, resize: 'vertical', boxSizing: 'border-box' }}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', fontWeight: '600', color: '#0f172a', cursor: 'pointer', padding: '10px 12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <input
                    type="checkbox"
                    checked={editPublished}
                    onChange={(e) => setEditPublished(e.target.checked)}
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                  <span>Tayangkan langsung di Web Katalog Publik</span>
                </label>
              </div>
            </div>
            <div className="modal-ft">
              <button className="btn-sec" onClick={() => setCatalogModalOpen(false)}>Batal</button>
              <button
                className="btn-pri"
                onClick={() => {
                  updateCatalogDetails(selectedManuscript.id, {
                    coverFinal: editCover,
                    harga: editHarga,
                    sinopsis: editSinopsis,
                    isPublished: editPublished
                  });
                  setCatalogModalOpen(false);
                  setSelectedManuscript(null);
                }}
              >
                Simpan Data Katalog
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INPUT ISBN (FR-12) */}
      {isbnModalOpen && selectedManuscript && (
        <div
          className="modal-overlay"
          onClick={() => setIsbnModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-hd">
              <h3>Input Nomor ISBN Resmi Perpusnas RI</h3>
              <button className="c-btn" onClick={() => setIsbnModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '13.5px', lineHeight: 1.55 }}>
                Masukkan nomor ISBN resmi yang telah diterbitkan oleh Perpustakaan Nasional RI untuk buku <b>{selectedManuscript.judul}</b>.
              </p>
              <div style={{ marginTop: '14px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '6px' }}>Nomor ISBN (Format: 978-623-xxxx-xx-x):</label>
                <input
                  type="text"
                  value={isbnInput}
                  onChange={(e) => setIsbnInput(e.target.value)}
                  placeholder="978-623-8821-xx-x"
                  style={{ width: '100%', padding: '10px 13px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', fontFamily: 'monospace', boxSizing: 'border-box' }}
                />
              </div>
              <small style={{ color: '#16a34a', display: 'block', marginTop: '8px', fontSize: '12.5px', fontWeight: 600 }}>
                Status naskah akan otomatis berubah menjadi "Selesai / Siap Terbit".
              </small>
            </div>
            <div className="modal-ft">
              <button className="btn-sec" onClick={() => setIsbnModalOpen(false)}>Batal</button>
              <button
                className="btn-pri"
                onClick={() => {
                  if (!isbnInput.trim() || isbnInput.length < 10) {
                    showToast('Harap masukkan nomor ISBN yang valid.');
                    return;
                  }
                  inputFinalIsbn(selectedManuscript.id, isbnInput.trim());
                  setIsbnModalOpen(false);
                  setSelectedManuscript(null);
                }}
              >
                Simpan &amp; Terbitkan Resmi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
