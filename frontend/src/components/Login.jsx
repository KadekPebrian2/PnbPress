import React, { useState, useEffect } from 'react';
import { useAuth, DUMMY_ACCOUNTS } from '../context/AuthContext';
import PnbEmblem from './PnbEmblem';
import { GoogleLogin } from '@react-oauth/google';

function GoogleIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function Login() {
  const { login, loginWithCredentials, registerAccount, setViewPublicLanding, showToast, loginWithGoogle, authMode } = useAuth();
  const enableGoogleLogin = import.meta.env.VITE_ENABLE_GOOGLE_LOGIN === 'true';
  const [mode, setMode] = useState(authMode || 'login'); // 'login' | 'register'

  useEffect(() => {
    if (authMode === 'login' || authMode === 'register') {
      setMode(authMode);
    }
  }, [authMode]);
  const [googleOpen, setGoogleOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginError, setLoginError] = useState('');

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regAgree, setRegAgree] = useState(false);
  const [regError, setRegError] = useState('');

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    const res = await loginWithCredentials(identifier, password);
    if (!res.ok) {
      setLoginError(res.error);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoginError('');
    setRegError('');
    if (!credentialResponse?.credential) {
      const msg = 'Token Google tidak diterima dari browser.';
      setLoginError(msg);
      setRegError(msg);
      showToast(msg);
      return;
    }
    setGoogleLoading(true);
    try {
      await loginWithGoogle(credentialResponse.credential);
    } catch (err) {
      const msg = err.message || 'Login dengan Google gagal.';
      setLoginError(msg);
      setRegError(msg);
      showToast(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError('');

    if (!regName.trim() || !regEmail.trim()) {
      setRegError('Nama lengkap dan email wajib diisi.');
      return;
    }
    if (regPass.length < 6) {
      setRegError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (regPass !== regConfirm) {
      setRegError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    if (!regAgree) {
      setRegError('Silakan centang persetujuan Syarat & Ketentuan terlebih dahulu.');
      return;
    }

    try {
      const registeredEmail = regEmail.trim();
      await registerAccount(regName, registeredEmail, regPass);

      // Bersihkan form pendaftaran; AuthContext otomatis masuk & mengarahkan ke halaman publik
      setRegName('');
      setRegEmail('');
      setRegPass('');
      setRegConfirm('');
      setRegAgree(false);
      setLoginError('');
    } catch (err) {
      setRegError(err.message || 'Gagal mendaftarkan akun baru.');
    }
  };

  const fillDummy = (acc) => {
    setMode('login');
    setIdentifier(acc.email);
    setPassword(acc.password);
    setLoginError('');
    showToast(`Data akun ${acc.badge} diisi (${acc.email})`);
  };

  return (
    <div className="auth-page">
      <style>{`
        .auth-page {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: radial-gradient(900px 420px at 15% 15%, rgba(219, 228, 255, 0.7), transparent 60%),
                      radial-gradient(800px 400px at 85% 20%, rgba(219, 228, 255, 0.6), transparent 60%),
                      #f4f6fc;
          font-family: Inter, system-ui, sans-serif;
          color: #111827;
        }
        .auth-top {
          height: 60px;
          background: linear-gradient(90deg, #10205f 0%, #1e3a8a 60%, #14246b 100%);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 clamp(16px, 4vw, 40px);
          box-shadow: 0 4px 18px rgba(12, 26, 82, 0.18);
        }
        .auth-brand {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .auth-brand-icon {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          background: #fff;
          display: grid;
          place-items: center;
        }
        .auth-brand b {
          display: block;
          font-size: 14px;
          font-weight: 700;
          letter-spacing: -0.2px;
          line-height: 1.1;
        }
        .auth-brand small {
          display: block;
          font-size: 9px;
          letter-spacing: 0.4px;
          color: #c7d3f5;
          margin-top: 1px;
        }
        .auth-pub-btn {
          border: 1px solid rgba(255, 255, 255, 0.28);
          background: rgba(255, 255, 255, 0.1);
          color: #fff;
          padding: 7px 14px;
          border-radius: 999px;
          font: 500 12px Inter, sans-serif;
          cursor: pointer;
          transition: background .2s, transform .2s;
        }
        .auth-pub-btn:hover {
          background: rgba(255, 255, 255, 0.2);
          transform: translateY(-1px);
        }
        .auth-main {
          flex: 1;
          display: grid;
          place-items: center;
          padding: 28px 16px;
        }
        @keyframes authCardIn {
          from { opacity: 0; transform: translateY(16px) scale(.985); }
          to { opacity: 1; transform: none; }
        }
        .auth-card {
          width: 100%;
          max-width: 460px;
          background: #ffffff;
          border: 1px solid rgba(229, 231, 235, 0.9);
          border-radius: 18px;
          padding: 26px 28px 22px;
          box-shadow: 0 20px 50px -18px rgba(12, 26, 82, 0.18), 0 2px 6px rgba(0, 0, 0, 0.03);
          animation: authCardIn .45s cubic-bezier(.22, .8, .3, 1) both;
        }
        .auth-logo-wrap {
          display: flex;
          justify-content: center;
          margin-bottom: 18px;
        }
        .auth-logo-img {
          height: 58px;
          width: auto;
          object-fit: contain;
          border-radius: 4px;
          border: 1px solid #d1d5db;
        }
        .auth-tabs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          background: #f3f4f8;
          padding: 4px;
          border-radius: 10px;
          margin-bottom: 18px;
          gap: 4px;
        }
        .auth-tab {
          border: 0;
          background: transparent;
          padding: 9px 10px;
          border-radius: 8px;
          font: 600 12.5px Inter, sans-serif;
          color: #6b7280;
          cursor: pointer;
          transition: all .2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }
        .auth-tab.on {
          background: #ffffff;
          color: #0c1a52;
          box-shadow: 0 2px 8px rgba(12, 26, 82, 0.08);
        }
        .auth-field {
          display: grid;
          gap: 5px;
          margin-bottom: 13px;
        }
        .auth-label {
          font-size: 11.5px;
          font-weight: 600;
          color: #374151;
        }
        .auth-label span {
          color: #dc2626;
        }
        .auth-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .auth-input-icon {
          position: absolute;
          left: 11px;
          color: #9ca3af;
          font-size: 13px;
          pointer-events: none;
          display: flex;
        }
        .auth-input {
          width: 100%;
          padding: 10px 36px 10px 34px;
          border: 1px solid #e5e7eb;
          border-radius: 9px;
          font: 13px Inter, sans-serif;
          color: #111827;
          background: #fff;
          outline: 0;
          transition: border-color .2s, box-shadow .2s;
        }
        .auth-input:focus {
          border-color: #1e3a8a;
          box-shadow: 0 0 0 3px #e8ecf7;
        }
        .auth-eye {
          position: absolute;
          right: 10px;
          border: 0;
          background: none;
          cursor: pointer;
          color: #9ca3af;
          font-size: 14px;
          padding: 2px 4px;
        }
        .auth-eye:hover {
          color: #374151;
        }
        .auth-row2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }
        .auth-meta {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12px;
          margin: 2px 0 14px;
        }
        .auth-check {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #4b5563;
          font-size: 11.5px;
          cursor: pointer;
        }
        .auth-check input {
          accent-color: #1e3a8a;
          width: 14px;
          height: 14px;
        }
        .auth-link {
          color: #1e3a8a;
          font-weight: 600;
          font-size: 11.5px;
          text-decoration: none;
          cursor: pointer;
          background: none;
          border: 0;
        }
        .auth-link:hover {
          text-decoration: underline;
        }
        .auth-submit {
          width: 100%;
          padding: 11px 16px;
          border-radius: 10px;
          border: 0;
          background: #0c1a52;
          color: #fff;
          font: 600 13.5px Inter, sans-serif;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: background .2s, transform .15s;
          box-shadow: 0 6px 16px -6px rgba(12, 26, 82, 0.55);
        }
        .auth-submit:hover {
          background: #1e3a8a;
          transform: translateY(-1px);
        }
        .auth-div {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 14px 0;
          font-size: 11px;
          color: #9ca3af;
        }
        .auth-div::before,
        .auth-div::after {
          content: "";
          flex: 1;
          height: 1px;
          background: #e5e7eb;
        }
        .auth-google {
          width: 100%;
          padding: 10px 14px;
          border-radius: 10px;
          border: 1px solid #e5e7eb;
          background: #fff;
          color: #374151;
          font: 600 13px Inter, sans-serif;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          transition: background .2s, border-color .2s;
        }
        .auth-google:hover {
          background: #f9fafb;
          border-color: #d1d5db;
        }
        .auth-switch {
          text-align: center;
          font-size: 11.5px;
          color: #6b7280;
          margin-top: 14px;
        }
        .auth-err {
          background: #fee2e2;
          color: #991b1b;
          border: 1px solid #fecaca;
          border-radius: 8px;
          padding: 8px 11px;
          font-size: 11.5px;
          margin-bottom: 12px;
        }
        /* Dummy Accounts Section */
        .auth-dummy {
          margin-top: 16px;
          padding-top: 14px;
          border-top: 1px dashed #e5e7eb;
        }
        .auth-dummy-hd {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 11px;
          font-weight: 700;
          color: #1e3a8a;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin-bottom: 8px;
        }
        .auth-dummy-list {
          display: grid;
          gap: 7px;
        }
        .auth-dummy-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 8px 10px;
          border-radius: 10px;
          background: #f8faff;
          border: 1px solid #e2e8f6;
          font-size: 11.5px;
        }
        .auth-dummy-info b {
          display: block;
          color: #111827;
          font-size: 12px;
        }
        .auth-dummy-info span {
          color: #6b7280;
          font-size: 10.5px;
          font-family: ui-monospace, monospace;
        }
        .auth-dummy-acts {
          display: flex;
          gap: 5px;
          flex: none;
        }
        .auth-mini-btn {
          border: 1px solid #d1d5db;
          background: #fff;
          color: #374151;
          padding: 4px 9px;
          border-radius: 7px;
          font: 600 11px Inter, sans-serif;
          cursor: pointer;
          transition: .15s;
        }
        .auth-mini-btn:hover {
          background: #eef2ff;
          border-color: #1e3a8a;
          color: #1e3a8a;
        }
        .auth-mini-btn.go {
          background: #1e3a8a;
          border-color: #1e3a8a;
          color: #fff;
        }
        .auth-mini-btn.go:hover {
          background: #0c1a52;
        }
        .auth-foot {
          height: 44px;
          background: linear-gradient(90deg, #10205f 0%, #1e3a8a 60%, #14246b 100%);
          color: #c7d3f5;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 clamp(16px, 4vw, 40px);
          font-size: 11.5px;
        }
        /* Google Account Chooser Modal (Screen 3) */
        .g-overlay {
          position: fixed;
          inset: 0;
          background: rgba(31, 41, 55, 0.72);
          backdrop-filter: blur(3px);
          display: grid;
          place-items: center;
          z-index: 100;
          padding: 16px;
          animation: authFade .2s ease;
        }
        @keyframes authFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .g-modal {
          width: 100%;
          max-width: 390px;
          background: #fff;
          border-radius: 16px;
          padding: 26px 24px 20px;
          box-shadow: 0 25px 60px rgba(0, 0, 0, 0.35);
          animation: authCardIn .25s cubic-bezier(.22, .8, .3, 1);
        }
        .g-head {
          text-align: center;
          margin-bottom: 18px;
        }
        .g-head h3 {
          font-size: 18px;
          font-weight: 600;
          color: #111827;
          margin: 10px 0 4px;
        }
        .g-head p {
          font-size: 12.5px;
          color: #6b7280;
        }
        .g-acc-list {
          border-top: 1px solid #f1f3f4;
        }
        .g-acc-row {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 12px 6px;
          border: 0;
          border-bottom: 1px solid #f1f3f4;
          background: none;
          cursor: pointer;
          text-align: left;
          border-radius: 8px;
          transition: background .15s;
        }
        .g-acc-row:hover {
          background: #f8fafc;
        }
        .g-avatar {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          color: #fff;
          display: grid;
          place-items: center;
          font-weight: 700;
          font-size: 12px;
          flex: none;
        }
        .g-acc-meta {
          flex: 1;
          min-width: 0;
        }
        .g-acc-meta b {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: #111827;
        }
        .g-acc-meta small {
          display: block;
          font-size: 11.5px;
          color: #6b7280;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .g-badge {
          font-size: 10px;
          padding: 1px 6px;
          border-radius: 99px;
          background: #dbeafe;
          color: #1e40af;
          font-weight: 600;
        }
        .g-note {
          font-size: 11px;
          color: #6b7280;
          line-height: 1.5;
          margin-top: 14px;
        }
        .g-foot {
          display: flex;
          justify-content: flex-end;
          margin-top: 14px;
        }
        @media (max-width: 500px) {
          .auth-card { padding: 20px 18px; }
          .auth-row2 { grid-template-columns: 1fr; }
          .auth-foot { justify-content: center; text-align: center; }
          .auth-foot span:last-child { display: none; }
        }
      `}</style>

      {/* Top Navy Header */}
      <header className="auth-top">
        <div className="auth-brand">
          <PnbEmblem height={38} />
        </div>

        <button type="button" className="auth-pub-btn" onClick={() => setViewPublicLanding(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          <span>Website Publik →</span>
        </button>
      </header>

      {/* Main Centered Login / Register Card */}
      <main className="auth-main">
        <div className="auth-card">
          {/* Official Banner Logo */}
          <div className="auth-logo-wrap">
            <img
              src="/pnb-press-logo.jpg"
              alt="PNB Press - Politeknik Negeri Bali"
              className="auth-logo-img"
            />
          </div>

          {/* 2 Tabs: Masuk ke Akun | Daftar Akun Baru */}
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'on' : ''}`}
              onClick={() => { setMode('login'); setLoginError(''); }}
            >
              Masuk ke Akun
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'on' : ''}`}
              onClick={() => { setMode('register'); setRegError(''); }}
            >
              Daftar Akun Baru
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit}>
              {loginError && <div className="auth-err">{loginError}</div>}

              <div className="auth-field">
                <label className="auth-label">
                  Nama Pengguna / Email <span>*</span>
                </label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  </span>
                  <input
                    className="auth-input"
                    type="text"
                    placeholder="penulis@pnb.ac.id / admin@pnb.ac.id / direktur@pnb.ac.id"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label className="auth-label">
                  Kata Sandi <span>*</span>
                </label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  </span>
                  <input
                    className="auth-input"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Masukkan kata sandi (123456)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye"
                    aria-label="Tampilkan sandi"
                    onClick={() => setShowPass(!showPass)}
                  >
                    {showPass ? (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    ) : (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="auth-meta">
                <label className="auth-check">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  Ingat saya
                </label>
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => showToast('Gunakan sandi demo: 123456')}
                >
                  Lupa kata sandi?
                </button>
              </div>

              <button type="submit" className="auth-submit">
                Masuk Sekarang
              </button>

              <div className="auth-div">atau masuk dengan</div>

              {enableGoogleLogin ? (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                  <GoogleLogin
                    key="google-login"
                    onSuccess={handleGoogleSuccess}
                    onError={() => {
                      const msg = 'Autentikasi Google dibatalkan atau gagal.';
                      setLoginError(msg);
                      showToast(msg);
                    }}
                    theme="outline"
                    size="large"
                    text="signin_with"
                    shape="rectangular"
                    width="400"
                  />
                  {googleLoading && (
                    <span style={{ fontSize: '12px', color: '#475569' }}>Memverifikasi akun Google...</span>
                  )}
                </div>
              ) : (
                <button type="button" className="auth-google" onClick={() => setGoogleOpen(true)}>
                  <GoogleIcon />
                  <span>Masuk dengan Akun Google</span>
                </button>
              )}

              <div className="auth-switch">
                Belum punya akun?{' '}
                <button type="button" className="auth-link" onClick={() => setMode('register')}>
                  Daftar sekarang
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit}>
              {regError && <div className="auth-err">{regError}</div>}

              <div className="auth-field">
                <label className="auth-label">
                  Nama Lengkap &amp; Gelar <span>*</span>
                </label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  </span>
                  <input
                    className="auth-input"
                    type="text"
                    placeholder="Contoh: Dr. I Wayan Sutama, M.T."
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label className="auth-label">
                  Alamat Email Institusi / Publik <span>*</span>
                </label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                  </span>
                  <input
                    className="auth-input"
                    type="email"
                    placeholder="nama@pnb.ac.id"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="auth-row2">
                <div className="auth-field">
                  <label className="auth-label">
                    Kata Sandi <span>*</span>
                  </label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    </span>
                    <input
                      className="auth-input"
                      type={showRegPass ? 'text' : 'password'}
                      placeholder="Min. 4 karakter"
                      value={regPass}
                      onChange={(e) => setRegPass(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="auth-eye"
                      onClick={() => setShowRegPass(!showRegPass)}
                    >
                      {showRegPass ? (
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                </div>

                <div className="auth-field">
                  <label className="auth-label">
                    Konfirmasi Sandi <span>*</span>
                  </label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    </span>
                    <input
                      className="auth-input"
                      type={showRegConfirm ? 'text' : 'password'}
                      placeholder="Ulangi sandi"
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="auth-eye"
                      onClick={() => setShowRegConfirm(!showRegConfirm)}
                    >
                      {showRegConfirm ? (
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ margin: '2px 0 14px' }}>
                <label className="auth-check" style={{ alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={regAgree}
                    onChange={(e) => setRegAgree(e.target.checked)}
                    style={{ marginTop: '2px' }}
                  />
                  <span>
                    Saya menyetujui <b style={{ color: '#1e3a8a' }}>Syarat &amp; Ketentuan</b> dan{' '}
                    <b style={{ color: '#1e3a8a' }}>Kebijakan Privasi</b> PNB Press
                  </span>
                </label>
              </div>

              <button type="submit" className="auth-submit">
                Daftar Sekarang
              </button>

              <div className="auth-div">atau daftar melalui</div>

            {enableGoogleLogin && (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', marginTop: '8px' }}>
              <GoogleLogin
                key="google-register"
                onSuccess={handleGoogleSuccess}
                onError={() => {
                  const msg = 'Autentikasi Google dibatalkan atau gagal.';
                  setRegError(msg);
                  showToast(msg);
                }}
                theme="outline"
                size="large"
                text="signup_with"
                shape="rectangular"
                width="400"
              />
              {googleLoading && (
                <span style={{ fontSize: '12px', color: '#475569' }}>Memverifikasi akun Google...</span>
              )}
            </div>
          )}

              <div className="auth-switch">
                Sudah memiliki akun?{' '}
                <button type="button" className="auth-link" onClick={() => setMode('login')}>
                  Masuk sekarang
                </button>
              </div>
            </form>
          )}

          {/* Dummy Accounts Helper Box */}
          <div className="auth-dummy">
            <div className="auth-dummy-hd">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>
                Akun Demo Sesuai Dokumen PRD (Sandi: 123456)
              </span>
              <span>4 Peran</span>
            </div>
            <div className="auth-dummy-list">
              {DUMMY_ACCOUNTS.map((acc) => (
                <div className="auth-dummy-item" key={acc.role}>
                  <div className="auth-dummy-info">
                    <b>{acc.label}</b>
                    <span>{acc.email} · {acc.nip}</span>
                  </div>
                  <div className="auth-dummy-acts">
                    <button
                      type="button"
                      className="auth-mini-btn"
                      onClick={() => fillDummy(acc)}
                      title="Isi otomatis form login"
                    >
                      Isi
                    </button>
                    <button
                      type="button"
                      className="auth-mini-btn go"
                      onClick={async () => {
                        setLoginError('');
                        const res = await login(acc.role);
                        if (res && !res.ok) setLoginError(res.error);
                      }}
                      title={`Langsung masuk sebagai ${acc.badge}`}
                    >
                      Masuk
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Navy Bar */}
      <footer className="auth-foot">
        <span>© 2026 PNB Press · Politeknik Negeri Bali</span>
        <span>Portal Penerbitan Akademik &amp; Vokasi Terpadu</span>
      </footer>

      {/* Google Account Chooser Modal (Screen 3) */}
      {googleOpen && (
        <div
          className="g-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Pilih akun Google"
          onClick={(e) => {
            if (e.target.classList.contains('g-overlay')) setGoogleOpen(false);
          }}
        >
          <div className="g-modal">
            <div className="g-head">
              <GoogleIcon size={26} />
              <h3>Pilih akun</h3>
              <p>untuk melanjutkan ke <b>PNB Press Politeknik Negeri Bali</b></p>
            </div>

            <div className="g-acc-list">
              {DUMMY_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  className="g-acc-row"
                  onClick={() => {
                    setGoogleOpen(false);
                    login(acc.role);
                  }}
                >
                  <div className="g-avatar" style={{ background: acc.avatarBg }}>
                    {acc.avatar}
                  </div>
                  <div className="g-acc-meta">
                    <b>
                      {acc.name}
                      <span className="g-badge">{acc.badge}</span>
                    </b>
                    <small>{acc.email}</small>
                  </div>
                </button>
              ))}

              <button
                type="button"
                className="g-acc-row"
                onClick={() => {
                  setGoogleOpen(false);
                  setMode('register');
                }}
              >
                <div className="g-avatar" style={{ background: '#f3f4f6', color: '#4b5563' }}>
                  +
                </div>
                <div className="g-acc-meta">
                  <b>Gunakan akun lain</b>
                  <small>Daftar atau masuk dengan email berbeda</small>
                </div>
              </button>
            </div>

            <p className="g-note">
              Untuk melanjutkan, Google akan membagikan nama, alamat email, preferensi bahasa, dan foto profil Anda kepada PNB Press.
            </p>

            <div className="g-foot">
              <button type="button" className="auth-mini-btn" onClick={() => setGoogleOpen(false)}>
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
