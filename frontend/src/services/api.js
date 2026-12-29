/**
 * PNB Press REST API Client
 * Terhubung ke Backend Python FastAPI (/api/v1) sesuai arsitektur PRD.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

const TOKEN_KEY = 'pnb_press_jwt_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (Array.isArray(data.detail)) {
        errMsg = data.detail
          .map((e) => `${e.loc ? e.loc[e.loc.length - 1] + ': ' : ''}${e.msg}`)
          .join(' | ');
      } else if (typeof data.detail === 'string') {
        errMsg = data.detail;
      } else if (data.message) {
        errMsg = data.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(errMsg);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res;
}

export const api = {
  // Auth (FR-01, FR-02)
  registerPenulis: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (identifier, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  getMe: () => request('/auth/me'),

  // Public & Master Data (FR-11, FR-12, FR-13)
  listJurusan: () => request('/jurusan'),
  listPublicKatalog: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/katalog${qs ? `?${qs}` : ''}`);
  },

  // Alur 8 Status Naskah (FR-03 s/d FR-12)
  listNaskah: (statusFilter) =>
    request(`/naskah${statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : ''}`),
  getNaskahDetail: (id) => request(`/naskah/${id}`),
  submitNaskah: (formData) =>
    request('/naskah', { method: 'POST', body: formData }),
  approveAndUploadMou: (id, formData) =>
    request(`/naskah/${id}/approve-mou`, { method: 'POST', body: formData }),
  uploadSignedMou: (id, formData) =>
    request(`/naskah/${id}/upload-mou-signed`, { method: 'POST', body: formData }),
  forwardMouToMitra: (id) =>
    request(`/naskah/${id}/forward-to-mitra`, { method: 'POST' }),
  uploadDraftProduction: (id, formData) =>
    request(`/naskah/${id}/upload-draft`, { method: 'POST', body: formData }),
  requestRevision: (id, catatan_revisi) =>
    request(`/naskah/${id}/request-revision`, {
      method: 'POST',
      body: JSON.stringify({ catatan_revisi }),
    }),
  accDraft: (id) =>
    request(`/naskah/${id}/acc-draft`, { method: 'POST' }),
  uploadPaymentReceipt: (id, formData) =>
    request(`/naskah/${id}/upload-payment`, { method: 'POST', body: formData }),
  validatePaymentAndPublish: (id, is_published = true, catatan = null) =>
    request(`/naskah/${id}/validate-payment`, {
      method: 'POST',
      body: JSON.stringify({ is_published, catatan }),
    }),
  updateCatalogDetails: (id, payload) =>
    request(`/naskah/${id}/catalog`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  inputFinalIsbn: (id, isbn) =>
    request(`/naskah/${id}/input-isbn`, {
      method: 'POST',
      body: JSON.stringify({ isbn }),
    }),

  requestInitialRevision: (id, catatan_revisi) =>
    request(`/naskah/${id}/request-initial-revision`, {
      method: 'POST',
      body: JSON.stringify({ catatan_revisi }),
    }),

  reuploadInitialNaskah: (id, formData) =>
    request(`/naskah/${id}/reupload-initial`, {
      method: 'POST',
      body: formData,
    }),

  // Upload Cover Final Publik & Signed URL Dokumen Privat (Sec 5.4)
  uploadPublicCover: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/files/upload-public-cover', {
      method: 'POST',
      body: fd,
    });
  },
  getSignedUrl: (folder, filename, naskah_id) =>
    request(
      `/files/signed-url?folder=${encodeURIComponent(folder)}&filename=${encodeURIComponent(
        filename
      )}&naskah_id=${encodeURIComponent(naskah_id)}`
    ),
  fetchPrivatePreview: async (folder, filename, naskah_id) => {
    const res = await api.getSignedUrl(folder, filename, naskah_id);
    const targetPath = res?.preview_url || res?.signed_url;
    if (!targetPath) {
      throw new Error('URL pratinjau dokumen tidak tersedia.');
    }
    const baseRoot = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
    const suffix = targetPath.includes('/files/download') ? '&inline=1' : '';
    const fullUrl = targetPath.startsWith('http')
      ? `${targetPath}${suffix}`
      : `${baseRoot}${targetPath}${suffix}`;
    const fileRes = await fetch(fullUrl);
    if (!fileRes.ok) {
      let errMsg = `Gagal memuat pratinjau (${fileRes.status})`;
      try {
        const errData = await fileRes.json();
        if (errData?.detail) errMsg = errData.detail;
      } catch {
        // abaikan jika respons bukan JSON
      }
      throw new Error(errMsg);
    }
    return fileRes;
  },
  fetchPublicFile: (folder, filename) =>
    request(`/files/public/${encodeURIComponent(folder)}/${encodeURIComponent(filename)}`),

  // Chatbot Bantuan Asisten Virtual PNB Press (FR-16: POST /api/chatbot)
  chatbot: async (message, history = []) => {
    const res = await fetch('/api/chatbot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return res.json();
  },

  // Dashboard Direktur & Ekspor Laporan (FR-14, FR-15)
  getDirectorStats: () => request('/director/stats'),
  getDirectorReport: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/director/report${qs ? `?${qs}` : ''}`);
  },
  getExportUrl: (format, params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return `${API_BASE_URL}/director/export/${format}${qs ? `?${qs}` : ''}`;
  },
  downloadDirectorReport: async (format = 'xlsx', params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(
        ([, v]) => v !== undefined && v !== null && v !== '' && v !== 'Semua'
      )
    ).toString();
    const res = await request(`/director/export/${format}${qs ? `?${qs}` : ''}`);
    const blob = await res.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Rekap_PNB_Press.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  },
};