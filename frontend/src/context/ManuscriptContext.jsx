import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  STATUS_NASKAH,
  INITIAL_MANUSCRIPTS,
  JURUSAN_LIST,
  KATEGORI_PENULIS
} from '../data/masterData';
import { runAiScreening } from '../utils/aiEvaluator';

const ManuscriptContext = createContext();

const STORAGE_KEY = 'pnb_press_manuscripts_v2';

export function ManuscriptProvider({ children }) {
  const [manuscripts, setManuscripts] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Gagal memuat local data:', e);
    }
    return INITIAL_MANUSCRIPTS;
  });

  const [notification, setNotification] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(manuscripts));
    } catch (e) {
      console.warn('Gagal menyimpan local data:', e);
    }
  }, [manuscripts]);

  const notify = (title, message, type = 'info') => {
    setNotification({ title, message, type, id: Date.now() });
    setTimeout(() => {
      setNotification((curr) => (curr?.id === curr?.id ? null : curr));
    }, 4500);
  };

  // 1. Submit Naskah Baru (Penulis) + Modul AI (NLP + Fuzzy Sugeno)
  const submitManuscript = ({
    judul,
    deskripsi,
    kategori_buku,
    nama_penulis,
    id_jurusan,
    kategori_penulis,
    nomor_identitas_penulis,
    no_wa_penulis,
    tipe_penulis = 'tunggal',
    anggota_penulis = [],
    file_naskah = 'Naskah_Baru_Unggah.docx',
    halamanEstimasi = 145,
    missingComponents = []
  }) => {
    // Jalankan Evaluasi AI
    const aiResult = runAiScreening({
      judul,
      deskripsi,
      halaman: halamanEstimasi,
      missingComponents
    });

    const newId = `naskah-${Date.now()}`;
    const nextRefNum = String(manuscripts.length + 14).padStart(3, '0');
    const kode_referensi = `PNB-2025-${nextRefNum}`;
    const nowISO = new Date().toISOString();
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

    const newManuscript = {
      id: newId,
      kode_referensi,
      id_penulis: 'usr-penulis-current',
      nama_penulis_utama: nama_penulis || 'Penulis PNB',
      id_jurusan: Number(id_jurusan) || 1,
      kategori_penulis: kategori_penulis || 'dosen',
      nomor_identitas_penulis: nomor_identitas_penulis || 'NIDN/NIM/NIK',
      no_wa_penulis: no_wa_penulis || '08123456789',
      tipe_penulis: tipe_penulis,
      judul,
      kategori_buku: kategori_buku || 'Buku Ajar',
      deskripsi,
      file_naskah_mentah: file_naskah,
      status: STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL,
      ai_jumlah_halaman: aiResult.jumlahHalaman,
      ai_skor_struktur: aiResult.skorStruktur,
      ai_skor_kemiripan: aiResult.skorKemiripan,
      ai_skor_fuzzy: aiResult.skorFuzzy,
      ai_catatan: aiResult.catatan,
      file_mou_admin: null,
      file_mou_ttd: null,
      file_draft_layout: null,
      file_draft_cover: null,
      file_bukti_bayar: null,
      catatan_penolakan: null,
      file_cover_final: null,
      sinopsis: deskripsi,
      harga: 85000,
      isbn: null,
      is_published: false,
      tanggal_terbit: null,
      created_at: nowISO,
      updated_at: nowISO,
      anggota_penulis: anggota_penulis.map((a, idx) => ({
        id: `ang-${Date.now()}-${idx}`,
        nama_anggota: a.nama_anggota,
        id_jurusan: Number(a.id_jurusan) || 1,
        kategori_anggota: a.kategori_anggota || 'dosen',
        nomor_identitas: a.nomor_identitas || '',
        urutan_penulis: idx + 2
      })),
      revisi_naskah: [],
      riwayat_status_naskah: [
        {
          status_sebelumnya: null,
          status_baru: STATUS_NASKAH.MENUNGGU_PENGECEKAN_AWAL,
          diubah_oleh: `Penulis (${nama_penulis})`,
          keterangan: 'Pengajuan form naskah baru & analisis otomatis AI selesai',
          waktu: nowStr
        }
      ]
    };

    setManuscripts((prev) => [newManuscript, ...prev]);
    notify(
      'Naskah Berhasil Diajukan',
      `Kode: ${kode_referensi}. Hasil AI Skor Kelayakan: ${aiResult.skorFuzzy}/100 (${aiResult.statusRekomendasi})`,
      'success'
    );
    return newManuscript;
  };

  // 2. Admin Menyetujui & Unggah MoU (Admin PNB)
  const approveAndUploadMou = (id, mouFileName = 'MOU_Template_Resmi_PNB_Press.pdf') => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          status: STATUS_NASKAH.MENUNGGU_MOU_PENULIS,
          file_mou_admin: mouFileName,
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: STATUS_NASKAH.MENUNGGU_MOU_PENULIS,
              diubah_oleh: 'Admin PNB Press',
              keterangan: 'Kelayakan awal disetujui. Dokumen template MoU diunggah untuk ditandatangani Penulis.',
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('MoU Berhasil Diunggah', 'Status naskah beralih ke "Menunggu MoU Penulis"', 'info');
  };

  // 2b. Admin Meminta Revisi / Menolak Kelayakan Awal (FR-05: catatan_penolakan)
  const requestInitialRevision = (id, catatan) => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          catatan_penolakan: catatan,
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: m.status,
              diubah_oleh: 'Admin PNB Press',
              keterangan: `Catatan perbaikan berkas awal dari Admin: "${catatan}"`,
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('Catatan Revisi Awal Dikirim', 'Penulis telah menerima catatan perbaikan kelayakan awal.', 'warning');
  };

  // 3. Penulis Mengunggah MoU Bertanda Tangan (Penulis)
  const uploadSignedMou = (id, mouTtdFileName = 'MoU_Bertanda_Tangan_Penulis.pdf') => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          status: STATUS_NASKAH.MOU_DITERIMA_MENUNGGU_REVIEW,
          file_mou_ttd: mouTtdFileName,
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: STATUS_NASKAH.MOU_DITERIMA_MENUNGGU_REVIEW,
              diubah_oleh: 'Penulis',
              keterangan: 'Dokumen MoU bertanda tangan berhasil diunggah. Naskah masuk ke antrean produksi Tim Penerbitan PNB Press.',
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('MoU Diterima', 'Naskah masuk ke antrean review & produksi PNB Press.', 'success');
  };

  // 4. Mitra Unggah Draft Layout & Draft Cover (Mitra Deepublish -> Notifikasi PNB Press)
  const uploadDraftProduction = (id, { draftLayout, draftCover }) => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          status: STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS,
          file_draft_layout: draftLayout || m.file_draft_layout || 'Draft_Layout_Final_v1.pdf',
          file_draft_cover: draftCover || m.file_draft_cover || 'Draft_Cover_Mockup_3D.jpg',
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: STATUS_NASKAH.MENUNGGU_FEEDBACK_PENULIS,
              diubah_oleh: 'Mitra Deepublish (atas nama PNB Press)',
              keterangan: 'Draft Layout dan Cover telah siap. Notifikasi email otomatis dikirim ke Penulis atas nama PNB Press.',
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify(
      'Draft Berhasil Diunggah (White-Label)',
      'Notifikasi email otomatis atas nama PNB Press telah dikirimkan ke Penulis.',
      'success'
    );
  };

  // 5. Penulis Mengajukan Revisi Draft (Penulis)
  const submitRevisionNotes = (id, catatan) => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const newRev = {
          id: `rev-${Date.now()}`,
          id_pengirim: m.id_penulis,
          catatan_revisi: catatan,
          revisi_ke: (m.revisi_naskah?.length || 0) + 1,
          created_at: new Date().toISOString()
        };
        return {
          ...m,
          status: STATUS_NASKAH.REVISI_DRAFT,
          revisi_naskah: [...(m.revisi_naskah || []), newRev],
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: STATUS_NASKAH.REVISI_DRAFT,
              diubah_oleh: 'Penulis',
              keterangan: `Catatan revisi ke-${newRev.revisi_ke} diajukan: "${catatan.slice(0, 60)}..."`,
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('Catatan Revisi Terkirim', 'Status naskah beralih ke "Revisi Draft" untuk ditindaklanjuti Tim Produksi PNB Press.', 'warning');
  };

  // 6. Penulis Menyetujui Draft (ACC) (Penulis)
  const accDraft = (id) => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          status: STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI,
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: STATUS_NASKAH.MENUNGGU_PEMBAYARAN_ADMINISTRASI,
              diubah_oleh: 'Penulis',
              keterangan: 'Draft Layout dan Cover disetujui (ACC). Penulis diarahkan mengunggah bukti pembayaran biaya administrasi.',
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('Draft Disetujui (ACC)', 'Silakan lakukan transfer & unggah bukti pembayaran administrasi.', 'success');
  };

  // 7. Penulis Mengunggah Bukti Pembayaran Administrasi (Penulis)
  const uploadPaymentReceipt = (id, receiptFileName = 'Bukti_Transfer_Biaya_Penerbitan.pdf') => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          file_bukti_bayar: receiptFileName,
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: m.status,
              diubah_oleh: 'Penulis',
              keterangan: 'Bukti transfer biaya administrasi penerbitan berhasil diunggah. Menunggu verifikasi Admin PNB.',
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('Bukti Bayar Diunggah', 'Bukti pembayaran menunggu verifikasi oleh Admin PNB Press', 'info');
  };

  // 8. Admin Memvalidasi Pembayaran & Publikasi Pra-ISBN (Admin PNB)
  const validatePaymentAndPublish = (id, { isPublished = true, coverFinal = null, sinopsis = null, harga = null } = {}) => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          status: STATUS_NASKAH.PROSES_PENGAJUAN_ISBN,
          is_published: isPublished !== undefined ? Boolean(isPublished) : m.is_published,
          file_cover_final: coverFinal || m.file_cover_final || m.file_draft_cover || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80',
          sinopsis: sinopsis || m.sinopsis || m.deskripsi,
          harga: harga !== null && harga !== undefined ? Number(harga) : m.harga,
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: STATUS_NASKAH.PROSES_PENGAJUAN_ISBN,
              diubah_oleh: 'Admin PNB Press',
              keterangan: `Pembayaran administrasi tervalidasi. Status: Pengajuan ISBN.${isPublished ? ' Buku ditayangkan ke Katalog Publik (Pra-ISBN).' : ''}`,
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('Pembayaran Divalidasi', 'Naskah masuk status "Proses Pengajuan ISBN" & siap tayang pra-ISBN', 'success');
  };

  // 9. Mitra Input ISBN Final (Mitra Deepublish -> Selesai / Siap Terbit)
  const inputFinalIsbn = (id, isbnNumber) => {
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
    const todayYMD = new Date().toISOString().split('T')[0];
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          status: STATUS_NASKAH.SELESAI_SIAP_TERBIT,
          isbn: isbnNumber,
          is_published: true,
          tanggal_terbit: todayYMD,
          updated_at: new Date().toISOString(),
          riwayat_status_naskah: [
            ...m.riwayat_status_naskah,
            {
              status_sebelumnya: m.status,
              status_baru: STATUS_NASKAH.SELESAI_SIAP_TERBIT,
              diubah_oleh: 'Mitra Deepublish',
              keterangan: `Nomor ISBN resmi (${isbnNumber}) berhasil diterbitkan oleh Perpusnas RI. Buku siap edar.`,
              waktu: nowStr
            }
          ]
        };
      })
    );
    notify('ISBN Resmi Terbit', `Buku resmi diterbitkan dengan nomor ISBN ${isbnNumber}!`, 'success');
  };

  // 10. Update Informasi Katalog (Admin / Mitra)
  const updateCatalogDetails = (id, { coverFinal, sinopsis, harga, isPublished }) => {
    setManuscripts((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          file_cover_final: coverFinal !== undefined ? coverFinal : m.file_cover_final,
          sinopsis: sinopsis !== undefined ? sinopsis : m.sinopsis,
          harga: harga !== undefined ? Number(harga) : m.harga,
          is_published: isPublished !== undefined ? Boolean(isPublished) : m.is_published,
          updated_at: new Date().toISOString()
        };
      })
    );
    notify('Katalog Diperbarui', 'Data buku pada katalog publik berhasil disimpan.', 'info');
  };

  // Reset to initial dummy data
  const resetToSeed = () => {
    setManuscripts(INITIAL_MANUSCRIPTS);
    localStorage.removeItem(STORAGE_KEY);
    notify('Data Direset', 'Seluruh data dikembalikan ke data simulasi awal PRD.', 'info');
  };

  return (
    <ManuscriptContext.Provider
      value={{
        manuscripts,
        submitManuscript,
        approveAndUploadMou,
        requestInitialRevision,
        uploadSignedMou,
        uploadDraftProduction,
        submitRevisionNotes,
        accDraft,
        uploadPaymentReceipt,
        validatePaymentAndPublish,
        inputFinalIsbn,
        updateCatalogDetails,
        resetToSeed,
        notification
      }}
    >
      {children}
      {notification && (
        <div className={`prd-notification prd-toast-${notification.type}`} role="alert">
          <div className="prd-toast-body">
            <strong>{notification.title}</strong>
            <p>{notification.message}</p>
          </div>
        </div>
      )}
    </ManuscriptContext.Provider>
  );
}

export function useManuscripts() {
  return useContext(ManuscriptContext);
}
