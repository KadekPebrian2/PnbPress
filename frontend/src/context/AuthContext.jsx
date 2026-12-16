import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { googleLogout } from '@react-oauth/google';
import { api, getAuthToken, setAuthToken } from '../services/api';

const AuthContext = createContext();

export const ROLES = {
  PENULIS: 'penulis',
  ADMIN: 'admin_pnb',
  MITRA: 'mitra',
  DIREKTUR: 'direktur',
  GUEST: 'guest',
};

const DEFAULT_DEMO_PW = import.meta.env.VITE_DEFAULT_DEMO_PASSWORD || '123456';

export const USER_PROFILES = {
  [ROLES.PENULIS]: {
    role: ROLES.PENULIS,
    roleLabel: 'Penulis (Civitas & Umum)',
    name: 'Penulis PNB Press',
    email: 'penulis@pnb.ac.id',
    username: 'penulis',
    password: DEFAULT_DEMO_PW,
    idNumber: '-',
    dept: 'Penulis Mandiri',
    avatar: 'PN',
    portalTitle: 'Author Portal PNB Press',
    description: 'Pengajuan naskah baru, monitoring 8 status alur penerbitan, tandatangan MoU, review draft layout/cover, dan unggah bukti bayar.'
  },
  [ROLES.ADMIN]: {
    role: ROLES.ADMIN,
    roleLabel: 'Admin PNB Press',
    name: 'Admin PNB Press',
    email: 'admin@pnb.ac.id',
    username: 'admin',
    password: DEFAULT_DEMO_PW,
    idNumber: 'NIP 198504122010121003',
    dept: 'Sekretariat Redaksi PNB Press',
    avatar: 'AP',
    portalTitle: 'Portal Admin PNB Press',
    description: 'Verifikasi kelayakan naskah masuk, tinjauan hasil skor AI (NLP & Sugeno Fuzzy), unggah template MoU, validasi bukti transfer, dan publikasi pra-ISBN.'
  },
  [ROLES.MITRA]: {
    role: ROLES.MITRA,
    roleLabel: 'Mitra Penerbitan (Deepublish)',
    name: 'Tim Produksi Deepublish',
    email: 'mitra@deepublish.co.id',
    username: 'mitra',
    password: DEFAULT_DEMO_PW,
    idNumber: 'ID Mitra: DP-PNB-2025',
    dept: 'Mitra Penerbitan & Percetakan',
    avatar: 'DP',
    portalTitle: 'Portal Mitra Deepublish',
    description: 'Antrean produksi naskah MoU, unggah Draft Layout & Cover (white-label email notifikasi PNB Press), revisi draft, dan input nomor ISBN Perpusnas.'
  },
  [ROLES.DIREKTUR]: {
    role: ROLES.DIREKTUR,
    roleLabel: 'Direktur Politeknik Negeri Bali',
    name: 'Direktur PNB',
    email: 'direktur@pnb.ac.id',
    username: 'direktur',
    password: DEFAULT_DEMO_PW,
    idNumber: 'NIP 197203151998021001',
    dept: 'Pimpinan Institusi Politeknik Negeri Bali',
    avatar: 'DIR',
    portalTitle: 'Dashboard Eksekutif Direktur',
    description: 'Statistik produktivitas 8 jurusan, total penulis & buku terbit, filter jurusan/periode, dan ekspor laporan Excel/CSV & PDF.'
  }
};

