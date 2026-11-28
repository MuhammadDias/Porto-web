import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiCheckCircle, FiMail, FiSend } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { supabase } from '../supabase/client';
import { AuthCard, AuthField } from '../admin/AuthCard';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/admin/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      toast.success('Password reset link sent to your email');
    } catch (error) {
      toast.error(error.message || 'Error sending reset link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Forgot Password"
      subtitle="Enter your email and we'll send you a link to reset your password."
      top={
        <Link to="/admin/login" className="link-muted mb-6 inline-flex items-center gap-2 text-sm">
          <FiArrowLeft /> Back to Login
        </Link>
      }
    >
      {sent ? (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-slate-300">
          <FiCheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <p>
            If an account exists for <span className="font-medium text-white">{email}</span>, a reset link is on its way. Check your inbox and spam folder.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthField label="Email Address" icon={FiMail} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="your@email.com" required />
          <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
            {loading ? 'Sending...' : 'Send Reset Link'}
            {!loading && <FiSend className="h-4 w-4" />}
          </button>
        </form>
      )}
    </AuthCard>
  );
};

export default ForgotPassword;
