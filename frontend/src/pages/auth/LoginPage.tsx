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
    <div className="min-h-screen bg-[#FFF8F6] dark:bg-[#140D11] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden transition-colors">
      {/* Crimson Ambient Glows */}
      <div className="absolute top-1/4 -left-36 w-96 h-96 bg-[#800021]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-36 w-96 h-96 bg-[#881144]/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        {/* Burgundy Academic Glass Card */}
        <div className="p-8 sm:p-10 shadow-2xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] rounded-3xl relative overflow-hidden">
          {/* Top Deep Burgundy Accent Ribbon */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#800021] via-[#881144] to-[#C24366]" />

          {/* Institution Header */}
          <div className="text-center mb-7">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#800021] to-[#881144] text-white flex items-center justify-center mx-auto mb-3.5 shadow-lg ring-4 ring-[#fbe6e9] dark:ring-[#400010]">
              <GraduationCap className="w-7 h-7 text-[#FFE4D8]" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#292126] dark:text-[#fcf6f8] tracking-tight">
              Apex University
            </h1>
            <p className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] tracking-wider uppercase mt-1">
              Student Attendance & Campus Portal
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mb-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-[#f0abb9] dark:border-rose-800/50 text-[#800021] dark:text-rose-300 text-xs font-semibold flex items-center gap-2.5 text-left"
            >
              <ShieldAlert className="w-4 h-4 text-[#800021] dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          {/* Form */}
          {mfaChallenge ? (
            <form onSubmit={handleMfaVerify} className="space-y-4 text-left">
              <div className="p-3 bg-[#FFF0F3] dark:bg-[#400010]/30 rounded-xl border border-[#EADDE0] dark:border-[#38232c] text-center">
                <Shield className="w-8 h-8 text-[#800021] dark:text-[#f0abb9] mx-auto mb-1.5" />
                <h3 className="text-sm font-bold text-[#292126] dark:text-white">Two-Factor Authentication</h3>
                <p className="text-[11px] text-[#81747A] dark:text-[#c7b9c1] mt-0.5">
                  Enter the 6-digit code from your Authenticator app for <strong>{mfaChallenge.email}</strong>
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#292126] dark:text-[#fcf6f8] mb-1.5 text-center">
                  Verification Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full text-center py-3 text-2xl font-mono font-extrabold tracking-widest rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#800021] dark:text-[#f0abb9] focus:outline-none focus:ring-2 focus:ring-[#800021]/20 focus:border-[#800021]"
                  autoFocus
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || mfaCode.length !== 6}
                className="w-full font-bold shadow-lg bg-[#800021] hover:bg-[#6d0722] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Verifying...' : 'Verify & Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => { setMfaChallenge(null); setMfaCode(''); }}
                className="w-full text-xs font-semibold text-[#81747A] hover:text-[#292126] dark:hover:text-white text-center py-1 cursor-pointer"
              >
                &larr; Back to login
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4 text-left">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#292126] dark:text-[#fcf6f8] mb-1.5">
                  Official Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#81747A] dark:text-[#a89aa1] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. admin@eduattend.edu"
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white placeholder-[#81747A] focus:bg-white dark:focus:bg-[#1e151b] focus:outline-none focus:ring-2 focus:ring-[#800021]/20 focus:border-[#800021] transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#292126] dark:text-[#fcf6f8]">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#81747A] dark:text-[#a89aa1] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white placeholder-[#81747A] focus:bg-white dark:focus:bg-[#1e151b] focus:outline-none focus:ring-2 focus:ring-[#800021]/20 focus:border-[#800021] transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126] dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 font-bold shadow-lg bg-[#800021] hover:bg-[#6d0722] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Authenticating...' : 'Sign In to Portal'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Account Activation & Assistance Links */}
              <div className="pt-3 border-t border-[#EADDE0] dark:border-[#38232c] text-center space-y-1.5">
                <p className="text-xs text-[#81747A] dark:text-[#a89aa1]">
                  Received an institutional invitation?{' '}
                  <Link
                    to="/invitation/accept"
                    className="font-bold text-[#800021] dark:text-[#f0abb9] hover:underline inline-flex items-center gap-1"
                  >
                    <Shield className="w-3.5 h-3.5" /> Activate Account
                  </Link>
                </p>
                <p className="text-xs text-[#81747A] dark:text-[#a89aa1]">
                  New student applicant?{' '}
                  <Link
                    to="/register/student"
                    className="font-bold text-[#800021] dark:text-[#f0abb9] hover:underline inline-flex items-center gap-1"
                  >
                    <GraduationCap className="w-3.5 h-3.5" /> Check Admission Status
                  </Link>
                </p>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-[#81747A] dark:text-[#a89aa1] mt-5">
          Academic Year 2026–2027 • Apex University Enterprise Portal
        </p>
      </motion.div>
    </div>
  );
};

export default LoginPage;
