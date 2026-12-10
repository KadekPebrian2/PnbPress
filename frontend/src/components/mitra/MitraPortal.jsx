import React, { useState, useRef } from 'react';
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

  // Counts
  const countMoUReview = manuscripts.filter((m) => m.status === STATUS_NASKAH.MOU_DITERIMA_MENUNGGU_REVIEW).length;
  const countDraftFeedback = manuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS).length;
  const countRevisi = manuscripts.filter((m) => m.status === STATUS_NASKAH.REVISI_DRAFT).length;
  const countIsbnQueue = manuscripts.filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN).length;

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
      <main ref={mainRef} style={{ gridColumn: 2, overflowY: 'auto', padding: '24px', background: '#f8fafc' }}>
        {/* TAB 1: ANTREAN PRODUKSI (FR-07) */}
        {activeTab === 'antrean' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Antrean Produksi Naskah (MoU Diterima)</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Sesuai FR-07: Daftar naskah yang berstatus "MoU Diterima, Menunggu Review". Mitra dapat mengunduh berkas naskah mentah dan dokumen MoU bertanda tangan untuk memulai proses layout dan desain sampul.
              </p>
            </div>

            <div style={{ display: 'grid', gap: '16px' }}>
              {manuscripts.filter((m) => m.status === STATUS_NASKAH.MOU_DITERIMA_MENUNGGU_REVIEW).map((m) => (
                <div key={m.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                  <div>
                    <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '4px' }}>
                      {m.kode_referensi}
                    </span>
                    <h3 style={{ fontSize: '15px', color: '#0f172a', margin: '4px 0 2px' }}>{m.judul}</h3>
                    <small style={{ color: '#64748b', display: 'block' }}>
                      Penulis: <b>{m.nama_penulis_utama}</b> ({getJurusanNama(m.id_jurusan)}) · Kategori: {m.kategori_buku} · Estimasi: {m.ai_jumlah_halaman || 150} Hal
                    </small>
                    {m.anggota_penulis?.length > 0 && (
                      <small style={{ color: '#475569', display: 'block', marginTop: '3px' }}>
                        Tim Co-Author: {m.anggota_penulis.map((a) => a.nama_anggota).join(', ')}
                      </small>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => handleDownloadPrivateFile('naskah', m.file_naskah_mentah, m.id, 'Naskah Mentah')}
                      style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                    >
                      Unduh Naskah ({m.file_naskah_mentah})
                    </button>
                    <button
                      onClick={() => handleDownloadPrivateFile('mou', m.file_mou_ttd, m.id, 'MoU Bertanda Tangan')}
                      style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                    >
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
                      style={{ background: '#10b981', color: '#fff', border: 0, padding: '7px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      Unggah Draft Layout &amp; Cover
                    </button>
                  </div>
                </div>
              ))}

              {countMoUReview === 0 && (
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  Tidak ada naskah baru dalam antrean "MoU Diterima, Menunggu Review" saat ini.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: UNGGAH DRAFT & NOTIFIKASI EMAIL WHITE-LABEL (FR-08) */}
        {activeTab === 'unggah_draft' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Manajemen Draft Layout &amp; Desain Sampul</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Sesuai FR-08: Ketika Mitra mengunggah file Draft Layout dan Draft Cover, sistem otomatis mengubah status menjadi "Menunggu Feedback Penulis" dan mengirimkan notifikasi email resmi kepada Penulis atas nama PNB Press (identitas Mitra tetap white-label).
              </p>
            </div>

            <div style={{ display: 'grid', gap: '16px' }}>
              {manuscripts.filter((m) => m.file_draft_layout || m.status === STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS).map((m) => (
                <div key={m.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div>
                      <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '4px' }}>
                        {m.kode_referensi}
                      </span>
                      <h3 style={{ fontSize: '15px', color: '#0f172a', margin: '4px 0 2px' }}>{m.judul}</h3>
                      <small style={{ color: '#64748b' }}>Penulis: {m.nama_penulis_utama} ({getJurusanNama(m.id_jurusan)})</small>
                    </div>
                    <span className={`status-pill ${getStatusBadge(m.status)}`}>
                      {m.status}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', background: '#f8fafc', padding: '12px', borderRadius: '8px', marginBottom: '12px' }}>
                    <div>
                      <small style={{ color: '#64748b', display: 'block' }}>Berkas Layout Terunggah:</small>
                      <b style={{ fontSize: '12.5px', color: '#1e3a8a' }}>{m.file_draft_layout || 'Draft_Layout.pdf'}</b>
                    </div>
                    <div>
                      <small style={{ color: '#64748b', display: 'block' }}>Berkas Cover Terunggah:</small>
                      <b style={{ fontSize: '12.5px', color: '#1e3a8a' }}>{m.file_draft_cover || 'Draft_Cover.jpg'}</b>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <small style={{ color: '#16a34a', fontWeight: '600' }}>
                      ✓ Notifikasi sistem atas nama PNB Press telah dikirim ke penulis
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
                      style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '6px 14px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                    >
                      Unggah Versi Pembaruan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PERBAIKAN REVISI DRAFT (FR-09) */}
        {activeTab === 'revisi_mitra' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Permintaan Revisi Draft dari Penulis</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Sesuai FR-09: Naskah berstatus "Revisi Draft" memuat catatan perbaikan layout atau cover dari Penulis. File draft terbaru yang diunggah Mitra akan menimpa versi sebelumnya untuk efisiensi penyimpanan, lalu status otomatis kembali ke "Menunggu Feedback Penulis".
              </p>
            </div>

            <div style={{ display: 'grid', gap: '16px' }}>
              {manuscripts.filter((m) => m.status === STATUS_NASKAH.REVISI_DRAFT).map((m) => (
                <div key={m.id} style={{ background: '#fff', border: '1px solid #fecaca', borderRadius: '12px', padding: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                    <div>
                      <span style={{ background: '#dc2626', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '4px' }}>
                        {m.kode_referensi} · PERLU REVISI
                      </span>
                      <h3 style={{ fontSize: '15px', color: '#0f172a', margin: '4px 0 2px' }}>{m.judul}</h3>
                      <small style={{ color: '#64748b' }}>Penulis: {m.nama_penulis_utama}</small>
                    </div>
                  </div>

                  {/* REVISION NOTES BOX */}
                  <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '8px', padding: '12px', marginBottom: '14px' }}>
                    <b style={{ color: '#9f1239', fontSize: '12px', display: 'block', marginBottom: '4px' }}>
                      Catatan Perbaikan dari Penulis:
                    </b>
                    <p style={{ fontSize: '12.5px', color: '#881337', margin: 0 }}>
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
                      style={{ background: '#dc2626', color: '#fff', border: 0, padding: '7px 16px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      Unggah Draft Perbaikan (Menimpa Versi Lama)
                    </button>
                  </div>
                </div>
              ))}

              {countRevisi === 0 && (
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  Tidak ada naskah yang memerlukan revisi saat ini.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: KATALOG PRA-ISBN & INPUT ISBN PERPUSNAS (FR-11 & FR-12) */}
        {activeTab === 'isbn_input' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Publikasi Katalog Pra-ISBN &amp; Input Nomor ISBN Resmi</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Sesuai FR-11 &amp; FR-12: Saat naskah berstatus &quot;Proses Pengajuan ISBN&quot;, Mitra mengunggah Cover Final, harga, dan sinopsis ke katalog publik agar langsung tampil (Pra-ISBN), lalu menginput nomor ISBN resmi dari Perpusnas RI untuk mengubah status menjadi &quot;Selesai / Siap Terbit&quot;.
              </p>
            </div>

            <div style={{ display: 'grid', gap: '16px' }}>
              {manuscripts
                .filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN || m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT)
                .map((m) => (
                <div key={m.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                  <div style={{ maxWidth: '580px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ background: '#2563eb', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '4px' }}>
                        {m.kode_referensi}
                      </span>
                      <span style={{ background: m.is_published ? '#dcfce7' : '#f1f5f9', color: m.is_published ? '#166534' : '#475569', fontSize: '10.5px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px' }}>
                        {m.is_published ? 'TAYANG KATALOG PUBLIK' : 'BELUM TAYANG'}
                      </span>
                      {m.isbn && (
                        <span style={{ background: '#eff6ff', color: '#1e3a8a', fontSize: '10.5px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px', fontFamily: 'monospace' }}>
                          ISBN: {m.isbn}
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: '15px', color: '#0f172a', margin: '6px 0 2px' }}>{m.judul}</h3>
                    <small style={{ color: '#64748b' }}>
                      Penulis: {m.nama_penulis_utama} ({getJurusanNama(m.id_jurusan)}) · Harga: <b>Rp {(m.harga || 85000).toLocaleString('id-ID')}</b> · Pembayaran: <span style={{ color: '#16a34a', fontWeight: '600' }}>Tervalidasi Admin PNB</span>
                    </small>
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
                      style={{ background: '#f8fafc', color: '#1e3a8a', border: '1px solid #cbd5e1', padding: '7px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      Unggah Cover Final, Harga &amp; Sinopsis
                    </button>

                    {m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN && (
                      <button
                        onClick={() => {
                          setSelectedManuscript(m);
                          setIsbnInput(m.isbn || '978-623-8821-');
                          setIsbnModalOpen(true);
                        }}
                        style={{ background: '#2563eb', color: '#fff', border: 0, padding: '7px 16px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                        Input Nomor ISBN Resmi
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {manuscripts.filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN || m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT).length === 0 && (
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                  Belum ada naskah pada tahap Pengajuan ISBN / Publikasi Katalog saat ini.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SEMUA NASKAH MITRA */}
        {activeTab === 'semua_mitra' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Monitoring Seluruh Naskah di Jalur Produksi Mitra</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>Rekapitulasi naskah yang telah terbit atau sedang dalam pengerjaan tim Mitra Deepublish.</p>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '8px 10px' }}>Kode Ref</th>
                    <th style={{ padding: '8px 10px' }}>Judul Buku</th>
                    <th style={{ padding: '8px 10px' }}>Penulis</th>
                    <th style={{ padding: '8px 10px' }}>Status Saat Ini</th>
                    <th style={{ padding: '8px 10px' }}>Nomor ISBN</th>
                  </tr>
                </thead>
                <tbody>
                  {manuscripts.map((m) => (
                    <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px', fontWeight: '700', color: '#1e3a8a' }}>{m.kode_referensi}</td>
                      <td style={{ padding: '10px', maxWidth: '300px' }}>
                        <b>{m.judul}</b>
                        <small style={{ display: 'block', color: '#64748b' }}>{m.kategori_buku}</small>
                      </td>
                      <td style={{ padding: '10px' }}>{m.nama_penulis_utama}</td>
                      <td style={{ padding: '10px' }}>
                        <span className={`status-pill ${getStatusBadge(m.status)}`}>
                          {m.status}
                        </span>
                      </td>
                      <td style={{ padding: '10px', fontFamily: 'monospace' }}>
                        {m.isbn || <span style={{ color: '#94a3b8' }}>Belum terbit</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* MODAL UPLOAD DRAFT LAYOUT & COVER (FR-08) */}
      {draftModalOpen && selectedManuscript && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Unggah Draft Produksi (White-Label PNB Press)</h3>
              <button className="c-btn" onClick={() => setDraftModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p>
                Unggah draft tata letak isi dan desain sampul untuk naskah <b>{selectedManuscript.judul}</b>.
                Sistem akan otomatis mengirim notifikasi email resmi kepada Penulis <b>atas nama PNB Press</b>.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>Unggah Berkas Draft Layout (.pdf) *:</label>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setLayoutFile(f);
                      setLayoutFileName(f ? f.name : '');
                    }}
                    style={{ width: '100%', marginBottom: '4px', fontSize: '12px' }}
                  />
                  {layoutFileName && (
                    <small style={{ color: '#16a34a', fontWeight: '600' }}>Terpilih: {layoutFileName}</small>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>Unggah Berkas Draft Cover (.jpg / .png) *:</label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setCoverFile(f);
                      setCoverFileName(f ? f.name : '');
                    }}
                    style={{ width: '100%', marginBottom: '4px', fontSize: '12px' }}
                  />
                  {coverFileName && (
                    <small style={{ color: '#16a34a', fontWeight: '600' }}>Terpilih: {coverFileName}</small>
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
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Katalog Publik Pra-ISBN ({selectedManuscript.kode_referensi})</h3>
              <button className="c-btn" onClick={() => setCatalogModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '12px' }}>
                Lengkapi Cover Final, harga jual resmi, dan sinopsis buku <b>{selectedManuscript.judul}</b> untuk ditayangkan di Katalog Publik PNB Press.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>URL / Nama Berkas Cover Final:</label>
                  <input
                    type="text"
                    value={editCover}
                    onChange={(e) => setEditCover(e.target.value)}
                    placeholder="https://... atau Cover_Final.jpg"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '12.5px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>Harga Jual Buku (Rp):</label>
                  <input
                    type="number"
                    min="0"
                    value={editHarga}
                    onChange={(e) => setEditHarga(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '12.5px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>Sinopsis Buku Publik:</label>
                  <textarea
                    rows={4}
                    value={editSinopsis}
                    onChange={(e) => setEditSinopsis(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '12.5px' }}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editPublished}
                    onChange={(e) => setEditPublished(e.target.checked)}
                  />
                  <span>Tayangkan langsung di Web Katalog Publik (is_published = true)</span>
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
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-hd">
              <h3>Input Nomor ISBN Resmi Perpusnas RI</h3>
              <button className="c-btn" onClick={() => setIsbnModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p>
                Masukkan nomor ISBN resmi yang telah diterbitkan oleh Perpustakaan Nasional RI untuk buku <b>{selectedManuscript.judul}</b>.
              </p>
              <div style={{ marginTop: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>Nomor ISBN (Format: 978-623-xxxx-xx-x):</label>
                <input
                  type="text"
                  value={isbnInput}
                  onChange={(e) => setIsbnInput(e.target.value)}
                  placeholder="978-623-8821-xx-x"
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '7px', fontSize: '13px', fontFamily: 'monospace' }}
                />
              </div>
              <small style={{ color: '#16a34a', display: 'block', marginTop: '6px' }}>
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
