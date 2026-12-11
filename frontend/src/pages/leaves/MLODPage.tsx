import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Search,
  User,
  GraduationCap,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
  Award,
  ShieldCheck,
  X,
  Stethoscope,
  Briefcase,
  History,
  Trash2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';

interface StudentSearchResult {
  id: string;
  registerNo: string;
  fullName: string;
  applicationId: string;
  contactNo: string;
  parentEmail?: string;
  status: string;
  programme: { id: string; code: string; name: string };
  batch: { id: string; name: string };
  section: { id: string; name: string };
}

interface MLODHistoryItem {
  id: string;
  type: 'ML' | 'OD';
  noOfDays: number;
  fromDate: string;
  toDate: string;
  session: 'FULL' | 'FN' | 'AN';
  reason?: string;
  createdAt: string;
}

export const MLODPage: React.FC = () => {
  const queryClient = useQueryClient();
  const toast = useToast();

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentSearchResult | null>(null);

  // Form State
  const todayStr = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    type: 'ML' as 'ML' | 'OD',
    noOfDays: 1,
    fromDate: todayStr,
    toDate: todayStr,
    session: 'FULL' as 'FULL' | 'FN' | 'AN',
    reason: '',
  });

  // Search query
  const { data: searchResults, isFetching: isSearching } = useQuery({
    queryKey: ['student-search', searchQuery],
    queryFn: async () => {
      if (!searchQuery.trim()) return [];
      const res = await api.get('/leaves/search-student', {
        params: { query: searchQuery.trim() },
      });
      return res.data.data as StudentSearchResult[];
    },
    enabled: searchQuery.trim().length >= 2,
  });

  // Query ML/OD history for selected student
  const { data: mlodHistory, isFetching: isHistoryLoading } = useQuery({
    queryKey: ['student-mlod-history', selectedStudent?.id],
    queryFn: async () => {
      if (!selectedStudent?.id) return [];
      const res = await api.get(`/leaves/mlod/student/${selectedStudent.id}`);
      return res.data.data as MLODHistoryItem[];
    },
    enabled: Boolean(selectedStudent?.id),
  });

  // Handle No. of Days change and auto-enforce session rules
  const handleDaysChange = (days: number) => {
    let newSession: 'FULL' | 'FN' | 'AN' = formData.session;
    if (days >= 2) {
      newSession = 'FULL';
    } else if (days === 0.5) {
      if (newSession === 'FULL') newSession = 'FN';
    } else if (days === 1) {
      newSession = 'FULL';
    }
    setFormData((prev) => ({
      ...prev,
      noOfDays: days,
      session: newSession,
    }));
  };

  const deleteMutation = useMutation({
    mutationFn: async (entryId: string) => {
      const res = await api.delete(`/leaves/mlod/${entryId}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Entry Deleted', 'ML/OD record has been removed.');
      queryClient.invalidateQueries({ queryKey: ['student-mlod-history', selectedStudent?.id] });
    },
    onError: (err: any) => {
      toast.error('Delete Failed', err.response?.data?.message || 'Unable to delete ML/OD entry.');
    },
  });

  // Submit ML/OD
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStudent) throw new Error('Please select a student');
      const res = await api.post('/leaves/mlod', {
        studentId: selectedStudent.id,
        ...formData,
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(
        'Leave Entry Recorded!',
        data.message || 'ML/OD entry successfully saved and synced to attendance.'
      );
      queryClient.invalidateQueries({ queryKey: ['student-mlod-history', selectedStudent?.id] });
      // Reset form fields
      setFormData({
        type: 'ML',
        noOfDays: 1,
        fromDate: todayStr,
        toDate: todayStr,
        session: 'FULL',
        reason: '',
      });
    },
    onError: (err: any) => {
      toast.error(
        'Submission Failed',
        err.response?.data?.message || 'Failed to save ML/OD entry.'
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      toast.warning('Selection Required', 'Please search and select a student first.');
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      <PageHeader
        title="Medical Leave (ML) & On Duty (OD)"
        subtitle="Manage official student duty and medical leaves with strict academic session rules."
        breadcrumbs={[{ label: 'Leaves' }, { label: 'ML / OD' }]}
        badge={
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FF69B4]" />
            <span>Attendance Duty Integration</span>
          </span>
        }
      />

      {/* 1. Student Search Section */}
      <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] shadow-xs space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1]">
          Search Student by Register Number or Name
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-[#81747A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type Reg No e.g. BCA-2024-A-0001 or student name..."
            className="w-full pl-10 pr-9 py-2.5 bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl text-xs sm:text-sm font-semibold text-[#292126] dark:text-white placeholder-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021]/20 focus:border-[#800021] transition-all"
          />
          {isSearching && (
            <RefreshCw className="w-4 h-4 text-[#800021] dark:text-[#f0abb9] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
          )}
        </div>

        {/* Live Search Results Dropdown */}
        <AnimatePresence>
          {searchResults && searchResults.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="border border-[#EADDE0] dark:border-[#38232c] rounded-2xl max-h-60 overflow-y-auto divide-y divide-[#f4eaec] dark:divide-[#2d1e26] bg-white dark:bg-[#1e151b] shadow-xl z-20 relative"
            >
              {searchResults.map((st) => (
                <div
                  key={st.id}
                  onClick={() => {
                    setSelectedStudent(st);
                    setSearchQuery('');
                  }}
                  className="p-3.5 hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] cursor-pointer flex items-center justify-between transition-colors text-left"
                >
                  <div>
                    <div className="font-extrabold text-xs text-[#292126] dark:text-white">
                      {st.fullName}
                    </div>
                    <div className="text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                      <span className="font-mono font-bold text-[#800021] dark:text-[#f0abb9]">
                        {st.registerNo}
                      </span>{' '}
                      • {st.programme.code} - {st.batch.name} (Sec {st.section.name})
                    </div>
                  </div>
                  <StatusBadge status={st.status} size="sm" />
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. Main Work Area: Student Profile & ML/OD Application Form */}
      {selectedStudent ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Selected Student Details Card */}
          <div className="p-6 rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] shadow-xs space-y-4 h-fit">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADDE0] dark:border-[#38232c]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1]">
                Selected Candidate
              </span>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] hover:underline"
              >
                Change
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#800021] to-[#881144] text-white flex items-center justify-center font-extrabold text-base shadow-xs shrink-0">
                {selectedStudent.fullName.charAt(0)}
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm text-[#292126] dark:text-white truncate">
                  {selectedStudent.fullName}
                </h3>
                <p className="font-mono text-xs font-bold text-[#800021] dark:text-[#f0abb9]">
                  {selectedStudent.registerNo}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs pt-2 border-t border-[#f4eaec] dark:border-[#2d1e26]">
              <div className="flex justify-between">
                <span className="text-[#81747A] dark:text-[#a89aa1]">Programme:</span>
                <span className="font-bold text-[#292126] dark:text-white">
                  {selectedStudent.programme.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#81747A] dark:text-[#a89aa1]">Batch / Section:</span>
                <span className="font-bold text-[#292126] dark:text-white">
                  {selectedStudent.batch.name} (Sec {selectedStudent.section.name})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#81747A] dark:text-[#a89aa1]">Mobile:</span>
                <span className="font-mono font-medium">{selectedStudent.contactNo}</span>
              </div>
            </div>
          </div>

          {/* Right (2/3): Form & History */}
          <div className="lg:col-span-2 space-y-6">
            <form
              onSubmit={handleSubmit}
              className="p-6 sm:p-7 rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] shadow-xs space-y-5"
            >
              <h3 className="text-sm font-extrabold text-[#292126] dark:text-white pb-3 border-b border-[#EADDE0] dark:border-[#38232c]">
                Record Leave Authorization
              </h3>

              {/* Leave Type Toggle */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-2">
                  Leave Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, type: 'ML' }))}
                    className={`p-3.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      formData.type === 'ML'
                        ? 'bg-[#800021] text-white border-[#800021] shadow-md'
                        : 'bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] dark:text-[#a89aa1] border-[#EADDE0] dark:border-[#38232c]'
                    }`}
                  >
                    <Stethoscope className="w-4 h-4" />
                    <span>Medical Leave (ML)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, type: 'OD' }))}
                    className={`p-3.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      formData.type === 'OD'
                        ? 'bg-[#243A66] text-white border-[#243A66] shadow-md'
                        : 'bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] dark:text-[#a89aa1] border-[#EADDE0] dark:border-[#38232c]'
                    }`}
                  >
                    <Briefcase className="w-4 h-4" />
                    <span>On Duty (OD)</span>
                  </button>
                </div>
              </div>

              {/* Duration and Session Rules */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                    No. of Days
                  </label>
                  <select
                    value={formData.noOfDays}
                    onChange={(e) => handleDaysChange(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold"
                  >
                    <option value={0.5}>0.5 Day (Half Day)</option>
                    <option value={1}>1.0 Day (Full Day)</option>
                    <option value={2}>2.0 Days</option>
                    <option value={3}>3.0 Days</option>
                    <option value={5}>5.0 Days</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                    Session Slot
                  </label>
                  <select
                    value={formData.session}
                    onChange={(e) => setFormData((p) => ({ ...p, session: e.target.value as any }))}
                    disabled={formData.noOfDays >= 1}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold disabled:opacity-50"
                  >
                    {formData.noOfDays === 0.5 ? (
                      <>
                        <option value="FN">Forenoon (FN: Hours 1–3)</option>
                        <option value="AN">Afternoon (AN: Hours 4–6)</option>
                      </>
                    ) : (
                      <option value="FULL">Full Day (All Hours)</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Date Ranges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={formData.fromDate}
                    onChange={(e) => setFormData((p) => ({ ...p, fromDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={formData.toDate}
                    onChange={(e) => setFormData((p) => ({ ...p, toDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold"
                    required
                  />
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                  Authorized Remarks / Medical Certificate Details
                </label>
                <input
                  type="text"
                  value={formData.reason}
                  onChange={(e) => setFormData((p) => ({ ...p, reason: e.target.value }))}
                  placeholder="e.g. State level symposium paper presentation"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white text-xs"
                />
              </div>

              {/* Submit */}
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-6 py-2.5 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-lg transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {saveMutation.isPending ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Recording Leave...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save & Authorize ML/OD</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Past History */}
            <div className="p-6 rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-[#EADDE0] dark:border-[#38232c]">
                <History className="w-4 h-4 text-[#800021] dark:text-[#f0abb9]" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                  Student Leave Record History
                </h4>
              </div>

              {isHistoryLoading ? (
                <p className="text-xs text-[#81747A] animate-pulse">Loading history...</p>
              ) : mlodHistory && mlodHistory.length > 0 ? (
                <div className="divide-y divide-[#f4eaec] dark:divide-[#2d1e26] text-xs">
                  {mlodHistory.map((h) => (
                    <div key={h.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={h.type} size="sm" />
                          <span className="font-bold text-[#292126] dark:text-white">
                            {h.noOfDays} Day ({h.session})
                          </span>
                        </div>
                        {h.reason && (
                          <p className="text-[11px] text-[#81747A] dark:text-[#a89aa1] mt-0.5">
                            {h.reason}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-mono text-[#81747A]">
                          {new Date(h.fromDate).toLocaleDateString()}
                          {h.toDate && h.toDate !== h.fromDate ? ` – ${new Date(h.toDate).toLocaleDateString()}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(h.id)}
                          disabled={deleteMutation.isPending}
                          className="p-1 text-rose-500 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
                          title="Delete ML/OD entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#81747A] dark:text-[#a89aa1]">
                  No past ML/OD entries found for this student.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="p-12 rounded-3xl border border-dashed border-[#EADDE0] dark:border-[#38232c] text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] flex items-center justify-center mx-auto text-[#800021] dark:text-[#f0abb9]">
            <Search className="w-6 h-6 opacity-60" />
          </div>
          <h3 className="font-extrabold text-sm text-[#292126] dark:text-white">
            No Student Selected
          </h3>
          <p className="text-xs text-[#81747A] dark:text-[#a89aa1] max-w-sm mx-auto">
            Use the search bar above to look up an active student by Register Number (e.g.{' '}
            <code className="font-mono text-[#800021] dark:text-[#f0abb9]">BCA-2024-A-0001</code>) to apply
            Medical Leave or On Duty credit.
          </p>
        </div>
      )}
    </div>
  );
};

export default MLODPage;
