import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GraduationCap,
  Mail,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Phone,
  User,
  MapPin,
  Building,
  Calendar,
  AlertCircle,
  Eye,
  EyeOff,
  Clock,
  Sparkles,
} from 'lucide-react';
import api from '../../services/api';
import { OtpInput } from '../../components/forms/OtpInput';

interface CascadingData {
  programmes: Array<{ id: string; name: string; code: string }>;
  batches: Array<{ id: string; name: string }>;
  sections: Array<{ id: string; name: string }>;
}

export const StudentSelfRegistrationPage: React.FC = () => {
  const navigate = useNavigate();

  // Multi-step: 1 = Email OTP, 2 = Verify OTP, 3 = Profile Form, 4 = Success
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1 & 2 states
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [otp, setOtp] = useState('');
  const [verificationTicket, setVerificationTicket] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // Step 3 form states
  const [registerNo, setRegisterNo] = useState('');
  const [applicationId, setApplicationId] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [fatherMobileNo, setFatherMobileNo] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [pinCode, setPinCode] = useState('');

  const [selectedProgramme, setSelectedProgramme] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSection, setSelectedSection] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Cascading masters
  const [cascading, setCascading] = useState<CascadingData>({
    programmes: [],
    batches: [],
    sections: [],
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedAppId, setSubmittedAppId] = useState('');

  // 30-second OTP resend cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Load initial programmes
  useEffect(() => {
    api.get('/masters/cascading')
      .then((res) => {
        if (res.data?.data) {
          setCascading((prev) => ({ ...prev, programmes: res.data.data.programmes || [] }));
        }
      })
      .catch(() => {
        setError('Unable to load academic programmes. Please refresh and try again.');
      });
  }, []);

  // Cascading batches on programme selection
  const handleProgrammeChange = (progId: string) => {
    setSelectedProgramme(progId);
    setSelectedBatch('');
    setSelectedSection('');
    if (!progId) {
      setCascading((prev) => ({ ...prev, batches: [], sections: [] }));
      return;
    }
    api
      .get(`/masters/cascading?programmeId=${progId}`)
      .then((res) => {
        setCascading((prev) => ({
          ...prev,
          batches: res.data?.data?.batches || [],
          sections: [],
        }));
      })
      .catch(() => {
        setCascading((prev) => ({ ...prev, batches: [], sections: [] }));
        setError('Unable to load batches for selected programme.');
      });
  };

  // Cascading sections on batch selection
  const handleBatchChange = (batchId: string) => {
    setSelectedBatch(batchId);
    setSelectedSection('');
    if (!batchId) {
      setCascading((prev) => ({ ...prev, sections: [] }));
      return;
    }
    api
      .get(`/masters/cascading?programmeId=${selectedProgramme}&batchId=${batchId}`)
      .then((res) => {
        setCascading((prev) => ({
          ...prev,
          sections: res.data?.data?.sections || [],
        }));
      })
      .catch(() => {
        setCascading((prev) => ({ ...prev, sections: [] }));
        setError('Unable to load sections for selected batch.');
      });
  };

  // Masked email helper for privacy & security (e.g. s*****@example.com)
  const maskEmail = (val: string) => {
    if (!val || !val.includes('@')) return val;
    const [local, domain] = val.split('@');
    if (local.length <= 2) {
      return `${local[0]}*@${domain}`;
    }
    const visibleStart = local.slice(0, 1);
    const visibleEnd = local.length > 5 ? local.slice(-2) : '';
    return `${visibleStart}*****${visibleEnd}@${domain}`;
  };

  // 1. Send OTP
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const res = await api.post('/auth/student/register/send-otp', {
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        registerNo: registerNo.trim() || undefined,
      });
      setOtp('');
      setCooldown(res.data?.data?.expiresInSeconds || 30);
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to dispatch verification code. Please check email.');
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
      const res = await api.post('/auth/student/register/verify-otp', {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      setVerificationTicket(res.data.data.verificationTicket);
      setStep(3);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Submit Registration Form
  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      const res = await api.post('/auth/student/register/submit', {
        verificationTicket,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        contactNo: contactNo.trim(),
        fatherName: fatherName.trim(),
        fatherMobileNo: fatherMobileNo.trim(),
        district: district.trim(),
        state: state.trim(),
        pinCode: pinCode.trim(),
        registerNo: registerNo.trim() || undefined,
        applicationId: applicationId.trim() || (registerNo.trim() ? `APP-${registerNo.trim()}` : ''),
        programmeId: selectedProgramme,
        batchId: selectedBatch,
        sectionId: selectedSection,
      });

      setSubmittedAppId(res.data.data.applicationId);
      setStep(4);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit registration. Please check all fields.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#111C2E] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden transition-colors">
      {/* Background Ambient Glows */}
      <div className="absolute top-1/4 -left-36 w-96 h-96 bg-[#2563EB]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-36 w-96 h-96 bg-[#881144]/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-2xl relative z-10"
      >
        <div className="p-6 sm:p-10 shadow-2xl border border-[#E2E8F0] dark:border-[#29384D] bg-white dark:bg-[#172338] rounded-3xl relative overflow-hidden text-left">
          {/* Top Deep Burgundy Accent Ribbon */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#2563EB] via-[#881144] to-[#60A5FA]" />

          {/* Institution Header */}
          <div className="text-center mb-8">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#2563EB] to-[#881144] text-white flex items-center justify-center mx-auto mb-3.5 shadow-lg ring-4 ring-[#EFF6FF] dark:ring-[#1E2E4A]">
              <GraduationCap className="w-7 h-7 text-[#DBEAFE]" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#172033] dark:text-[#F8FAFC] tracking-tight">
              Student Admission Self-Registration
            </h1>
            <p className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] tracking-wider uppercase mt-1">
              EduAttend Verified Enrolment Gateway
            </p>

            {/* Stepper Indicator */}
            {step < 4 && (
              <div className="flex items-center justify-center gap-2 mt-6">
                <span className={`h-2 rounded-full transition-all ${step >= 1 ? 'w-8 bg-[#2563EB]' : 'w-2 bg-[#E2E8F0] dark:bg-[#29384D]'}`} />
                <span className={`h-2 rounded-full transition-all ${step >= 2 ? 'w-8 bg-[#2563EB]' : 'w-2 bg-[#E2E8F0] dark:bg-[#29384D]'}`} />
                <span className={`h-2 rounded-full transition-all ${step >= 3 ? 'w-8 bg-[#2563EB]' : 'w-2 bg-[#E2E8F0] dark:bg-[#29384D]'}`} />
              </div>
            )}
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/50 text-[#DC2626] dark:text-[#F87171] text-xs font-semibold flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Email Entry */}
          {step === 1 && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. John Doe"
                    required
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1.5">
                  Register Number
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={registerNo}
                    onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
                    placeholder="e.g. 1P25MC011 or BCA-2024-A-0001 (Optional)"
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm font-mono font-semibold rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#A7B4C8] mt-1">
                  Enter your university Register Number if already allotted, or leave blank for new admission.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1.5">
                  Student Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.edu"
                    required
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#A7B4C8] mt-1.5">
                  We will send a 6-digit one-time verification code to this email.
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-4 font-bold shadow-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Dispatching Code...' : 'Send Verification Code'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-3 border-t border-[#E2E8F0] dark:border-[#29384D]">
                <Link to="/login" className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline">
                  &larr; Already registered? Sign in here
                </Link>
              </div>
            </form>
          )}

          {/* STEP 2: Email OTP Verification */}
          {step === 2 && (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="p-4 bg-[#FFF0F3] dark:bg-[#1E2E4A]/30 rounded-2xl border border-[#E2E8F0] dark:border-[#29384D] text-center space-y-1.5">
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#291720] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center mx-auto mb-1.5 shadow-xs border border-[#E2E8F0] dark:border-[#29384D]">
                  <Mail className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
                </div>
                <h3 className="text-sm font-extrabold text-[#172033] dark:text-[#F8FAFC]">
                  Verify Your Email Address
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#d1c2c9] leading-relaxed">
                  We sent a 6-digit verification code to <span className="font-mono font-bold text-[#2563EB] dark:text-[#60A5FA]">{maskEmail(email)}</span>
                </p>
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  <Clock className={`w-3.5 h-3.5 ${cooldown > 0 ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-amber-600 dark:text-amber-400'}`} />
                  {cooldown > 0 ? (
                    <span className="text-[11px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
                      Code expires in 00:{String(cooldown).padStart(2, '0')} &bull; Check inbox or spam
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                      Code expired &bull; Please resend verification code
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1.5 text-center">
                  Enter 6-Digit Code
                </label>
                <OtpInput
                  value={otp}
                  onChange={(val) => {
                    setOtp(val);
                    if (error) setError('');
                  }}
                  hasError={Boolean(error && step === 2)}
                  disabled={isLoading}
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || otp.length !== 6}
                className="w-full font-bold shadow-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Verifying Code...' : 'Verify Email & Continue'}</span>
                <ShieldCheck className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setOtp('');
                    setError('');
                  }}
                  className="font-semibold text-[#64748B] hover:text-[#2563EB] dark:hover:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  &larr; Change Email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || isLoading}
                  onClick={handleSendOtp}
                  className="font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {cooldown > 0 ? `Resend verification code in ${cooldown}s` : 'Resend Verification Code'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Student Information Form */}
          {step === 3 && (
            <form onSubmit={handleSubmitRegistration} className="space-y-4">
              <div className="p-3 bg-[#ECFDF5] dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/40 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
                <span className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Verified Email: {email}
                </span>
                <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900 px-2 py-0.5 rounded-full font-bold">
                  Ready to Complete
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Register Number
                  </label>
                  <input
                    type="text"
                    value={registerNo}
                    onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
                    placeholder="e.g. 1P25MC011"
                    className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Application / Admission No {!registerNo.trim() && '*'}
                  </label>
                  <input
                    type="text"
                    value={applicationId}
                    onChange={(e) => setApplicationId(e.target.value.toUpperCase())}
                    placeholder="e.g. APP-2026-081"
                    required={!registerNo.trim()}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Student Mobile Number *
                  </label>
                  <input
                    type="tel"
                    value={contactNo}
                    onChange={(e) => setContactNo(e.target.value)}
                    placeholder="10-digit mobile"
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {/* Parent Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Father / Guardian Name
                  </label>
                  <input
                    type="text"
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="Parent's full name"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Father Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={fatherMobileNo}
                    onChange={(e) => setFatherMobileNo(e.target.value)}
                    placeholder="Parent's contact number"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {/* Academic Placement */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Programme *
                  </label>
                  <select
                    value={selectedProgramme}
                    onChange={(e) => handleProgrammeChange(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  >
                    <option value="">Select Programme</option>
                    {cascading.programmes.map((p) => (
                      <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Batch *
                  </label>
                  <select
                    value={selectedBatch}
                    onChange={(e) => handleBatchChange(e.target.value)}
                    required
                    disabled={!selectedProgramme}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB] disabled:opacity-50"
                  >
                    <option value="">Select Batch</option>
                    {cascading.batches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Section *
                  </label>
                  <select
                    value={selectedSection}
                    onChange={(e) => setSelectedSection(e.target.value)}
                    required
                    disabled={!selectedBatch}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB] disabled:opacity-50"
                  >
                    <option value="">Select Section</option>
                    {cascading.sections.map((s) => (
                      <option key={s.id} value={s.id}>Section {s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Address */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    District
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="District"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="State"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    PIN Code
                  </label>
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder="6-digit PIN"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {/* Passwords */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#E2E8F0] dark:border-[#29384D]">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Create Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars (1 uppercase, 1 number)"
                      required
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-[#F8FAFC] mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-[#F5F7FB] dark:bg-[#111C2E] text-[#172033] dark:text-white focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-4 font-bold shadow-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center gap-2 py-3 rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
              >
                <span>{isLoading ? 'Submitting Registration...' : 'Submit Application for Approval'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 4: Success & Status Screen */}
          {step === 4 && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto shadow-lg ring-8 ring-emerald-50 dark:ring-emerald-900/30">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <h2 className="text-xl font-extrabold text-[#172033] dark:text-white">
                Application Successfully Logged!
              </h2>

              <p className="text-xs text-[#64748B] dark:text-[#d1c2c9] max-w-md mx-auto leading-relaxed">
                Thank you, <strong>{fullName}</strong>. Your student admission registration has been recorded and is currently in the institutional approval queue.
              </p>

              <div className="p-4 bg-[#FFF0F3] dark:bg-[#1E2E4A]/30 rounded-2xl border border-[#E2E8F0] dark:border-[#29384D] max-w-sm mx-auto">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block">
                  Application Reference Number
                </span>
                <span className="text-lg font-mono font-extrabold text-[#2563EB] dark:text-[#60A5FA] block mt-1">
                  {submittedAppId}
                </span>
              </div>

              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/40 text-left text-xs text-amber-800 dark:text-amber-300 max-w-md mx-auto">
                <p className="font-bold flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5" /> Next Steps
                </p>
                <p className="text-[11px] leading-relaxed">
                  The academic office will review your documentation and allocate your official University Register Number. Once approved, an account activation notice will be sent to <strong>{email}</strong>.
                </p>
              </div>

              <div className="pt-4">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 bg-[#2563EB] text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-md hover:bg-[#1D4ED8] transition-colors"
                >
                  Return to Portal Login
                </Link>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default StudentSelfRegistrationPage;