export const DUMMY_ACCOUNTS = [
  {
    role: ROLES.PENULIS,
    label: 'Penulis (Civitas / Umum)',
    badge: 'Penulis',
    name: 'Penulis PNB Press',
    email: 'penulis@pnb.ac.id',
    username: 'penulis',
    password: DEFAULT_DEMO_PW,
    avatar: 'PN',
    avatarBg: '#1e3a8a',
    nip: 'Civitas / Umum',
    aliases: ['penulis', 'penulis@pnb.ac.id']
  },
  {
    role: ROLES.ADMIN,
    label: 'Admin PNB Press (Internal)',
    badge: 'Admin PNB',
    name: 'Admin PNB Press',
    email: 'admin@pnb.ac.id',
    username: 'admin',
    password: DEFAULT_DEMO_PW,
    avatar: 'AP',
    avatarBg: '#d97706',
    nip: 'Sekretariat Redaksi PNB',
    aliases: ['admin', 'admin@pnb.ac.id', 'admin_pnb']
  },
  {
    role: ROLES.MITRA,
    label: 'Mitra Produksi (Deepublish)',
    badge: 'Mitra',
    name: 'Tim Produksi Deepublish',
    email: 'mitra@deepublish.co.id',
    username: 'mitra',
    password: DEFAULT_DEMO_PW,
    avatar: 'DP',
    avatarBg: '#059669',
    nip: 'Mitra Percetakan & Layout',
    aliases: ['mitra', 'mitra@deepublish.co.id']
  },
  {
    role: ROLES.DIREKTUR,
    label: 'Direktur Politeknik Negeri Bali',
    badge: 'Direktur',
    name: 'Direktur PNB',
    email: 'direktur@pnb.ac.id',
    username: 'direktur',
    password: DEFAULT_DEMO_PW,
    avatar: 'DIR',
    avatarBg: '#0c1a52',
    nip: 'Pimpinan Institusi',
    aliases: ['direktur', 'direktur@pnb.ac.id']
  }
];

