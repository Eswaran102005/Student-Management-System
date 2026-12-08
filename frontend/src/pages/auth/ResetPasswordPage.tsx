import React, { useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, CheckCircle2, AlertCircle, GraduationCap } from 'lucide-react';
import api from '../../services/api';
import FormField from '../../components/forms/FormField';
import LoadingButton from '../../components/common/LoadingButton';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Strength calculation
  const getStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
  };

  const strength = getStrength(newPassword);
  const strengthLabels = ['Very Weak', 'Weak', 'Fair', 'Strong'];
  const strengthColors = ['bg-rose-500', 'bg-amber-500', 'bg-blue-500', 'bg-emerald-500'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Invalid or missing password reset token.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.post('/auth/reset-password', {
        token,
        newPassword,
      });

      if (res.data.success) {
        setSuccess(true);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to reset password. Link may have expired.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8F6] dark:bg-[#140D11] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden transition-colors">
      <div className="absolute top-1/4 -left-36 w-96 h-96 bg-[#800021]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-36 w-96 h-96 bg-[#881144]/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        <div className="p-8 sm:p-10 shadow-2xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] rounded-3xl relative overflow-hidden text-left">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#800021] via-[#881144] to-[#C24366]" />

          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#800021] to-[#881144] text-white flex items-center justify-center shadow-md">
              <GraduationCap className="w-5 h-5 text-[#FFE4D8]" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#292126] dark:text-[#fcf6f8] tracking-tight">
                Set New Password
              </h1>
              <p className="text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                Institutional credential security
              </p>
            </div>
          </div>

          <p className="text-xs text-[#81747A] dark:text-[#a89aa1] mb-6 leading-relaxed">
            Create a secure new password for your institutional account.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/40 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="p-5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl space-y-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
                Password Reset Completed
              </h3>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                Your password has been securely updated. You can now log in using your new credentials.
              </p>
              <LoadingButton
                variant="primary"
                className="w-full"
                onClick={() => navigate('/login')}
              >
                Proceed to Login
              </LoadingButton>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                icon={<Lock className="w-4 h-4" />}
                required
              />

              {/* Password strength meter */}
              {newPassword && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                    <span>Strength: {strengthLabels[strength - 1] || 'Too Short'}</span>
                    <span>{strength}/4 criteria</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 h-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-full rounded-full transition-colors ${
                          strength >= step ? strengthColors[strength - 1] : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <FormField
                label="Confirm New Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                icon={<Lock className="w-4 h-4" />}
                required
              />

              <LoadingButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
                Reset Password
              </LoadingButton>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default ResetPasswordPage;
