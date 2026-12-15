import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Shield,
  ShieldCheck,
  Mail,
  User,
  Phone,
  Lock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  QrCode,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
} from 'lucide-react';
import api from '../../services/api';
import { OtpInput } from '../../components/forms/OtpInput';

interface InvitationDetails {
  maskedEmail: string;
  roleName: string;
  department?: string | null;
  designation?: string | null;
  expiresAt: string;
}

export const StaffInvitationAcceptancePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  // Steps: 1 = Validation & OTP, 2 = Profile, 3 = Mandatory MFA, 4 = Activated
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [invitation, setInvitation] = useState<InvitationDetails | null>(null);
  const [isValidating, setIsValidating] = useState(true);
  const [validationError, setValidationError] = useState('');

  // Step 1: OTP states
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [verificationTicket, setVerificationTicket] = useState('');

  // Step 2: Profile states
  const [fullName, setFullName] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [designation, setDesignation] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 3: MFA states
  const [mfaSecret, setMfaSecret] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [mfaCode, setMfaCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // 60s cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Initial Token Validation
  useEffect(() => {
    if (!token) {
      setValidationError('No invitation token provided. Please use the complete activation link sent to your email.');
      setIsValidating(false);
      return;
    }

    api.get(`/auth/invitation/validate?token=${token}`)
      .then((res) => {
        if (res.data.success) {
          setInvitation(res.data.data);
          if (res.data.data.designation) {
            setDesignation(res.data.data.designation);
          }
        }
      })
      .catch((err) => {
        setValidationError(err.response?.data?.message || 'This invitation link is invalid, expired, or has already been used.');
      })
      .finally(() => setIsValidating(false));
  }, [token]);

  // 1. Send OTP to official email
  const handleSendOtp = async () => {
    setError('');
    setIsLoading(true);

    try {
      await api.post('/auth/invitation/send-otp', { token });
      setOtp('');
      setIsOtpSent(true);
      setCooldown(60);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to dispatch verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const res = await api.post('/auth/invitation/verify-otp', { token, otp: otp.trim() });
      setVerificationTicket(res.data.data.verificationTicket);
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Incorrect verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Complete Profile -> Move to MFA setup
  const handleProceedToMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);

    // Call public invitation MFA setup endpoint using verified OTP ticket
    try {
      const res = await api.post('/auth/invitation/mfa-setup', {
        token,
        verificationTicket,
      });
      if (!res.data?.success || !res.data?.data?.secret) {
        throw new Error(res.data?.message || 'Unable to generate MFA setup.');
      }
      setMfaSecret(res.data.data.secret);
      setQrCodeDataUrl(res.data.data.qrCodeDataUrl || '');
      setBackupCodes(res.data.data.backupCodes || []);
      setStep(3);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to initialize Multi-Factor Authentication setup. Please verify your email again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Complete Activation with MFA Token
  const handleFinalActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await api.post('/auth/invitation/complete-profile', {
        token,
        verificationTicket,
        fullName: fullName.trim(),
        contactNo: contactNo.trim(),
        designation: designation.trim() || undefined,
        employeeId: employeeId.trim() || undefined,
        password,
        mfaSecret,
        mfaToken: mfaCode.trim(),
      });
      setStep(4);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to complete account activation.');
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  if (isValidating) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] dark:bg-[#160405] flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#DC0208] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-[#DC0208] dark:text-[#FFEF93] uppercase tracking-wider">
            Validating Institutional Invitation...
          </p>
        </div>
      </div>
    );
  }

  if (validationError) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] dark:bg-[#160405] flex items-center justify-center p-4 sm:p-6 text-center">
        <div className="max-w-md w-full bg-white dark:bg-[#1D0709] p-8 rounded-3xl border border-[#E8DFDF] dark:border-[#3D1518] shadow-2xl">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-[#100001] dark:text-white mb-2">Invalid or Expired Invitation</h2>
          <p className="text-xs text-[#6B5557] dark:text-[#d1c2c9] leading-relaxed mb-6">{validationError}</p>
          <Link
            to="/login"
            className="inline-block bg-[#DC0208] text-white px-6 py-2.5 rounded-xl text-xs font-bold hover:bg-[#B80207] transition-colors"
          >
            Return to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F5] dark:bg-[#160405] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden transition-colors">
      <div className="w-full max-w-xl relative z-10">
        <div className="p-6 sm:p-10 shadow-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] rounded-3xl relative overflow-hidden text-left">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#DC0208] via-[#881144] to-[#FFEF93]" />

          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#DC0208] to-[#881144] text-white flex items-center justify-center mx-auto mb-3 shadow-lg ring-4 ring-[#FFF5F5] dark:ring-[#270B0E]">
              <Shield className="w-6 h-6 text-[#FFE3E3]" />
            </div>
            <h1 className="text-xl font-extrabold text-[#100001] dark:text-[#FFF7F5]">
              Staff & Faculty Account Activation
            </h1>
            <p className="text-xs font-bold text-[#DC0208] dark:text-[#FFEF93] tracking-wider uppercase mt-1">
              Authorized Institutional Onboarding
            </p>
          </div>

          {/* Invitation Details Banner */}
          {invitation && step < 4 && (
            <div className="mb-6 p-3.5 bg-[#FFF0F3] dark:bg-[#270B0E]/30 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-[#6B5557] uppercase font-bold block">Assigned Role</span>
                <span className="font-extrabold text-[#DC0208] dark:text-[#FFEF93] text-sm">{invitation.roleName}</span>
                {invitation.department && (
                  <span className="text-[11px] text-[#6B5557] dark:text-[#D4B4B6] block mt-0.5">{invitation.department}</span>
                )}
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#6B5557] uppercase font-bold block">Official Email</span>
                <span className="font-mono font-bold text-[#100001] dark:text-white">{invitation.maskedEmail}</span>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/50 text-[#DC2626] dark:text-[#F87171] text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Email OTP */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs text-[#6B5557] dark:text-[#d1c2c9] leading-relaxed">
                To confirm account ownership, please verify your official email address: <strong>{invitation?.maskedEmail}</strong>.
              </p>

              {!isOtpSent ? (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isLoading}
                  className="w-full font-bold shadow-lg bg-[#DC0208] hover:bg-[#B80207] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                >
                  <Mail className="w-4 h-4" />
                  <span>{isLoading ? 'Sending Code...' : 'Send 6-Digit Verification Code'}</span>
                </button>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1.5 text-center">
                      Enter 6-Digit Code Sent to Email
                    </label>
                    <OtpInput
                      value={otp}
                      onChange={(val) => {
                        setOtp(val);
                        if (error) setError('');
                      }}
                      hasError={Boolean(error && step === 1)}
                      disabled={isLoading}
                      autoFocus
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || otp.length !== 6}
                    className="w-full font-bold shadow-lg bg-[#DC0208] hover:bg-[#B80207] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
                  >
                    <span>{isLoading ? 'Verifying...' : 'Verify Email & Setup Profile'}</span>
                    <ShieldCheck className="w-4 h-4" />
                  </button>

                  <div className="text-right">
                    <button
                      type="button"
                      disabled={cooldown > 0 || isLoading}
                      onClick={handleSendOtp}
                      className="text-xs font-bold text-[#DC0208] dark:text-[#FFEF93] hover:underline disabled:opacity-50"
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* STEP 2: Profile Setup */}
          {step === 2 && (
            <form onSubmit={handleProceedToMfa} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Prof. / Dr. / Name"
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white focus:outline-none focus:border-[#DC0208]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1">
                    Contact Mobile Number *
                  </label>
                  <input
                    type="tel"
                    value={contactNo}
                    onChange={(e) => setContactNo(e.target.value)}
                    placeholder="10-digit mobile"
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white focus:outline-none focus:border-[#DC0208]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Associate Professor"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white focus:outline-none focus:border-[#DC0208]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="e.g. FAC-2026-012"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white focus:outline-none focus:border-[#DC0208]"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#E8DFDF] dark:border-[#3D1518]">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1">
                    Create Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars (1 uppercase, 1 number)"
                      required
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white focus:outline-none focus:border-[#DC0208]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B5557]"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white focus:outline-none focus:border-[#DC0208]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-4 font-bold shadow-lg bg-[#DC0208] hover:bg-[#B80207] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>Continue to Mandatory MFA Enrollment</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 3: Mandatory MFA Enrollment */}
          {step === 3 && (
            <form onSubmit={handleFinalActivation} className="space-y-4">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-300">
                <strong>Mandatory MFA Policy:</strong> Privileged institutional staff accounts require Multi-Factor Authentication. Please scan the QR code using Google Authenticator, Microsoft Authenticator, or Authy.
              </div>

              {qrCodeDataUrl ? (
                <div className="text-center py-2">
                  <img
                    src={qrCodeDataUrl}
                    alt="MFA QR Code"
                    className="w-44 h-44 mx-auto rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] p-2 bg-white"
                  />
                </div>
              ) : (
                <div className="p-4 bg-[#FAF7F5] dark:bg-[#160405] rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] text-center font-mono text-sm font-bold text-[#DC0208]">
                  Secret: {mfaSecret}
                </div>
              )}

              {/* Secret key copy box */}
              {mfaSecret && (
                <div className="flex items-center justify-between p-2.5 bg-[#FAF7F5] dark:bg-[#160405] rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] text-xs">
                  <span className="font-mono text-[#6B5557] truncate mr-2">{mfaSecret}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(mfaSecret)}
                    className="text-[#DC0208] font-bold flex items-center gap-1 shrink-0 hover:underline cursor-pointer"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] mb-1.5 text-center">
                  Enter 6-Digit Authenticator Code to Verify
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  required
                  autoFocus
                  className="w-full text-center py-3 text-2xl font-mono font-extrabold tracking-widest rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#DC0208] dark:text-[#FFEF93] focus:outline-none focus:border-[#DC0208]"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || mfaCode.length !== 6}
                className="w-full font-bold shadow-lg bg-[#DC0208] hover:bg-[#B80207] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Activating Account...' : 'Verify MFA & Activate Account'}</span>
                <CheckCircle2 className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 4: Activation Success */}
          {step === 4 && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto shadow-lg ring-8 ring-emerald-50 dark:ring-emerald-900/30">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <h2 className="text-xl font-extrabold text-[#100001] dark:text-white">
                Account Successfully Activated!
              </h2>

              <p className="text-xs text-[#6B5557] dark:text-[#d1c2c9] max-w-md mx-auto leading-relaxed">
                Welcome to EduAttend, <strong>{fullName}</strong>. Your account has been activated with role <strong>{invitation?.roleName}</strong> and Multi-Factor Authentication has been configured.
              </p>

              <div className="pt-4">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 bg-[#DC0208] text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-md hover:bg-[#B80207] transition-colors"
                >
                  Proceed to Login
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StaffInvitationAcceptancePage;

