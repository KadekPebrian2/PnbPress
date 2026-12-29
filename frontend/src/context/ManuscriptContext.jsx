import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { api, getAuthToken } from '../services/api';
import { useAuth } from './AuthContext';

const ManuscriptContext = createContext();

export function ManuscriptProvider({ children }) {
  const auth = useAuth();
  const currentUser = auth?.currentUser;

  const [manuscripts, setManuscripts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  const notify = useCallback((title, message, type = 'info') => {
    const id = Date.now();
    setNotification({ title, message, type, id });
    setTimeout(() => {
      setNotification((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const userId = currentUser?.id;
  const userRole = currentUser?.role;

  const refreshManuscripts = useCallback(async () => {
    const token = getAuthToken();
    if (!token || !userId) {
      setManuscripts([]);
      return;
    }

    const cacheKey = `pnb_naskah_cache_${userId}_${userRole || 'user'}`;
    let hasCached = false;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          setManuscripts(parsed);
          hasCached = true;
        }
      }
    } catch {
      // Abaikan error sessionStorage
    }

    if (!hasCached) setLoading(true);
    try {
      const res = await api.listNaskah();
      const list = Array.isArray(res) ? res : res?.items || res?.data || [];
      setManuscripts(list);
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(list));
      } catch {
        // Abaikan jika kuota storage penuh
      }
    } catch (err) {
      console.error('Gagal mengambil daftar naskah dari server:', err);
      notify('Gagal Memuat Data', err.message || 'Tidak dapat terhubung ke server.', 'warning');
      if (!hasCached) setManuscripts([]);
    } finally {
      setLoading(false);
    }
  }, [userId, userRole]);

  useEffect(() => {
    refreshManuscripts();
  }, [refreshManuscripts]);

  // 1. Submit Naskah Baru (FR-03 -> backend: file_naskah & anggota_penulis_json)
  const submitManuscript = async (payload) => {
    let formData;
    if (payload instanceof FormData) {
      formData = payload;
    } else {
      formData = new FormData();
      formData.append('judul', payload.judul || '');
      formData.append('deskripsi', payload.deskripsi || '');
      formData.append('kategori_buku', payload.kategori_buku || 'Buku Ajar');
      formData.append('id_jurusan', String(Number(payload.id_jurusan) || 1));
      formData.append('kategori_penulis', payload.kategori_penulis || 'dosen');
      formData.append('nama_penulis_utama', (payload.nama_penulis || payload.nama_penulis_utama || '').trim());
      formData.append('nomor_identitas_penulis', payload.nomor_identitas_penulis || '-');
      formData.append('no_wa_penulis', payload.no_wa_penulis || '-');
      formData.append('tipe_penulis', payload.tipe_penulis || 'tunggal');
      formData.append('anggota_penulis_json', JSON.stringify(payload.anggota_penulis || []));

      const fileObj = payload.file_naskah instanceof File ? payload.file_naskah : payload.file;
      if (fileObj instanceof File) {
        formData.append('file_naskah', fileObj);
      }
    }

    const created = await api.submitNaskah(formData);
    await refreshManuscripts();
    notify(
      'Naskah Berhasil Diajukan',
      `Kode: ${created.kode_referensi || 'Baru'}. Data tersimpan di database.`,
      'success'
    );
    return created;
  };

  // 2. Admin Menyetujui & Unggah MoU (FR-05 -> backend: file_mou)
  const approveAndUploadMou = async (id, fileOrName) => {
    const formData = new FormData();
    if (fileOrName instanceof File) {
      formData.append('file_mou', fileOrName);
    }
    await api.approveAndUploadMou(id, formData);
    await refreshManuscripts();
    notify('MoU Berhasil Diunggah', 'Status naskah beralih ke "Menunggu MoU Penulis"', 'info');
  };

  // 2b. Admin Meminta Revisi Kelayakan Awal (FR-05 -> /naskah/{id}/request-initial-revision)
  const requestInitialRevision = async (id, catatan) => {
    await api.requestInitialRevision(id, catatan);
    await refreshManuscripts();
    notify('Catatan Revisi Awal Dikirim', 'Penulis telah menerima catatan perbaikan kelayakan awal.', 'warning');
  };

  // 2c. Penulis Mengunggah Ulang Naskah Perbaikan Awal (FR-05 -> /naskah/{id}/reupload-initial)
  const reuploadInitialNaskah = async (id, file) => {
    const formData = new FormData();
    if (file instanceof File) {
      formData.append('file_naskah', file);
    }
    await api.reuploadInitialNaskah(id, formData);
    await refreshManuscripts();
    notify('Naskah Perbaikan Terkirim', 'Berkas naskah terbaru telah diunggah untuk diperiksa ulang Admin.', 'success');
  };

  // 3. Penulis Mengunggah MoU Bertanda Tangan (FR-06 -> dikirim ke Admin PNB dulu)
  const uploadSignedMou = async (id, fileMouTtd, fileBuktiBayar = null, catatanRekening = '') => {
    const formData = new FormData();
    formData.append('file_mou_ttd', fileMouTtd);
    if (fileBuktiBayar) {
      formData.append('file_bukti_bayar', fileBuktiBayar);
    }
    if (catatanRekening && catatanRekening.trim()) {
      formData.append('catatan_rekening_pengirim', catatanRekening.trim());
    }
    const updated = await api.uploadSignedMou(id, formData);
    // Pertahankan baris update state / refresh list & showToast yang sudah ada di file ini
    return updated;
  };

  // 3b. Admin PNB Verifikasi MoU Bertanda Tangan & Teruskan ke Mitra Deepublish
  const forwardMouToMitra = async (id) => {
    await api.forwardMouToMitra(id);
    await refreshManuscripts();
    notify('Diteruskan ke Mitra', 'MoU terverifikasi. Naskah berhasil diteruskan ke antrean produksi Mitra Deepublish.', 'success');
  };

  // 4. Mitra Unggah Draft Layout & Cover (FR-07 -> backend: file_draft_layout & file_draft_cover)
  const uploadDraftProduction = async (id, { draftLayout, draftCover }) => {
    const formData = new FormData();
    if (draftLayout instanceof File) formData.append('file_draft_layout', draftLayout);
    if (draftCover instanceof File) formData.append('file_draft_cover', draftCover);
    await api.uploadDraftProduction(id, formData);
    await refreshManuscripts();
    notify(
      'Draft Berhasil Diunggah',
      'Notifikasi email otomatis atas nama PNB Press telah dikirimkan ke Penulis.',
      'success'
    );
  };

  // 5. Penulis Mengajukan Revisi Draft
  const submitRevisionNotes = async (id, catatan) => {
    await api.requestRevision(id, catatan);
    await refreshManuscripts();
    notify('Catatan Revisi Terkirim', 'Status naskah beralih ke "Revisi Draft".', 'warning');
  };

  // 6. Penulis Menyetujui Draft (ACC)
  const accDraft = async (id) => {
    await api.accDraft(id);
    await refreshManuscripts();
    notify('Draft Disetujui (ACC)', 'Silakan lakukan transfer & unggah bukti pembayaran administrasi.', 'success');
  };

  // 7. Penulis Mengunggah Bukti Pembayaran Administrasi (FR-10 -> backend: file_bukti_bayar)
  const uploadPaymentReceipt = async (id, fileOrName) => {
    const formData = new FormData();
    if (fileOrName instanceof File) {
      formData.append('file_bukti_bayar', fileOrName);
    }
    await api.uploadPaymentReceipt(id, formData);
    await refreshManuscripts();
    notify('Bukti Bayar Diunggah', 'Bukti pembayaran menunggu verifikasi oleh Admin PNB Press.', 'info');
  };

  // 8. Admin Memvalidasi Pembayaran & Publikasi Pra-ISBN
  const validatePaymentAndPublish = async (id, { isPublished = true, catatan = null } = {}) => {
    await api.validatePaymentAndPublish(id, isPublished, catatan);
    await refreshManuscripts();
    notify('Pembayaran Divalidasi', 'Naskah masuk status "Proses Pengajuan ISBN".', 'success');
  };

  // 9. Mitra Input ISBN Final
  const inputFinalIsbn = async (id, isbnNumber) => {
    await api.inputFinalIsbn(id, isbnNumber);
    await refreshManuscripts();
    notify('ISBN Resmi Terbit', `Buku resmi diterbitkan dengan nomor ISBN ${isbnNumber}!`, 'success');
  };

  // 10. Update Informasi Katalog
  const updateCatalogDetails = async (id, { coverFinal, sinopsis, harga, isPublished }) => {
    await api.updateCatalogDetails(id, {
      file_cover_final: coverFinal,
      sinopsis,
      harga: harga !== undefined ? Number(harga) : undefined,
      is_published: isPublished !== undefined ? Boolean(isPublished) : undefined,
    });
    await refreshManuscripts();
    notify('Katalog Diperbarui', 'Data buku pada katalog publik berhasil disimpan.', 'info');
  };

  const resetToSeed = useCallback(() => {
    refreshManuscripts();
  }, [refreshManuscripts]);

  const contextValue = useMemo(
    () => ({
      manuscripts,
      loading,
      refreshManuscripts,
      submitManuscript,
      approveAndUploadMou,
      requestInitialRevision,
      reuploadInitialNaskah,
      uploadSignedMou,
      forwardMouToMitra,
      uploadDraftProduction,
      submitRevisionNotes,
      accDraft,
      uploadPaymentReceipt,
      validatePaymentAndPublish,
      inputFinalIsbn,
      updateCatalogDetails,
      resetToSeed,
      notification,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [manuscripts, loading, refreshManuscripts, notification]
  );

  return (
    <ManuscriptContext.Provider value={contextValue}>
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

// Custom hook to use the ManuscriptContext
export function useManuscripts() {
  return useContext(ManuscriptContext);
}