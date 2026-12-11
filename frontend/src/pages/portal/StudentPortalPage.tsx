import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GraduationCap,
  Calendar,
  Clock,
  Plus,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Send,
  User,
  ShieldCheck,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';

function getTodayLocalYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const StudentPortalPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canBrowseDirectory =
    user?.role === 'Admin' || user?.role === 'Super Admin' || hasPermission('STUDENT_REGISTRATION', 'canView');

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'ML' | 'OD'>('ML');
  const [noOfDays, setNoOfDays] = useState<number>(1.0);
  const [fromDate, setFromDate] = useState(getTodayLocalYmd);
  const [toDate, setToDate] = useState(getTodayLocalYmd);
  const [session, setSession] = useState<'FULL' | 'FN' | 'AN'>('FULL');
  const [reason, setReason] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1. For Staff/Admin preview, load directory; for Student/Parent resolve own profile via /workflows/portal/me
  const { data: studentsList = [] } = useQuery({
    queryKey: ['portal-students-list'],
    queryFn: async () => {
      const res = await api.get('/students');
      return res.data?.data?.students || [];
    },
    enabled: canBrowseDirectory,
  });

  const activeStudent = canBrowseDirectory ? studentsList[0] : null;
  const portalTarget = canBrowseDirectory ? activeStudent?.id : 'me';

  // 2. Fetch Portal Data directly scoped to logged-in Student (or selected directory preview)
  const { data: portalData, isLoading } = useQuery({
    queryKey: ['student-portal-data', portalTarget],
    queryFn: async () => {
      if (!portalTarget) return null;
      const res = await api.get(`/workflows/portal/${portalTarget}`);
      return res.data.data;
    },
    enabled: Boolean(portalTarget),
  });

  // Apply Leave Mutation
  const applyLeaveMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('/workflows/leaves/apply', payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['student-portal-data'] });
      setIsApplyModalOpen(false);
      setReason('');
      setFeedback({ type: 'success', message: data.message });
      setTimeout(() => setFeedback(null), 3500);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to submit leave application',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  const student = portalData?.student || activeStudent;
  const metrics = portalData?.metrics || { percentage: 0, totalHours: 0, presentHours: 0, mlodHours: 0, absentHours: 0 };
  const leaveRequests = portalData?.leaveRequests || [];

  const handleDaysChange = (days: number) => {
    setNoOfDays(days);
    if (days >= 2 || days === 1) {
      setSession('FULL');
    } else if (days === 0.5) {
      setSession('FN');
    }
  };

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    applyLeaveMutation.mutate({
      studentId: student.id,
      type: leaveType,
      fromDate,
      toDate,
      session,
      noOfDays,
      reason,
      documentUrl: docUrl,
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Mobile-First Header */}
      <div className="bg-gradient-to-r from-indigo-900 to-indigo-800 text-white p-6 rounded-3xl shadow-lg relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center font-bold text-2xl border border-white/20">
              {student?.fullName?.charAt(0) || 'S'}
            </div>
            <div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h1 className="text-xl font-bold">{student?.fullName || 'Student Portal'}</h1>
                <Badge variant="success" size="sm">
                  Active
                </Badge>
              </div>
              <p className="text-xs text-indigo-200 font-mono mt-0.5">{student?.registerNo}</p>
              <p className="text-xs text-indigo-100/80 mt-1">
                {student?.programme} &bull; Section {student?.section}
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            icon={<Plus className="w-4 h-4 text-indigo-900" />}
            onClick={() => setIsApplyModalOpen(true)}
            className="w-full sm:w-auto"
          >
            Apply for ML / OD
          </Button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 border shadow-sm transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Attendance Circular Ring Card */}
      <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-sm flex flex-col sm:flex-row items-center justify-around gap-6 text-center sm:text-left">
        <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="40" className="text-slate-100 dark:text-slate-800 stroke-current" strokeWidth="10" fill="transparent" />
            <circle
              cx="50"
              cy="50"
              r="40"
              className={`stroke-current ${
                metrics.percentage >= 75 ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-500 dark:text-rose-400'
              }`}
              strokeWidth="10"
              strokeDasharray={2 * Math.PI * 40}
              strokeDashoffset={2 * Math.PI * 40 * (1 - metrics.percentage / 100)}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{metrics.percentage}%</span>
            <span className="text-[10px] uppercase font-bold text-[#53434B] dark:text-[#a89aa1]">Current</span>
          </div>
        </div>

        <div className="space-y-2 text-xs text-[#53434B] dark:text-[#d1c3cb] w-full sm:max-w-xs">
          <div className="flex justify-between py-1 border-b border-[#f4eaec] dark:border-[#2d1e26]">
            <span>Eligibility Status:</span>
            <Badge variant={metrics.percentage >= 75 ? 'success' : 'danger'}>
              {metrics.percentage >= 75 ? 'Regular Exam Eligible' : 'Condonation Shortage'}
            </Badge>
          </div>
          <div className="flex justify-between py-1 border-b border-[#f4eaec] dark:border-[#2d1e26]">
            <span>Present Hours Attended:</span>
            <span className="font-bold text-slate-900 dark:text-white">{metrics.presentHours} hrs</span>
          </div>
          <div className="flex justify-between py-1 border-b border-[#f4eaec] dark:border-[#2d1e26]">
            <span>Approved Medical/OD Hours:</span>
            <span className="font-bold text-sky-600 dark:text-sky-400">+{metrics.mlodHours} hrs</span>
          </div>
          <div className="flex justify-between py-1">
            <span>Total Scheduled Hours:</span>
            <span className="font-bold text-slate-900 dark:text-white">{metrics.totalHours} hrs</span>
          </div>
        </div>
      </div>

      {/* Online Leave Tracker */}
      <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-[#f4eaec] dark:border-[#2d1e26] pb-2">
          Your Submitted Leave Applications & Medical Proof
        </h3>

        <div className="divide-y divide-[#f4eaec] dark:divide-[#2d1e26] text-xs">
          {leaveRequests.length === 0 ? (
            <p className="text-[#53434B] dark:text-[#a89aa1] py-6 text-center italic">No online leave requests applied yet.</p>
          ) : (
            leaveRequests.map((req: any) => (
              <div key={req.id} className="py-3 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" size="sm">
                      {req.type} ({req.noOfDays} d)
                    </Badge>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{req.reason}</span>
                  </div>
                  <span className="text-[11px] text-[#53434B] dark:text-[#a89aa1] block">
                    {new Date(req.fromDate).toLocaleDateString()} &bull; {req.session} session
                  </span>
                  {req.documentUrl && (
                    <a
                      href={req.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 underline font-medium flex items-center gap-1"
                    >
                      <FileText className="w-3 h-3" /> View Uploaded Proof
                    </a>
                  )}
                </div>

                <Badge
                  variant={
                    req.status === 'APPROVED'
                      ? 'success'
                      : req.status === 'REJECTED'
                      ? 'danger'
                      : 'warning'
                  }
                  size="sm"
                >
                  {req.status}
                </Badge>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Apply Leave Modal */}
      {isApplyModalOpen && (
        <Modal
          isOpen={isApplyModalOpen}
          onClose={() => setIsApplyModalOpen(false)}
          title="Apply for Medical Leave (ML) / On Duty (OD)"
          maxWidth="md"
        >
          <form onSubmit={handleApplySubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Leave Category</label>
              <div className="grid grid-cols-2 gap-2">
                {(['ML', 'OD'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setLeaveType(t)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                      leaveType === t
                        ? 'bg-indigo-600 dark:bg-indigo-700 text-white border-indigo-600 shadow-sm'
                        : 'bg-white dark:bg-[#1e151b] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-[#38232c] hover:bg-slate-50 dark:hover:bg-[#271a21]'
                    }`}
                  >
                    {t === 'ML' ? 'Medical Leave (ML)' : 'On Duty (OD)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">No. of Days</label>
                <select
                  value={noOfDays}
                  onChange={(e) => handleDaysChange(parseFloat(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value={0.5}>0.5 Days (Half Day)</option>
                  <option value={1.0}>1.0 Day (Full Day)</option>
                  <option value={2.0}>2.0 Days</option>
                  <option value={3.0}>3.0 Days</option>
                  <option value={5.0}>5.0 Days</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Session
                  {noOfDays >= 2 && <span className="text-[#53434B] dark:text-[#a89aa1] font-normal"> (Locked to FULL)</span>}
                </label>
                <select
                  value={session}
                  disabled={noOfDays >= 2}
                  onChange={(e) => setSession(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
                >
                  {noOfDays === 0.5 ? (
                    <>
                      <option value="FN">Forenoon (FN)</option>
                      <option value="AN">Afternoon (AN)</option>
                    </>
                  ) : (
                    <option value="FULL">FULL Day</option>
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Reason / Clinical Summary
              </label>
              <textarea
                rows={2}
                placeholder="Reason for absence or OD event participation..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Supporting Document Proof (Medical Certificate / OD Letter)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <span className="text-[10px] text-[#53434B] dark:text-[#a89aa1] mt-1 block">
                PDF or JPG accepted (Max 5MB)
              </span>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-[#38232c]">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsApplyModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={applyLeaveMutation.isPending}>
                Submit Application
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default StudentPortalPage;
