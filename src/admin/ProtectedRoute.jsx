import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeLoader from '../components/ThemeLoader';

const ProtectedRoute = ({ children }) => {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <ThemeLoader variant="default" />;
  return user ? children : <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
};

export default ProtectedRoute;
