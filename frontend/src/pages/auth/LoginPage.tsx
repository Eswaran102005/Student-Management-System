import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  GraduationCap,
  Lock,
  Mail,
  ShieldAlert,
  ArrowRight,
  Shield,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<{ token: string; email: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const { login, verifyMfaLogin } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const res = await login(email.trim(), password);
      if (res && res.mfaRequired) {
        setMfaChallenge({ token: res.mfaChallengeToken!, email: res.email! });
        return;
      }
      sessionStorage.setItem('eduattend_login_opening', 'true');
      sessionStorage.setItem('eduattend_dashboard_opening', 'true');
      navigate('/');
    } catch (err: any) {
      const msg =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.message ||
        err.message ||
        'Invalid email or password. Please try again.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge || !mfaCode) return;
    setError('');
    setIsLoading(true);

    try {
      await verifyMfaLogin(mfaChallenge.token, mfaCode.trim());
      sessionStorage.setItem('eduattend_login_opening', 'true');
      sessionStorage.setItem('eduattend_dashboard_opening', 'true');
      navigate('/');
    } catch (err: any) {
      const msg =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.message ||
        err.message ||
        'Invalid verification code. Please try again.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#0B1220] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden transition-colors">
      {/* Subtle Blue Ambient Glows */}
      <div className="absolute top-1/4 -left-36 w-96 h-96 bg-[#2563EB]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-36 w-96 h-96 bg-[#1D4ED8]/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md relative z-10"
      >
        {/* Enterprise Academic Card */}
        <div className="p-8 sm:p-10 shadow-xl border border-[#E2E8F0] dark:border-[#29384D] bg-white dark:bg-[#172338] rounded-3xl relative overflow-hidden">
          {/* Top Solid Blue Accent Bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#2563EB]" />

          {/* Institution Header */}
          <div className="text-center mb-7">
            <div className="w-14 h-14 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center mx-auto mb-3.5 shadow-md ring-4 ring-[#EFF6FF] dark:ring-[#1E2E4A]">
              <GraduationCap className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#172033] dark:text-[#F8FAFC] tracking-tight">
              EDUATTEND
            </h1>
            <p className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] tracking-tight mt-1">
              Enterprise Student & Attendance Portal
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mb-5 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-[#DC2626] dark:text-[#F87171] text-xs font-semibold flex items-center gap-2.5 text-left"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          {/* Form */}
          {mfaChallenge ? (
            <form onSubmit={handleMfaVerify} className="space-y-4 text-left">
              <div className="p-3 bg-[#F5F7FB] dark:bg-[#111C2E] rounded-xl border border-[#E2E8F0] dark:border-[#29384D] text-center">
                <Shield className="w-8 h-8 text-[#2563EB] dark:text-[#60A5FA] mx-auto mb-1.5" />
                <h3 className="text-sm font-bold text-[#172033] dark:text-[#F8FAFC]">Two-Factor Authentication</h3>
                <p className="text-[11px] text-[#64748B] dark:text-[#A7B4C8] mt-0.5">
                  Enter the 6-digit code from your Authenticator app for <strong>{mfaChallenge.email}</strong>
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1.5 text-center">
                  Verification Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full text-center py-3 text-2xl font-mono font-extrabold tracking-widest rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#0B1220] text-[#2563EB] dark:text-[#60A5FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  autoFocus
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || mfaCode.length !== 6}
                className="w-full font-bold shadow-sm bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-[background-color,transform] duration-150 hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.985] disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Verifying...' : 'Verify & Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => { setMfaChallenge(null); setMfaCode(''); }}
                className="w-full text-xs font-semibold text-[#64748B] dark:text-[#A7B4C8] hover:text-[#172033] dark:hover:text-white text-center py-1 cursor-pointer"
              >
                &larr; Back to login
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4 text-left">
              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-[#F8FAFC] mb-1.5">
                  Official Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] dark:text-[#A7B4C8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. admin@eduattend.edu"
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#0B1220] text-[#172033] dark:text-[#F8FAFC] placeholder-[#64748B] dark:placeholder-[#A7B4C8] focus:bg-white dark:focus:bg-[#111C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#172033] dark:text-[#F8FAFC]">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] dark:text-[#A7B4C8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#0B1220] text-[#172033] dark:text-[#F8FAFC] placeholder-[#64748B] dark:placeholder-[#A7B4C8] focus:bg-white dark:focus:bg-[#111C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#A7B4C8] hover:text-[#172033] dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 font-bold shadow-sm bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-[background-color,transform] duration-150 hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.985] disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Authenticating...' : 'Sign In to Portal'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Account Activation & Assistance Links */}
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#29384D] text-center space-y-1.5">
                <p className="text-xs text-[#64748B] dark:text-[#A7B4C8]">
                  Received an institutional invitation?{' '}
                  <Link
                    to="/invitation/accept"
                    className="font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
                  >
                    <Shield className="w-3.5 h-3.5" /> Activate Account
                  </Link>
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A7B4C8]">
                  New student applicant?{' '}
                  <Link
                    to="/register/student"
                    className="font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
                  >
                    <GraduationCap className="w-3.5 h-3.5" /> Check Admission Status
                  </Link>
                </p>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-[#64748B] dark:text-[#A7B4C8] mt-5">
          Academic Year 2026–2027 • Apex University Enterprise Portal
        </p>
      </motion.div>
    </div>
  );
};

export default LoginPage;
