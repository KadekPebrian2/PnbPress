import React, { Suspense, lazy } from 'react';
import { useAuth, ROLES } from './context/AuthContext';
import AuthorLanding from './components/author/AuthorLanding';

const Login = lazy(() => import('./components/Login'));
const DirectorPortal = lazy(() => import('./components/director/DirectorPortal'));
const AdminPortal = lazy(() => import('./components/admin/AdminPortal'));
const MitraPortal = lazy(() => import('./components/mitra/MitraPortal'));
const AuthorPortal = lazy(() => import('./components/author/AuthorPortal'));

function PortalFallback() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f4f6fb', color: '#1e3a8a', fontFamily: 'Inter, system-ui, sans-serif', fontSize: '14px', fontWeight: 600 }}>
      Memuat portal...
    </div>
  );
}

export default function App() {
  const { currentUser, viewPublicLanding } = useAuth();

  if (viewPublicLanding) {
    return <AuthorLanding />;
  }

  return (
    <Suspense fallback={<PortalFallback />}>
      {!currentUser ? (
        <Login />
      ) : currentUser.role === ROLES.DIREKTUR ? (
        <DirectorPortal />
      ) : currentUser.role === ROLES.ADMIN ? (
        <AdminPortal />
      ) : currentUser.role === ROLES.MITRA ? (
        <MitraPortal />
      ) : (
        <AuthorPortal />
      )}
    </Suspense>
  );
}
