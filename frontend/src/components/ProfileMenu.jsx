import React, { useEffect, useRef, useState } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';

export default function ProfileMenu({ open, onClose, placement = 'top-right' }) {
  const { currentUser, logout, setViewPublicLanding } = useAuth();
  const [avatarError, setAvatarError] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.picture]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        onClose();
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={`role-pop ${placement === 'bottom-left' ? 'bottom-left' : ''}`} ref={ref} role="menu">
      <div className="rp-hd" style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
        {currentUser?.picture && !avatarError ? (
          <img
            src={currentUser.picture}
            alt={currentUser?.name || 'Profil'}
            referrerPolicy="no-referrer"
            onError={() => setAvatarError(true)}
            style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0, display: 'block' }}
          />
        ) : (
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: '#1e3a8a',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontSize: '12px',
              fontWeight: '700',
              flexShrink: 0
            }}
          >
            {currentUser?.avatar || 'PN'}
          </div>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <b style={{ display: 'block', fontSize: '12.5px', lineHeight: 1.35, whiteSpace: 'normal', wordBreak: 'break-word' }}>
            {currentUser?.name || 'Pengguna'}
          </b>
          {currentUser?.email && (
            <small style={{ display: 'block', fontSize: '11px', color: '#64748b', lineHeight: 1.3, whiteSpace: 'normal', wordBreak: 'break-word', marginTop: '2px' }}>
              {currentUser.email}
            </small>
          )}
        </div>
      </div>

      {currentUser?.role === ROLES.PENULIS && (
        <button onClick={() => { setViewPublicLanding(true); onClose(); }}>
          <span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          </span>
          Kembali ke Halaman Publik
        </button>
      )}

      <button className="danger" onClick={() => { logout(); onClose(); }}>
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        </span>
        Keluar
      </button>
    </div>
  );
}
