import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, GraduationCap } from 'lucide-react';
import api from '../../services/api';
import FormField from '../../components/forms/FormField';
import LoadingButton from '../../components/common/LoadingButton';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccessMessage('');
    setPreviewUrl(null);

    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.success) {
        setSuccessMessage(res.data.message);
        if (res.data.data?.previewUrl) {
          setPreviewUrl(res.data.data.previewUrl);
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to request reset link.');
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

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#81747A] dark:text-[#a89aa1] hover:text-[#800021] dark:hover:text-[#f0abb9] mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Login
          </Link>

          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#800021] to-[#881144] text-white flex items-center justify-center shadow-md">
              <GraduationCap className="w-5 h-5 text-[#FFE4D8]" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#292126] dark:text-[#fcf6f8] tracking-tight">
                Forgot Password
              </h1>
              <p className="text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                Institutional credential recovery
              </p>
            </div>
          </div>

          <p className="text-xs text-[#81747A] dark:text-[#a89aa1] mb-6 leading-relaxed">
            Enter your registered institutional email address and we will dispatch a secure 30-minute password reset link.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/40 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage ? (
            <div className="p-5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Reset Link Dispatched</span>
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">{successMessage}</p>
              {previewUrl && (
                <div className="pt-2">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] underline hover:opacity-80"
                  >
                    View Simulated Email Preview
                  </a>
                </div>
              )}
              <Link to="/login" className="block pt-2">
                <LoadingButton variant="outline" size="sm" className="w-full">
                  Return to Login
                </LoadingButton>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField
                label="Institutional Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. staff1@eduattend.edu"
                icon={<Mail className="w-4 h-4" />}
                required
              />
              <LoadingButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
                Send Reset Link
              </LoadingButton>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default ForgotPasswordPage;