function buildInitials(nama) {
  return (
    nama
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'PN'
  );
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('pnb_user');
      if (savedUser && getAuthToken()) {
        return JSON.parse(savedUser);
      }
    } catch {
      // Abaikan error localStorage
    }
    return null;
  });
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [viewPublicLanding, setViewPublicLanding] = useState(() => {
    try {
      return !(localStorage.getItem('pnb_user') && getAuthToken());
    } catch {
      return true;
    }
  });
  const [authMode, setAuthMode] = useState('login');
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const timerRef = useRef(null);

  const openAuthPage = (mode = 'login') => {
    setAuthMode(mode);
    setViewPublicLanding(false);
  };

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    api
      .getMe()
      .then((user) => {
        const nama = user.nama || user.email.split('@')[0];
        const profile = {
          ...(USER_PROFILES[user.role] || USER_PROFILES[ROLES.PENULIS]),
          id: user.id,
          role: user.role,
          name: nama,
          email: user.email,
          avatar: buildInitials(nama),
          picture: user.picture || null,
        };
        setCurrentUser(profile);
        localStorage.setItem('pnb_user', JSON.stringify(profile));
      })
      .catch(() => {
        setAuthToken(null);
        localStorage.removeItem('pnb_user');
        setCurrentUser(null);
      });
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setToastVisible(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  };

  const applySession = (profile) => {
    setCurrentUser(profile);
    // Penulis diarahkan ke halaman publik terlebih dahulu setelah login/signup;
    // peran internal (Admin, Mitra, Direktur) langsung ke portal kerjanya.
    setViewPublicLanding(profile.role === ROLES.PENULIS);
    showToast(`Masuk sebagai ${profile.name}`);
  };

  const loginWithCredentials = async (identifier, password) => {
    try {
      const data = await api.login(identifier.trim(), password);
      const nama = data.user.nama || data.user.email.split('@')[0];
      const profile = {
        ...(USER_PROFILES[data.user.role] || USER_PROFILES[ROLES.PENULIS]),
        id: data.user.id,
        role: data.user.role,
        name: nama,
        email: data.user.email,
        avatar: buildInitials(nama),
        picture: data.user.picture || null,
      };
      setAuthToken(data.access_token);
      localStorage.removeItem('pnb_press_manuscripts_v2');
      localStorage.setItem('pnb_user', JSON.stringify(profile));
      applySession(profile);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err.message || 'Email/Username atau kata sandi salah. Pastikan akun terdaftar di database.',
      };
    }
  };

  // Jika tombol cepat demo diklik, tetap login ke backend API asli agar mendapat JWT
  const login = async (role, customProfile = null) => {
    if (customProfile) {
      applySession(customProfile);
      return { ok: true };
    }
    const target = USER_PROFILES[role];
    if (!target) return { ok: false, error: 'Akun demo tidak ditemukan.' };
    const res = await loginWithCredentials(target.email, target.password);
    if (!res.ok) {
      showToast(res.error);
    }
    return res;
  };

  const loginWithGoogle = async (credential) => {
    const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

    let response;
    try {
      response = await fetch(`${apiUrl}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
    } catch {
      throw new Error('Tidak dapat terhubung ke server backend. Pastikan server backend (port 8000) sedang berjalan.');
    }

    const rawText = await response.text();
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = {};
    }

    if (!response.ok) {
      throw new Error(data.detail || `Login dengan Google gagal (HTTP ${response.status}).`);
    }

    const namaPenulis = data.user.nama || data.user.email.split('@')[0];
    const googleProfile = {
      ...USER_PROFILES[ROLES.PENULIS],
      id: data.user.id,
      role: data.user.role || ROLES.PENULIS,
      name: namaPenulis,
      email: data.user.email,
      dept: 'Penulis Mandiri',
      avatar: buildInitials(namaPenulis),
      picture: data.user.picture || null,
    };

    setAuthToken(data.access_token);
    localStorage.removeItem('access_token');
    localStorage.removeItem('pnb_press_manuscripts_v2');
    localStorage.setItem('pnb_user', JSON.stringify(googleProfile));

    applySession(googleProfile);
    return googleProfile;
  };

  // Daftar akun baru -> otomatis login dan diarahkan ke halaman publik
  const registerAccount = async (name, email, password) => {
    const data = await api.registerPenulis({
      nama: name.trim(),
      email: email.trim(),
      password,
      confirm_password: password,
    });
    const namaPenulis = data.user?.nama || name.trim();
    const profile = {
      ...USER_PROFILES[ROLES.PENULIS],
      id: data.user?.id,
      role: data.user?.role || ROLES.PENULIS,
      name: namaPenulis,
      email: data.user?.email || email.trim().toLowerCase(),
      dept: 'Penulis Mandiri',
      avatar: buildInitials(namaPenulis),
      picture: data.user?.picture || null,
    };
    setAuthToken(data.access_token);
    localStorage.removeItem('pnb_press_manuscripts_v2');
    localStorage.setItem('pnb_user', JSON.stringify(profile));
    setCurrentUser(profile);
    setViewPublicLanding(true);
    showToast(`Pendaftaran berhasil! Selamat datang, ${profile.name}`);
  };

  // Tampilkan pop-up konfirmasi saat tombol Keluar ditekan
  const logout = () => {
    setLogoutModalOpen(true);
  };

  // Eksekusi keluar setelah pengguna menekan "Ya, Keluar"
  const confirmLogout = () => {
    setLogoutModalOpen(false);
    try {
      googleLogout();
    } catch {
      // Abaikan jika Google GIS belum terinisialisasi
    }
    setAuthToken(null);
    localStorage.removeItem('access_token');
    localStorage.removeItem('pnb_user');
    localStorage.removeItem('pnb_press_manuscripts_v2');
    setCurrentUser(null);
    setViewPublicLanding(false);
    showToast('Anda keluar dari sesi');
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        login,
        loginWithGoogle,
        loginWithCredentials,
        registerAccount,
        logout,
        confirmLogout,
        showToast,
        viewPublicLanding,
        setViewPublicLanding,
        authMode,
        setAuthMode,
        openAuthPage,
      }}
    >
      {children}

      {/* POP-UP KONFIRMASI KELUAR (GLOBAL UNTUK SEMUA PORTAL) */}
      {logoutModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(2px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '16px',
          }}
          onClick={() => setLogoutModalOpen(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              maxWidth: '400px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
              textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: '#fef2f2',
                color: '#dc2626',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '12px',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </div>
            <h3 style={{ margin: '0 0 8px', fontSize: '18px', color: '#0f172a' }}>
              Konfirmasi Keluar
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '14px', color: '#475569', lineHeight: '1.5' }}>
              Apakah Anda yakin ingin keluar dari akun <b>{currentUser?.name || 'ini'}</b>?
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={`toast ${toastVisible ? 'on' : ''}`} role="status" aria-live="polite">
        {toastMessage}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}