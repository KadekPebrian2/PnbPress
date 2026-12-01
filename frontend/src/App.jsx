import React from 'react';
import { useAuth, ROLES } from './context/AuthContext';
import Login from './components/Login';
import DirectorPortal from './components/director/DirectorPortal';
import AdminPortal from './components/admin/AdminPortal';
import MitraPortal from './components/mitra/MitraPortal';
import AuthorPortal from './components/author/AuthorPortal';
import AuthorLanding from './components/author/AuthorLanding';

export default function App() {
  const { currentUser, viewPublicLanding } = useAuth();

  if (viewPublicLanding) {
    return <AuthorLanding />;
  }

  if (!currentUser) {
    return <Login />;
  }

  if (currentUser.role === ROLES.DIREKTUR) {
    return <DirectorPortal />;
  }

  if (currentUser.role === ROLES.ADMIN) {
    return <AdminPortal />;
  }

  if (currentUser.role === ROLES.MITRA) {
    return <MitraPortal />;
  }

  return <AuthorPortal />;
}
