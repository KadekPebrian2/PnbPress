import React, { createContext, useContext, useState, useRef } from 'react';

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
    name: 'Dr. Ir. I Made Kertayasa, M.T.',
    email: 'penulis@pnb.ac.id',
    username: 'penulis',
    password: DEFAULT_DEMO_PW,
    idNumber: 'NIDN 0014087801',
    dept: 'Teknik Mesin PNB',
    avatar: 'MK',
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
    name: 'Dr. Ir. I Made Kertayasa, M.T.',
    email: 'penulis@pnb.ac.id',
    username: 'penulis',
    password: DEFAULT_DEMO_PW,
    avatar: 'MK',
    avatarBg: '#1e3a8a',
    nip: 'NIDN 0014087801 (Teknik Mesin)',
    aliases: ['penulis', 'penulis@pnb.ac.id', 'kertayasa@pnb.ac.id', 'user@pnb.ac.id']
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
    nip: 'NIP 198504122010121003 (Redaksi PNB)',
    aliases: ['admin', 'admin@pnb.ac.id', 'admin.press@pnb.ac.id', 'admin_pnb']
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
    aliases: ['mitra', 'mitra@deepublish.co.id', 'mitra@pnb.ac.id', 'deepublish']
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

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [viewPublicLanding, setViewPublicLanding] = useState(false);
  const [registeredUsers, setRegisteredUsers] = useState(() => {
    try {
      const saved = localStorage.getItem('pnb_press_registered_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Abaikan error localStorage
    }
    return [];
  });
  const timerRef = useRef(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setToastVisible(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  };

  const login = (role, customProfile = null) => {
    const profile = customProfile || USER_PROFILES[role];
    if (profile) {
      setCurrentUser(profile);
      setViewPublicLanding(false);
      showToast(`Masuk sebagai ${profile.roleLabel}`);
    }
  };

  const loginWithGoogle = async (credential) => {
    const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

    const response = await fetch(`${apiUrl}/auth/google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ credential }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || 'Login dengan Google gagal.');
    }

    const namaPenulis = data.user.nama || data.user.email.split('@')[0];
    const inisial =
      namaPenulis
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || 'PN';

    const googleProfile = {
      ...USER_PROFILES[ROLES.PENULIS],
      id: data.user.id,
      name: namaPenulis,
      email: data.user.email,
      dept: 'Penulis Mandiri',
      avatar: inisial,
    };

    localStorage.setItem('access_token', data.access_token);
    localStorage.setItem('pnb_user', JSON.stringify(googleProfile));
    login(ROLES.PENULIS, googleProfile);

    return googleProfile;
  };

  const loginWithCredentials = (identifier, password) => {
    const id = identifier.trim().toLowerCase();
    const matchedDummy = DUMMY_ACCOUNTS.find(
      (acc) => acc.aliases.includes(id) && (password === acc.password || password === `${acc.username}123`)
    );
    if (matchedDummy) {
      login(matchedDummy.role);
      return { ok: true };
    }

    const matchedRegistered = registeredUsers.find(
      (u) => u.email.toLowerCase() === id && u.password === password
    );
    if (matchedRegistered) {
      login(ROLES.PENULIS, {
        ...USER_PROFILES[ROLES.PENULIS],
        name: matchedRegistered.name,
        email: matchedRegistered.email,
        dept: matchedRegistered.dept || 'Penulis Mandiri',
        avatar: matchedRegistered.name
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0].toUpperCase())
          .join('')
      });
      return { ok: true };
    }

    return {
      ok: false,
      error: 'Email/Username atau kata sandi tidak cocok. Gunakan salah satu akun demo di bawah.'
    };
  };

  const registerAccount = (name, email, password, dept = 'Penulis Mandiri / Umum') => {
    const newUser = { name: name.trim(), email: email.trim(), password, dept };
    setRegisteredUsers((prev) => {
      const next = [...prev, newUser];
      try {
        localStorage.setItem('pnb_press_registered_users', JSON.stringify(next));
      } catch {
        // Abaikan error quota
      }
      return next;
    });
    login(ROLES.PENULIS, {
      ...USER_PROFILES[ROLES.PENULIS],
      name: newUser.name,
      email: newUser.email,
      dept: newUser.dept,
      avatar: newUser.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || 'PN'
    });
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('pnb_user');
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
        showToast,
        viewPublicLanding,
        setViewPublicLanding,
      }}
    >
      {children}
      <div className={`toast ${toastVisible ? 'on' : ''}`} role="status" aria-live="polite">
        {toastMessage}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}