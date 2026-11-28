import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiLock, FiMail } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { supabase } from '../supabase/client';
import { ensureProfileExists } from '../supabase/api';
import { useAuth } from '../context/AuthContext';
import ThemeLoader from '../components/ThemeLoader';
import { AuthCard, AuthField } from './AuthCard';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, ready } = useAuth();
  const redirectTo = location.state?.from || '/admin';

  if (!ready) return <ThemeLoader fullScreen={false} variant="default" />;
  if (user && !loading) return <Navigate to={redirectTo} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        toast.error(error.message || 'Login failed');
        return;
      }
      if (data?.user) {
        await ensureProfileExists(data.user).catch(() => {});
        toast.success('Login successful');
        navigate(redirectTo, { replace: true });
      }
    } catch (error) {
      toast.error('An error occurred during login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Admin Login"
      subtitle="Sign in using your Supabase account."
      top={
        <Link to="/" className="link-muted mb-6 inline-flex items-center gap-2 text-sm">
          <FiArrowLeft /> Back to site
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField label="Email" icon={FiMail} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="your@email.com" required />
        <AuthField label="Password" icon={FiLock} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" required />

        <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
          {loading ? 'Signing in...' : 'Sign In'}
          {!loading && <FiArrowRight className="h-4 w-4" />}
        </button>

        <div className="pt-2 text-center">
          <Link to="/admin/forgot-password" className="link-muted text-sm">
            Forgot your password?
          </Link>
        </div>
      </form>
    </AuthCard>
  );
};

export default Login;
