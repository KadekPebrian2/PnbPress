import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import { api } from '../../services/api';
import '../../styles/exec-portal.css';
import ProfileMenu from '../ProfileMenu';
import PnbEmblem from '../PnbEmblem';
import {
  STATUS_NASKAH,
  STATUS_STEPS,
  JURUSAN_LIST
} from '../../data/masterData';

export default function AdminPortal() {
  const { logout, showToast, setViewPublicLanding } = useAuth();
  const {
    manuscripts,
    approveAndUploadMou,
    requestInitialRevision,
    forwardMouToMitra,
    validatePaymentAndPublish,
    updateCatalogDetails
  } = useManuscripts();

  const [activeTab, setActiveTab] = useState('adash');
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [jurusanFilter, setJurusanFilter] = useState('Semua');

  // Modal & Action State
  const [selectedManuscript, setSelectedManuscript] = useState(null);
  const [mouModalOpen, setMouModalOpen] = useState(false);
  const [mouFile, setMouFile] = useState(null);
  const [mouMode, setMouMode] = useState('template'); // 'template' | 'manual'
  const [uploadingMou, setUploadingMou] = useState(false);
  const [forwardingMitra, setForwardingMitra] = useState(false);

  const [initialRevisionModalOpen, setInitialRevisionModalOpen] = useState(false);
  const [initialRevisionNote, setInitialRevisionNote] = useState('');
  const [sendingRevision, setSendingRevision] = useState(false);
  const [justRevisedId, setJustRevisedId] = useState(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [publishPraIsbn, setPublishPraIsbn] = useState(true);
  const [paymentNote, setPaymentNote] = useState('');
  const [validatingPayment, setValidatingPayment] = useState(false);

  const [catalogEditModalOpen, setCatalogEditModalOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  // Form edit catalog
  const [editCover, setEditCover] = useState('');
  const [editSinopsis, setEditSinopsis] = useState('');
  const [editHarga, setEditHarga] = useState(85000);
  const [editPublished, setEditPublished] = useState(true);

  const mainRef = useRef(null);

  // Sinkronkan panel detail kanan secara otomatis saat daftar naskah diperbarui
  useEffect(() => {
    if (selectedManuscript) {
      const fresh = manuscripts.find((item) => item.id === selectedManuscript.id);
      if (fresh) setSelectedManuscript(fresh);
    }
  }, [manuscripts]);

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
  const countVerifMoU = manuscripts.filter((m) => m.status === STATUS_NASKAH.MENUNGGU_VERIFIKASI_MOU_ADMIN).length;
  const countPayment = manuscripts.filter(
    (m) =>
      m.file_bukti_bayar &&
      m.status !== STATUS_NASKAH.PROSES_PENGAJUAN_ISBN &&
      m.status !== STATUS_NASKAH.SELESAI_SIAP_TERBIT
  ).length;
  const countPraIsbn = manuscripts.filter((m) => m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN).length;

  const getJurusanNama = (id) => JURUSAN_LIST.find((j) => j.id === Number(id))?.nama || 'Umum';

  const getStatusBadge = (status) => {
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

  const renderAdminIndicators = (m, layout = 'table') => {
    const isBelumTinjau =
      m.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL ||
      m.status === STATUS_NASKAH.MENUNGGU_VERIFIKASI_MOU_ADMIN;
    const isRevisiAwal =
      m.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL && Boolean(m.catatan_penolakan);

    const tinjauPill = isRevisiAwal
      ? { label: 'Revisi Terkirim', bg: '#fef3c7', color: '#b45309', border: '#fde68a', dot: '#d97706' }
      : isBelumTinjau
        ? {
            label: m.status === STATUS_NASKAH.MENUNGGU_VERIFIKASI_MOU_ADMIN ? 'MoU Belum Ditinjau' : 'Belum Ditinjau',
            bg: '#fee2e2',
            color: '#b91c1c',
            border: '#fecaca',
            dot: '#dc2626',
          }
        : { label: 'Sudah Ditinjau', bg: '#dcfce7', color: '#166534', border: '#bbf7d0', dot: '#16a34a' };

    const isSudahBayar =
      m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN ||
      m.status === STATUS_NASKAH.SELESAI_SIAP_TERBIT;
    const isMenungguValidasi = !isSudahBayar && Boolean(m.file_bukti_bayar);

    const bayarPill = isSudahBayar
      ? { label: 'Sudah Bayar', bg: '#dcfce7', color: '#166534', border: '#bbf7d0', dot: '#16a34a' }
      : isMenungguValidasi
        ? { label: 'Menunggu Validasi', bg: '#fef3c7', color: '#b45309', border: '#fde68a', dot: '#d97706' }
        : { label: 'Belum Bayar', bg: '#fee2e2', color: '#b91c1c', border: '#fecaca', dot: '#dc2626' };

    const items = [
      { key: 'Peninjauan', fullKey: 'Status Peninjauan', pill: tinjauPill },
      { key: 'Pembayaran', fullKey: 'Status Pembayaran', pill: bayarPill },
    ];

    if (layout === 'card') {
      return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginTop: '12px' }}>
          {items.map(({ key, fullKey, pill }) => (
            <div
              key={key}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: '10px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569' }}>{fullKey}</span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: pill.bg,
                  color: pill.color,
                  border: `1px solid ${pill.border}`,
                  whiteSpace: 'nowrap',
                }}
              >
                {pill.label}
              </span>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div style={{ display: 'grid', gap: '4px', marginTop: '8px' }}>
        {items.map(({ key, pill }) => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 500, color: '#64748b', minWidth: '70px' }}>
              {key}
            </span>
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                padding: '2px 9px',
                borderRadius: '999px',
                background: pill.bg,
                color: pill.color,
                border: `1px solid ${pill.border}`,
                whiteSpace: 'nowrap',
              }}
            >
              {pill.label}
            </span>
          </div>
        ))}
      </div>
    );
  };

  const handleOpenPrivateDoc = async (folder, filename, naskahId, fallbackLabel) => {
    if (!filename) {
      showToast(`Berkas ${fallbackLabel} belum tersedia.`);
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
        window.open(fullUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    } catch {
      // Fallback info nama berkas
    }
    showToast(`Membuka berkas: ${filename}`);
  };

  const handleOpenMouTemplatePrint = (manuscript) => {
    if (!manuscript) return;
    const now = new Date();
    const hari = now.toLocaleDateString('id-ID', { weekday: 'long' });
    const tanggal = now.getDate();
    const bulan = now.toLocaleDateString('id-ID', { month: 'long' });
    const tahun = now.getFullYear();
    const logoPnbUrl = `${window.location.origin}/pnb-logo.png`;
    const logoPnbPressUrl = `${window.location.origin}/pnb-press-logo.jpg`;
    const penulisNama = manuscript.nama_penulis_utama || 'Nama Penulis';
    const identitas = manuscript.nomor_identitas_penulis || '-';
    const jurusanNama = getJurusanNama(manuscript.id_jurusan);

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Nota Kesepahaman PNB Press - ${manuscript.kode_referensi}</title>
  <style>
    @page { size: A4; margin: 20mm 22mm; }
    body { font-family: 'Times New Roman', Times, serif; max-width: 720px; margin: 28px auto; color: #111827; line-height: 1.55; padding: 0 18px; font-size: 12pt; }
    .center { text-align: center; }
    .mou-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 10px; }
    .logo-pnb { width: 92px; height: 92px; object-fit: contain; flex-shrink: 0; }
    .logo-pnb-press { width: 118px; height: 76px; object-fit: contain; flex-shrink: 0; }
    .header-center { flex: 1; text-align: center; }
    .title { font-size: 13pt; font-weight: bold; letter-spacing: 0.4px; margin: 0 0 2px; }
    .sub-hd { font-weight: bold; font-size: 11pt; line-height: 1.4; margin: 0; }
    .nomor-box { margin: 8px auto 18px; width: fit-content; font-size: 11pt; text-align: left; }
    table.pihak { width: 100%; border-collapse: collapse; margin: 12px 0 16px; font-size: 11.5pt; }
    table.pihak td { vertical-align: top; padding: 6px 6px; border: 1px solid #cbd5e1; }
    table.pihak td.nama { width: 32%; font-weight: bold; }
    table.pihak td.sep { width: 3%; text-align: center; }
    .pasal-hd { text-align: center; font-weight: bold; margin: 14px 0 4px; font-size: 11.5pt; }
    p { margin: 6px 0; text-align: justify; }
    .sig { display: flex; justify-content: space-between; margin-top: 34px; font-size: 11.5pt; }
    .sig > div { width: 46%; text-align: center; }
    .sig-space { height: 72px; }
    @media print { .no-print { display: none; } body { margin: 0; padding: 0; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:20px;padding:10px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;font-family:sans-serif;font-size:13px;">
    Gunakan <b>Ctrl + P → Save as PDF</b> untuk menyimpan Nota Kesepahaman ini sebagai file PDF.
    <button onclick="window.print()" style="margin-left:12px;padding:6px 14px;border-radius:6px;border:0;background:#1e3a8a;color:#fff;font-weight:600;cursor:pointer;">Cetak / Simpan PDF</button>
  </div>

  <div class="mou-header">
    <img src="${logoPnbUrl}" alt="Politeknik Negeri Bali" class="logo-pnb" />
    <div class="header-center">
      <div class="title">NOTA KESEPAHAMAN</div>
      <div class="sub-hd">
        ANTARA<br/>
        POLITEKNIK NEGERI BALI<br/>
        DENGAN<br/>
        ${penulisNama.toUpperCase()}<br/>
        TENTANG<br/>
        PENERBITAN BUKU &amp; TRI DHARMA PERGURUAN TINGGI
      </div>
    </div>
    <img src="${logoPnbPressUrl}" alt="PNB Press" class="logo-pnb-press" />
  </div>
  <div class="center">
    <div class="nomor-box">
      <div>Nomor PNB : ${manuscript.kode_referensi}/PL8/HK/${tahun}</div>
      <div>Nomor Mitra : ..............................</div>
    </div>
  </div>

  <p>
    Pada hari ini <b>${hari}</b> tanggal <b>${tanggal}</b> bulan <b>${bulan}</b> tahun <b>${tahun}</b> bertempat di Badung, kami yang bertandatangan di bawah ini:
  </p>

  <table class="pihak">
    <tr>
      <td class="nama">Prof. I Dewa Made Cipta Santosa, ST, M.Sc., Ph.D.</td>
      <td class="sep">:</td>
      <td>
        Selaku Direktur dalam hal ini bertindak dalam jabatannya tersebut berdasarkan Surat Keputusan Menteri Pendidikan Tinggi, Sains, dan Teknologi Republik Indonesia No. 199/M/KEP/2026, tentang Pengangkatan Direktur Politeknik Negeri Bali Tahun 2026-2030, ditetapkan di Jakarta pada tanggal 8 September 2026, yang berkedudukan di Kampus Bukit Jimbaran, Kuta Selatan selanjutnya disebut sebagai <b>PIHAK KESATU</b>.
      </td>
    </tr>
    <tr>
      <td class="nama">${penulisNama}</td>
      <td class="sep">:</td>
      <td>
        Selaku Penulis Utama (${manuscript.kategori_penulis || 'Penulis'}, No. Identitas: ${identitas}), yang berkedudukan/berasal dari ${jurusanNama}, selanjutnya disebut <b>PIHAK KEDUA</b>.
      </td>
    </tr>
  </table>

  <p>
    Selanjutnya <b>PIHAK KESATU</b> dan <b>PIHAK KEDUA</b> secara bersama-sama disebut <b>PARA PIHAK</b>, sepakat untuk mengadakan Nota Kesepahaman dengan ketentuan sebagai berikut:
  </p>

  <div class="pasal-hd">Pasal 1<br/>TUJUAN</div>
  <p>
    PARA PIHAK akan saling membantu dalam memajukan kerja sama berdasarkan Nota Kesepahaman ini sesuai dengan sumber daya yang tersedia tanpa mengganggu pelaksanaan fungsi kelembagaan masing-masing.
  </p>

  <div class="pasal-hd">Pasal 2<br/>RUANG LINGKUP</div>
  <p>
    PIHAK KESATU dan PIHAK KEDUA sepakat untuk melaksanakan kerja sama dalam Tri Dharma Perguruan Tinggi melalui penerbitan naskah buku berjudul <b>&ldquo;${manuscript.judul || '-'}&rdquo;</b> (Kode Referensi: <b>${manuscript.kode_referensi}</b>, Kategori: ${manuscript.kategori_buku || '-'}) melalui unit penerbitan PNB Press Politeknik Negeri Bali.
  </p>

  <div class="pasal-hd">Pasal 3<br/>PELAKSANAAN</div>
  <p>
    1) Pelaksanaan kerja sama dan bentuk kegiatan serta pembiayaan yang terkait akan dituangkan secara rinci ke dalam perjanjian tersendiri / ketentuan SOP penerbitan PNB Press.
  </p>
  <p>
    2) PARA PIHAK berkomitmen melaksanakan Nota Kesepahaman ini dan perjanjian pelaksanaannya dengan menjunjung tinggi prinsip integritas, transparansi, dan akuntabilitas serta mematuhi ketentuan peraturan perundang-undangan. Dalam pelaksanaannya, PARA PIHAK sepakat untuk mencegah praktik korupsi, suap, dan gratifikasi yang bertentangan dengan ketentuan peraturan perundang-undangan, serta menghindari dan mengelola benturan kepentingan.
  </p>

  <div class="pasal-hd">Pasal 4<br/>JANGKA WAKTU</div>
  <p>
    Nota Kesepahaman ini berlaku untuk jangka waktu <b>1 (Satu) Tahun</b> terhitung sejak ditandatangani dan dapat diperpanjang berdasarkan kesepakatan PARA PIHAK.
  </p>

  <div class="pasal-hd">Pasal 5<br/>PENUTUP</div>
  <p>
    Demikian Nota Kesepahaman ini dibuat dan ditandatangani pada hari <b>${hari}</b>, tanggal <b>${tanggal}</b> bulan <b>${bulan}</b> tahun <b>${tahun}</b> bertempat di Badung sebagaimana disebutkan pada awal Nota Kesepahaman ini, dibuat dalam rangkap 2 (dua), masing-masing sama ketentuannya, bermeterai cukup dan memiliki kekuatan hukum yang sama.
  </p>

  <div class="sig">
    <div>
      <b>PIHAK KESATU,</b><br/>
      Direktur Politeknik Negeri Bali
      <div class="sig-space"></div>
      <b><u>Prof. I Dewa Made Cipta Santosa, ST, M.Sc., Ph.D.</u></b>
    </div>
    <div>
      <b>PIHAK KEDUA,</b><br/>
      Penulis Utama
      <div class="sig-space"></div>
      <b><u>${penulisNama}</u></b>
    </div>
  </div>
</body>
</html>`;
    const win = window.open('', '_blank', 'width=880,height=760');
    if (win) {
      win.document.write(html);
      win.document.close();
    } else {
      showToast('Izinkan pop-up browser untuk melihat preview Nota Kesepahaman.');
    }
  };

  // Handler Kirim Permintaan Revisi Berkas Awal ke Penulis (dengan animasi & sinkronisasi)
  const handleSubmitInitialRevision = async (e) => {
    e.preventDefault();
    if (!selectedManuscript || !initialRevisionNote.trim()) {
      showToast('Mohon tuliskan catatan perbaikan terlebih dahulu.');
      return;
    }

    setSendingRevision(true);
    try {
      const targetId = selectedManuscript.id;
      const noteText = initialRevisionNote.trim();

      await requestInitialRevision(targetId, noteText);

      setSelectedManuscript((prev) =>
        prev && prev.id === targetId ? { ...prev, catatan_penolakan: noteText } : prev
      );
      setJustRevisedId(targetId);
      setTimeout(() => setJustRevisedId(null), 3200);

      setInitialRevisionModalOpen(false);
      setInitialRevisionNote('');
      showToast('Catatan perbaikan berhasil dikirim ke Penulis!');
    } catch (err) {
      showToast(err.message || 'Gagal mengirim catatan perbaikan ke Penulis.');
    } finally {
      setSendingRevision(false);
    }
  };

  // Handler Setujui Kelayakan & Unggah MoU Resmi
  const handleConfirmApproveMou = async (e) => {
    e.preventDefault();
    if (!selectedManuscript) return;
    if (mouMode === 'manual' && !mouFile) {
      showToast('Silakan pilih berkas PDF MoU terlebih dahulu.');
      return;
    }
    setUploadingMou(true);
    try {
      await approveAndUploadMou(selectedManuscript.id, mouMode === 'manual' ? mouFile : null);
      setMouModalOpen(false);
      setMouFile(null);
    } catch (err) {
      showToast(err.message || 'Gagal mengunggah dokumen MoU.');
    } finally {
      setUploadingMou(false);
    }
  };

  // Handler Validasi Pembayaran
  const handleConfirmValidatePayment = async (e) => {
    e.preventDefault();
    if (!selectedManuscript) return;
    setValidatingPayment(true);
    try {
      await validatePaymentAndPublish(selectedManuscript.id, {
        isPublished: publishPraIsbn,
        catatan: paymentNote.trim() || null
      });
      setPaymentModalOpen(false);
      setPaymentNote('');
    } catch (err) {
      showToast(err.message || 'Gagal memvalidasi pembayaran.');
    } finally {
      setValidatingPayment(false);
    }
  };

  // Handler Simpan Edit Katalog Pra-ISBN
  const handleSaveCatalogEdit = async (e) => {
    e.preventDefault();
    if (!selectedManuscript) return;
    try {
      await updateCatalogDetails(selectedManuscript.id, {
        coverFinal: editCover.trim() || undefined,
        sinopsis: editSinopsis,
        harga: Number(editHarga) || 85000,
        isPublished: editPublished
      });
      setCatalogEditModalOpen(false);
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui katalog.');
    }
  };

  const filteredManuscripts = manuscripts.filter((m) => {
    const matchStatus = statusFilter === 'Semua' || m.status === statusFilter;
    const matchJurusan = jurusanFilter === 'Semua' || String(m.id_jurusan) === String(jurusanFilter);
    const matchSearch =
      !searchQuery ||
      (m.judul || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.kode_referensi || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.nama_penulis_utama || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchJurusan && matchSearch;
  });

  return (
    <div className="exec-shell">
      <style>{`
        @keyframes adminSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes revisionPulseFlash {
          0% {
            background-color: #fef3c7;
            transform: translateY(-3px) scale(1.015);
            box-shadow: 0 10px 25px -5px rgba(245, 158, 11, 0.35);
          }
          55% {
            background-color: #fffbeb;
            transform: translateY(0) scale(1);
          }
          100% {
            background-color: #fef2f2;
            box-shadow: 0 2px 8px rgba(220, 38, 38, 0.08);
          }
        }
        @keyframes rowHighlightAnim {
          0% { background-color: #fef3c7; }
          100% { background-color: #f0f4ff; }
        }
        .adm-spinner {
          width: 14px;
          height: 14px;
          border: 2px solid rgba(255, 255, 255, 0.35);
          border-top-color: #ffffff;
          border-radius: 50%;
          display: inline-block;
          animation: adminSpin 0.7s linear infinite;
        }
        .revision-card-anim {
          animation: revisionPulseFlash 1.5s cubic-bezier(0.22, 0.8, 0.3, 1) both;
        }
        .row-flash-anim {
          animation: rowHighlightAnim 1.8s ease-out;
        }
      `}</style>

      {/* SIDEBAR */}
      <aside>
        <div
          className="br"
          style={{
            justifyContent: 'center',
            paddingBottom: '16px',
            marginBottom: '6px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
          }}
        >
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
                {item.id === 'adash' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>}
                {item.id === 'verif_ai' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
                {item.id === 'bayar' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>}
                {item.id === 'katalog_adm' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
                {item.id === 'all_manu' && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>}
              </i>
              <span>{item.label}</span>
              {item.id === 'verif_ai' && countAwal + countVerifMoU > 0 && (
                <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px' }}>
                  {countAwal + countVerifMoU}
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
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#d97706', color: '#fff', display: 'grid', placeItems: 'center', fontSize: '11px', flexShrink: 0 }}>
              AP
            </div>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>Admin PNB</span>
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
            <small>Pengelolaan Alur Penerbitan &amp; Skrining Cerdas PNB Press</small>
          </div>
        </div>

        <div className="pnb-tb-right">
          <span className="pnb-role-chip">
            <span className="pnb-role-dot" />
            Admin PNB Press
          </span>
          <button type="button" className="pnb-pub-pill" onClick={() => setViewPublicLanding(true)}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            <span>Katalog Publik</span>
            <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>

      {/* MAIN VIEW */}
      <main ref={mainRef} style={{ gridColumn: 2, overflowY: 'auto', padding: '24px', background: '#f8fafc' }}>
        {/* TAB 1: DASHBOARD */}
        {activeTab === 'adash' && (
          <div>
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

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <b style={{ fontSize: '14.5px', color: '#0f172a' }}>Naskah Masuk & Antrean Penerbitan Terkini</b>
                <button onClick={() => switchTab('all_manu')} style={{ background: 'none', border: 0, color: '#1e3a8a', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                  Lihat Semua Naskah →
                </button>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '10px 12px' }}>Kode Ref</th>
                      <th style={{ padding: '10px 12px' }}>Judul & Penulis</th>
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
                            {m.ai_skor_fuzzy ?? '-'}/100
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span className={`status-pill ${getStatusBadge(m.status)}`}>
                            {m.status}
                          </span>
                          {renderAdminIndicators(m)}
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
                                setMouFile(null);
                                setMouModalOpen(true);
                              }}
                              style={{ background: '#16a34a', color: '#fff', border: 0, padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' }}
                            >
                              Setujui & Unggah MoU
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
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Verifikasi Kelayakan Naskah & Hasil Skrining AI</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Tinjau metadata naskah, jumlah halaman, kelengkapan 6 struktur buku, kemiripan teks, dan skor kelayakan sebelum menyetujui dan mengunggah template MoU.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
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
                        <th style={{ padding: '8px 10px' }}>Judul & Penulis</th>
                        <th style={{ padding: '8px 10px' }}>Halaman</th>
                        <th style={{ padding: '8px 10px' }}>Struktur</th>
                        <th style={{ padding: '8px 10px' }}>Kemiripan</th>
                        <th style={{ padding: '8px 10px' }}>Skor Kelayakan</th>
                        <th style={{ padding: '8px 10px' }}>Status</th>
                        <th style={{ padding: '8px 10px' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {manuscripts.map((m) => (
                        <tr
                          key={m.id}
                          className={justRevisedId === m.id ? 'row-flash-anim' : ''}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            background: selectedManuscript?.id === m.id ? '#f0f4ff' : 'transparent',
                            cursor: 'pointer',
                            transition: 'background-color 0.25s ease'
                          }}
                          onClick={() => setSelectedManuscript(m)}
                        >
                          <td style={{ padding: '10px', fontWeight: '700', color: '#1e3a8a' }}>{m.kode_referensi}</td>
                          <td style={{ padding: '10px', maxWidth: '220px' }}>
                            <b style={{ display: 'block', color: '#0f172a' }}>{m.judul}</b>
                            <small style={{ color: '#64748b' }}>{m.nama_penulis_utama}</small>
                          </td>
                          <td style={{ padding: '10px' }}>{m.ai_jumlah_halaman ?? '-'} hal</td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ color: (m.ai_skor_struktur || 0) >= 80 ? '#16a34a' : '#d97706', fontWeight: '600' }}>
                              {m.ai_skor_struktur ?? '-'}%
                            </span>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ color: (m.ai_skor_kemiripan || 0) <= 20 ? '#16a34a' : '#dc2626', fontWeight: '600' }}>
                              {m.ai_skor_kemiripan ?? '-'}%
                            </span>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ background: '#dbeafe', color: '#1e3a8a', padding: '2px 7px', borderRadius: '4px', fontWeight: '700' }}>
                              {m.ai_skor_fuzzy ?? '-'}/100
                            </span>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <span className={`status-pill ${getStatusBadge(m.status)}`}>
                              {m.status}
                            </span>
                            {renderAdminIndicators(m)}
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
                                    setMouFile(null);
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
                <div
                  style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.55)',
                    backdropFilter: 'blur(2px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1100,
                    padding: '20px',
                  }}
                  onClick={() => setSelectedManuscript(null)}
                >
                  <div
                    style={{
                      background: '#fff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '16px',
                      padding: '22px 24px',
                      width: '100%',
                      maxWidth: '680px',
                      maxHeight: '88vh',
                      overflowY: 'auto',
                      boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.28)',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', padding: '3px 8px', borderRadius: '5px', fontWeight: '700' }}>
                          {selectedManuscript.kode_referensi}
                        </span>
                        <h3 style={{ fontSize: '16.5px', color: '#0f172a', margin: '6px 0 0', lineHeight: 1.35 }}>{selectedManuscript.judul}</h3>
                      </div>
                      <button
                        type="button"
                        aria-label="Tutup panel tinjau"
                        onClick={() => setSelectedManuscript(null)}
                        style={{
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
                          display: 'grid',
                          placeItems: 'center',
                        }}
                      >
                        ✕
                      </button>
                    </div>

                    <div style={{ marginBottom: '14px' }}>
                      {renderAdminIndicators(selectedManuscript, 'card')}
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
                        onClick={() => handleOpenPrivateDoc('naskah', selectedManuscript.file_naskah_mentah, selectedManuscript.id, 'Naskah Mentah')}
                        style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '2px 8px', fontSize: '11px', cursor: 'pointer', color: '#1e3a8a', fontWeight: '600' }}
                      >
                        Unduh Naskah
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailModalOpen(true)}
                        style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px', padding: '2px 8px', fontSize: '11px', cursor: 'pointer', color: '#1e3a8a', fontWeight: '600' }}
                      >
                        Detail & Berkas Lengkap
                      </button>
                    </div>
                  </div>

                  {/* AI SCORE BREAKDOWN CARD */}
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <b style={{ fontSize: '13px', color: '#1e3a8a' }}>Evaluasi Modul AI Cek Naskah</b>
                      <span style={{ background: '#10b981', color: '#fff', fontSize: '11px', padding: '2px 8px', borderRadius: '6px', fontWeight: '700' }}>
                        Skor: {selectedManuscript.ai_skor_fuzzy ?? '-'} / 100
                      </span>
                    </div>

                    <div style={{ fontSize: '11.5px', color: '#334155', display: 'grid', gap: '6px' }}>
                      <div>
                        <b>Jumlah Halaman:</b> {selectedManuscript.ai_jumlah_halaman ?? '-'} Halaman (
                        {(selectedManuscript.ai_jumlah_halaman || 0) >= 100
                          ? 'Ideal'
                          : (selectedManuscript.ai_jumlah_halaman || 0) >= 60
                            ? 'Cukup'
                            : 'Kurang'}
                        )
                      </div>
                      <div>
                        <b>Kelengkapan 6 Struktur Buku:</b> {selectedManuscript.ai_skor_struktur ?? 0}%
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                          {['Halaman Judul', 'Kata Pengantar', 'Daftar Isi', 'Bab / Isi Utama', 'Daftar Pustaka', 'Profil Penulis'].map((part, idx) => {
                            const noteLower = (selectedManuscript.ai_catatan || '').toLowerCase();
                            const isMissing = noteLower.includes(part.toLowerCase());
                            const isComplete = (selectedManuscript.ai_skor_struktur || 0) >= 100 || !isMissing;
                            return (
                              <span
                                key={idx}
                                style={{
                                  fontSize: '10px',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  background: isComplete ? '#dcfce7' : '#fee2e2',
                                  color: isComplete ? '#166534' : '#991b1b',
                                  fontWeight: 600
                                }}
                              >
                                {isComplete ? '✓' : '✕'} {part}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <b>Kemiripan Teks:</b> {selectedManuscript.ai_skor_kemiripan ?? '-'}% (Standar PNB: {'< 25%'})
                      </div>
                      {selectedManuscript.ai_catatan && (
                        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '8px', marginTop: '4px', fontSize: '11px', color: '#475569', lineHeight: 1.45 }}>
                          {selectedManuscript.ai_catatan}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* KOTAK STATUS CATATAN REVISI TERKIRIM (DENGAN ANIMASI) */}
                  {selectedManuscript.catatan_penolakan && (
                    <div
                      className={justRevisedId === selectedManuscript.id ? 'revision-card-anim' : ''}
                      style={{
                        marginBottom: '14px',
                        padding: '12px 14px',
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        borderLeft: '4px solid #dc2626',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#991b1b'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <b style={{ fontSize: '12px' }}>⚠ Catatan Revisi Terkirim ke Penulis</b>
                        <span style={{ background: '#fee2e2', color: '#b91c1c', fontSize: '10px', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          Menunggu Unggah Ulang
                        </span>
                      </div>
                      <div style={{ color: '#7f1d1d', lineHeight: 1.45 }}>{selectedManuscript.catatan_penolakan}</div>
                    </div>
                  )}

                  {/* ACTION BUTTONS */}
                  {selectedManuscript.status === STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL && (
                    <div style={{ display: 'grid', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setMouFile(null);
                          setMouModalOpen(true);
                        }}
                        style={{
                          background: '#16a34a',
                          color: '#fff',
                          border: 0,
                          padding: '10px 14px',
                          borderRadius: '8px',
                          fontSize: '12.5px',
                          fontWeight: '700',
                          cursor: 'pointer'
                        }}
                      >
                        ✓ Setujui Kelayakan & Unggah MoU Resmi
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setInitialRevisionNote(selectedManuscript.catatan_penolakan || '');
                          setInitialRevisionModalOpen(true);
                        }}
                        style={{
                          background: selectedManuscript.catatan_penolakan ? '#fffbeb' : '#ffffff',
                          color: selectedManuscript.catatan_penolakan ? '#b45309' : '#334155',
                          border: selectedManuscript.catatan_penolakan ? '1px solid #f59e0b' : '1px solid #cbd5e1',
                          padding: '9px 14px',
                          borderRadius: '8px',
                          fontSize: '12.5px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        {selectedManuscript.catatan_penolakan
                          ? '✎ Perbarui Catatan Revisi Berkas Awal'
                          : 'Minta Revisi Berkas Awal'}
                      </button>
                    </div>
                  )}

                  {selectedManuscript.status === STATUS_NASKAH.MENUNGGU_VERIFIKASI_MOU_ADMIN && (
                    <div style={{ display: 'grid', gap: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '12px', borderRadius: '10px' }}>
                      <div style={{ fontSize: '12px', color: '#1e3a8a', fontWeight: 700 }}>
                        MoU Bertanda Tangan Diterima dari Penulis
                      </div>
                      <small style={{ color: '#475569' }}>
                        Berkas: <b>{selectedManuscript.file_mou_ttd || '-'}</b>. Periksa kelengkapan tanda tangan sebelum meneruskan naskah ke Mitra Deepublish.
                      </small>
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenPrivateDoc('mou', selectedManuscript.file_mou_ttd, selectedManuscript.id, 'MoU Bertanda Tangan')
                        }
                        style={{
                          background: '#ffffff',
                          color: '#1e3a8a',
                          border: '1px solid #93c5fd',
                          padding: '8px 12px',
                          borderRadius: '7px',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        ⬇ Unduh MoU TTD Penulis
                      </button>
                      {selectedManuscript.file_bukti_bayar && (
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenPrivateDoc('bukti_bayar', selectedManuscript.file_bukti_bayar, selectedManuscript.id, 'Bukti Transfer')
                          }
                          style={{
                            background: '#ffffff',
                            color: '#047857',
                            border: '1px solid #6ee7b7',
                            padding: '8px 12px',
                            borderRadius: '7px',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          ⬇ Lihat Bukti Transfer ({selectedManuscript.file_bukti_bayar})
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={forwardingMitra}
                        onClick={async () => {
                          setForwardingMitra(true);
                          try {
                            await forwardMouToMitra(selectedManuscript.id);
                          } catch (err) {
                            showToast(err.message || 'Gagal meneruskan naskah ke Mitra.');
                          } finally {
                            setForwardingMitra(false);
                          }
                        }}
                        style={{
                          background: '#16a34a',
                          color: '#fff',
                          border: 0,
                          padding: '10px 14px',
                          borderRadius: '8px',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {forwardingMitra ? 'Meneruskan ke Mitra...' : '✓ Verifikasi MoU & Teruskan ke Mitra Deepublish'}
                      </button>
                    </div>
                  )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: VALIDASI PEMBAYARAN (FR-10) */}
        {activeTab === 'bayar' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Validasi Bukti Pembayaran Administrasi</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Periksa bukti transfer PNBP dari Penulis sebelum memvalidasi dan meneruskan naskah ke tahap pengajuan ISBN & Katalog Pra-ISBN.
              </p>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '10px 12px' }}>Kode Ref</th>
                      <th style={{ padding: '10px 12px' }}>Judul & Penulis</th>
                      <th style={{ padding: '10px 12px' }}>Bukti Transfer</th>
                      <th style={{ padding: '10px 12px' }}>Status</th>
                      <th style={{ padding: '10px 12px' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manuscripts
                      .filter(
                        (m) =>
                          m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI ||
                          m.status === STATUS_NASKAH.PROSES_PENGAJUAN_ISBN ||
                          m.file_bukti_bayar
                      )
                      .map((m) => (
                        <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 12px', fontWeight: '700', color: '#1e3a8a' }}>{m.kode_referensi}</td>
                          <td style={{ padding: '10px 12px' }}>
                            <b style={{ display: 'block' }}>{m.judul}</b>
                            <small style={{ color: '#64748b' }}>{m.nama_penulis_utama}</small>
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            {m.file_bukti_bayar ? (
                              <button
                                type="button"
                                onClick={() => handleOpenPrivateDoc('bukti_bayar', m.file_bukti_bayar, m.id, 'Bukti Bayar')}
                                style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', padding: '4px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Lihat Bukti ({m.file_bukti_bayar})
                              </button>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '12px' }}>Belum diunggah</span>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            <span className={`status-pill ${getStatusBadge(m.status)}`}>{m.status}</span>
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            {m.status === STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI && m.file_bukti_bayar ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedManuscript(m);
                                  setPublishPraIsbn(true);
                                  setPaymentNote('');
                                  setPaymentModalOpen(true);
                                }}
                                style={{ background: '#16a34a', color: '#fff', border: 0, padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Validasi Pembayaran
                              </button>
                            ) : m.status === STATUS_NASKAH.MENUNGGU_VERIFIKASI_MOU_ADMIN && m.file_bukti_bayar ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedManuscript(m);
                                  switchTab('verif_ai');
                                }}
                                style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Periksa MoU &amp; Bukti
                              </button>
                            ) : m.file_bukti_bayar &&
                              m.status !== STATUS_NASKAH.PROSES_PENGAJUAN_ISBN &&
                              m.status !== STATUS_NASKAH.SELESAI_SIAP_TERBIT ? (
                              <span style={{ display: 'inline-block', background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>
                                Bukti Terunggah · Menunggu ACC Draft
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: KELOLA KATALOG PRA-ISBN (FR-11) */}
        {activeTab === 'katalog_adm' && (
          <div>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Pengelolaan Katalog Digital & Pra-ISBN</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Atur harga buku, sinopsis pemasaran, dan status tayang buku pada Katalog Publik PNB Press.
              </p>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '10px 12px' }}>Kode Ref</th>
                      <th style={{ padding: '10px 12px' }}>Judul Buku</th>
                      <th style={{ padding: '10px 12px' }}>ISBN</th>
                      <th style={{ padding: '10px 12px' }}>Harga</th>
                      <th style={{ padding: '10px 12px' }}>Tayang Publik</th>
                      <th style={{ padding: '10px 12px' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manuscripts.map((m) => (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 700, color: '#1e3a8a' }}>{m.kode_referensi}</td>
                        <td style={{ padding: '10px 12px' }}>
                          <b>{m.judul}</b>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{m.nama_penulis_utama}</div>
                        </td>
                        <td style={{ padding: '10px 12px' }}>{m.isbn || 'Pra-ISBN'}</td>
                        <td style={{ padding: '10px 12px' }}>Rp {(m.harga || 85000).toLocaleString('id-ID')}</td>
                        <td style={{ padding: '10px 12px' }}>
                          <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 600, background: m.is_published ? '#dcfce7' : '#f1f5f9', color: m.is_published ? '#166534' : '#475569' }}>
                            {m.is_published ? 'Tayang' : 'Draft'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedManuscript(m);
                              setEditCover(m.file_cover_final || m.file_draft_cover || '');
                              setEditSinopsis(m.sinopsis || m.deskripsi || '');
                              setEditHarga(m.harga || 85000);
                              setEditPublished(Boolean(m.is_published));
                              setCatalogEditModalOpen(true);
                            }}
                            style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '5px 12px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                          >
                            Edit Katalog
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

        {/* TAB 5: SEMUA NASKAH & AUDIT */}
        {activeTab === 'all_manu' && (
          <div>
            <div style={{ marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', color: '#0f172a' }}>Seluruh Naskah & Jejak Audit Sistem</h2>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>
                Pencarian menyeluruh lintas jurusan dan tahapan penerbitan beserta riwayat perubahan status.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <input
                type="text"
                placeholder="Cari kode referensi, judul, atau nama penulis..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ flex: 1, minWidth: '220px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                <option value="Semua">Semua Status</option>
                {STATUS_STEPS.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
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

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '10px 12px' }}>Kode Ref</th>
                      <th style={{ padding: '10px 12px' }}>Judul & Penulis</th>
                      <th style={{ padding: '10px 12px' }}>Jurusan</th>
                      <th style={{ padding: '10px 12px' }}>Status</th>
                      <th style={{ padding: '10px 12px' }}>Audit Log</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredManuscripts.map((m) => (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 700, color: '#1e3a8a' }}>{m.kode_referensi}</td>
                        <td style={{ padding: '10px 12px' }}>
                          <b>{m.judul}</b>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{m.nama_penulis_utama}</div>
                        </td>
                        <td style={{ padding: '10px 12px' }}>{getJurusanNama(m.id_jurusan)}</td>
                        <td style={{ padding: '10px 12px' }}>
                          <span className={`status-pill ${getStatusBadge(m.status)}`}>{m.status}</span>
                          {renderAdminIndicators(m)}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedManuscript(m);
                              setAuditModalOpen(true);
                            }}
                            style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '5px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                          >
                            Lihat Riwayat ({m.riwayat_status_naskah?.length || 0})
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
      </main>

      {/* MODAL 1: MINTA REVISI BERKAS AWAL */}
      {initialRevisionModalOpen && selectedManuscript && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(2px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '16px' }}
          onClick={() => !sendingRevision && setInitialRevisionModalOpen(false)}
        >
          <form
            onSubmit={handleSubmitInitialRevision}
            style={{ background: '#fff', borderRadius: '14px', maxWidth: '480px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(15, 23, 42, 0.2)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', color: '#0f172a' }}>Catatan Perbaikan Berkas Awal</h3>
              <button
                type="button"
                disabled={sendingRevision}
                onClick={() => setInitialRevisionModalOpen(false)}
                style={{ background: 'none', border: 0, fontSize: '16px', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>
            <p style={{ fontSize: '13px', color: '#475569', margin: '0 0 14px', lineHeight: 1.5 }}>
              Tuliskan catatan kelengkapan atau perbaikan awal untuk naskah <b>{selectedManuscript.judul}</b> ({selectedManuscript.kode_referensi}) agar dapat dilengkapi oleh Penulis.
            </p>
            <textarea
              rows="4"
              required
              disabled={sendingRevision}
              value={initialRevisionNote}
              onChange={(e) => setInitialRevisionNote(e.target.value)}
              placeholder="Contoh: Mohon lengkapi bagian Daftar Pustaka dan Profil Penulis sesuai standar 6 komponen buku PNB Press."
              style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button
                type="button"
                disabled={sendingRevision}
                onClick={() => setInitialRevisionModalOpen(false)}
                style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#334155', fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={sendingRevision}
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#1e3a8a',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '12.5px',
                  cursor: sendingRevision ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  opacity: sendingRevision ? 0.85 : 1
                }}
              >
                {sendingRevision && <span className="adm-spinner" />}
                <span>{sendingRevision ? 'Mengirim ke Penulis...' : 'Kirim Catatan ke Penulis'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: SETUJUI & TEMPLATE / UNGGAH MOU (POIN 4) */}
      {mouModalOpen && selectedManuscript && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '16px' }}
          onClick={() => !uploadingMou && setMouModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmApproveMou}
            style={{ background: '#fff', borderRadius: '14px', maxWidth: '520px', width: '100%', padding: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <h3 style={{ margin: 0 }}>Setujui Kelayakan &amp; Siapkan MoU Resmi</h3>
              <button
                type="button"
                disabled={uploadingMou}
                onClick={() => setMouModalOpen(false)}
                style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f1f5f9', border: '1px solid #e2e8f0', color: '#334155', fontWeight: 700, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <p style={{ fontSize: '13px', color: '#475569', margin: '0 0 14px' }}>
              Naskah: <b>{selectedManuscript.judul}</b> ({selectedManuscript.kode_referensi})
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '14px' }}>
              <button
                type="button"
                onClick={() => setMouMode('template')}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: mouMode === 'template' ? '1.5px solid #1e3a8a' : '1px solid #cbd5e1',
                  background: mouMode === 'template' ? '#eff6ff' : '#fff',
                  color: mouMode === 'template' ? '#1e3a8a' : '#475569',
                }}
              >
                Template MoU Otomatis
              </button>
              <button
                type="button"
                onClick={() => setMouMode('manual')}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: mouMode === 'manual' ? '1.5px solid #1e3a8a' : '1px solid #cbd5e1',
                  background: mouMode === 'manual' ? '#eff6ff' : '#fff',
                  color: mouMode === 'manual' ? '#1e3a8a' : '#475569',
                }}
              >
                Unggah File MoU Khusus
              </button>
            </div>

            {mouMode === 'template' ? (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px', marginBottom: '14px', fontSize: '12.5px', color: '#334155' }}>
                <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                  Preview Template MoU Otomatis (Terisi Data Naskah)
                </div>
                <p style={{ margin: '0 0 10px', color: '#475569', lineHeight: 1.5 }}>
                  Template otomatis memuat judul, kode referensi, nama penulis (<b>{selectedManuscript.nama_penulis_utama}</b>), dan jurusan. Klik tombol di bawah untuk pratinjau, atau langsung klik <b>Setujui &amp; Kirim MoU</b>.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenMouTemplatePrint(selectedManuscript)}
                  style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '7px 14px', borderRadius: '7px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Preview / Cetak Template MoU (PDF)
                </button>
              </div>
            ) : (
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, marginBottom: '6px' }}>
                  Pilih File MoU Revisi Khusus (.pdf) *
                </label>
                <input
                  type="file"
                  accept=".pdf"
                  required
                  onChange={(e) => setMouFile(e.target.files?.[0] || null)}
                />
                <small style={{ display: 'block', color: '#64748b', fontSize: '11.5px', marginTop: '5px' }}>
                  Format wajib: <b>.pdf</b> · Maksimal <b>10 MB</b>
                </small>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button
                type="button"
                onClick={() => setMouModalOpen(false)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={uploadingMou}
                style={{ padding: '8px 16px', borderRadius: '8px', border: 0, background: '#16a34a', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
              >
                {uploadingMou ? 'Mengunggah...' : 'Setujui & Kirim MoU'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: VALIDASI PEMBAYARAN */}
      {paymentModalOpen && selectedManuscript && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '16px' }}
          onClick={() => setPaymentModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmValidatePayment}
            style={{ background: '#fff', borderRadius: '14px', maxWidth: '460px', width: '100%', padding: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px' }}>Validasi Pembayaran Administrasi</h3>
            <p style={{ fontSize: '13px', color: '#475569', margin: '0 0 12px' }}>
              Konfirmasi keabsahan bukti transfer untuk naskah <b>{selectedManuscript.judul}</b>.
            </p>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', marginBottom: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={publishPraIsbn}
                onChange={(e) => setPublishPraIsbn(e.target.checked)}
              />
              <span>Tayangkan langsung ke Katalog Pra-ISBN publik</span>
            </label>
            <textarea
              rows="3"
              placeholder="Catatan validasi (opsional)..."
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
              <button type="button" onClick={() => setPaymentModalOpen(false)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' }}>Batal</button>
              <button type="submit" disabled={validatingPayment} style={{ padding: '8px 16px', borderRadius: '8px', border: 0, background: '#16a34a', color: '#fff', fontWeight: 600 }}>
                {validatingPayment ? 'Memvalidasi...' : 'Validasi & Ajukan ISBN'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: EDIT KATALOG PRA-ISBN */}
      {catalogEditModalOpen && selectedManuscript && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '16px' }}
          onClick={() => setCatalogEditModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCatalogEdit}
            style={{ background: '#fff', borderRadius: '14px', maxWidth: '480px', width: '100%', padding: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 12px' }}>Edit Metadata Katalog Buku</h3>
            <div style={{ display: 'grid', gap: '10px', fontSize: '12.5px' }}>
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}>Harga Buku (Rp)</label>
                <input type="number" value={editHarga} onChange={(e) => setEditHarga(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}>Sinopsis Katalog</label>
                <textarea rows="3" value={editSinopsis} onChange={(e) => setEditSinopsis(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input type="checkbox" checked={editPublished} onChange={(e) => setEditPublished(e.target.checked)} />
                <span>Tampilkan di Katalog Publik</span>
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
              <button type="button" onClick={() => setCatalogEditModalOpen(false)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' }}>Batal</button>
              <button type="submit" style={{ padding: '8px 16px', borderRadius: '8px', border: 0, background: '#1e3a8a', color: '#fff', fontWeight: 600 }}>Simpan Katalog</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 5: DETAIL & AUDIT LOG */}
      {(detailModalOpen || auditModalOpen) && selectedManuscript && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '16px' }}
          onClick={() => {
            setDetailModalOpen(false);
            setAuditModalOpen(false);
          }}
        >
          <div
            style={{ background: '#fff', borderRadius: '14px', maxWidth: '620px', width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>{selectedManuscript.judul} ({selectedManuscript.kode_referensi})</h3>
              <button onClick={() => { setDetailModalOpen(false); setAuditModalOpen(false); }} style={{ background: 'none', border: 0, fontSize: '16px', cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ fontSize: '13px', color: '#334155', display: 'grid', gap: '6px', marginBottom: '16px' }}>
              <div><b>Penulis Utama:</b> {selectedManuscript.nama_penulis_utama}</div>
              <div><b>Jurusan:</b> {getJurusanNama(selectedManuscript.id_jurusan)}</div>
              <div><b>Status:</b> {selectedManuscript.status}</div>
              <div><b>File Naskah:</b> {selectedManuscript.file_naskah_mentah || '-'}</div>
              <div><b>File MoU Admin:</b> {selectedManuscript.file_mou_admin || '-'}</div>
              <div><b>File MoU TTD:</b> {selectedManuscript.file_mou_ttd || '-'}</div>
            </div>
            <h4 style={{ margin: '0 0 8px' }}>Riwayat Status & Audit Log</h4>
            <div style={{ display: 'grid', gap: '8px' }}>
              {(selectedManuscript.riwayat_status_naskah || []).map((log, i) => (
                <div key={i} style={{ padding: '10px', background: '#f8fafc', borderRadius: '8px', borderLeft: '3px solid #1e3a8a', fontSize: '12.5px' }}>
                  <b>{log.status_baru}</b>
                  <div style={{ color: '#475569', marginTop: '2px' }}>{log.keterangan}</div>
                  {log.diubah_oleh && <small style={{ color: '#64748b' }}>Oleh: {log.diubah_oleh}</small>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}