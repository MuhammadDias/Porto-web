import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiLock, FiSave } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { supabase } from '../supabase/client';
import { useAuth } from '../context/AuthContext';
import ThemeLoader from '../components/ThemeLoader';
import { AuthCard, AuthField } from '../admin/AuthCard';

// Supabase exchanges the recovery token from the URL asynchronously; give it a moment.
const RECOVERY_GRACE_MS = 1500;

const ResetPassword = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [waited, setWaited] = useState(false);
  const navigate = useNavigate();
  const { session, ready } = useAuth();

  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), RECOVERY_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success('Password updated successfully');
      navigate('/admin', { replace: true });
    } catch (error) {
      toast.error(error.message || 'Error resetting password');
    } finally {
      setLoading(false);
    }
  };

  if (!session && (!ready || !waited)) return <ThemeLoader fullScreen={false} variant="default" />;

  if (!session) {
    return (
      <AuthCard title="Link expired" subtitle="This reset link is invalid or has expired. Please request a new one.">
        <Link to="/admin/forgot-password" className="btn-primary w-full">
          Request new link
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Reset Password" subtitle="Please enter your new password below.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField label="New Password" icon={FiLock} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required />
        <AuthField label="Confirm New Password" icon={FiLock} type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repeat the password" required />
        <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
          {loading ? 'Updating...' : 'Update Password'}
          {!loading && <FiSave className="h-4 w-4" />}
        </button>
      </form>
    </AuthCard>
  );
};

export default ResetPassword;
