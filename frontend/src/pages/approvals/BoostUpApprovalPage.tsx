import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  TrendingUp,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Search,
  Filter,
  Plus,
  X,
  FileText,
  UserCheck,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import Badge from '../../components/common/Badge';

export const BoostUpApprovalPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isPrincipalOrAdmin = user?.role === 'Principal' || user?.role === 'Admin';

  // Filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [selectedProgramme, setSelectedProgramme] = useState<string>('');
  const [selectedBatch, setSelectedBatch] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [selectedProforma, setSelectedProforma] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Modals & Action States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [actionModal, setActionModal] = useState<{
    type: 'APPROVE' | 'REJECT';
    request: any;
  } | null>(null);
  const [actionRemarks, setActionRemarks] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form State for New Request
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [targetProformaId, setTargetProformaId] = useState('');
  const [boostUpPercentage, setBoostUpPercentage] = useState<number>(5.0);
  const [requestRemarks, setRequestRemarks] = useState('');

  // 1. Fetch Cascading Masters
  const { data: cascadeData } = useQuery({
    queryKey: ['masters-cascade', selectedProgramme, selectedBatch],
    queryFn: async () => {
      const res = await api.get('/masters/cascade', {
        params: {
          programmeId: selectedProgramme || undefined,
          batchId: selectedBatch || undefined,
        },
      });
      return res.data.data;
    },
  });

  const programmes = cascadeData?.programmes || [];
  const batches = cascadeData?.batches || [];
  const sections = cascadeData?.sections || [];

  // 2. Fetch Requests Inbox
  const { data: inboxData, isLoading } = useQuery({
    queryKey: [
      'boost-up-requests',
      statusFilter,
      selectedProgramme,
      selectedBatch,
      selectedSection,
      selectedProforma,
      searchTerm,
    ],
    queryFn: async () => {
      const res = await api.get('/boost-up/requests', {
        params: {
          status: statusFilter,
          programmeId: selectedProgramme || undefined,
          batchId: selectedBatch || undefined,
          sectionId: selectedSection || undefined,
          proformaId: selectedProforma || undefined,
          search: searchTerm || undefined,
        },
      });
      return res.data.data;
    },
  });

  const requests = inboxData?.requests || [];
  const proformas = inboxData?.proformas || [];
  const summary = inboxData?.summary || { total: 0, pending: 0, approved: 0, rejected: 0 };

  // 3. Search Students for New Request Creation
  const { data: studentSearchResults } = useQuery({
    queryKey: ['search-students-boost', studentSearchQuery],
    queryFn: async () => {
      if (!studentSearchQuery || studentSearchQuery.length < 2) return [];
      const res = await api.get('/students', {
        params: { search: studentSearchQuery, limit: 10 },
      });
      return res.data.data.students || [];
    },
    enabled: studentSearchQuery.length >= 2,
  });

  // 3b. All students list for easy dropdown selection
  const { data: allStudents } = useQuery({
    queryKey: ['modal-all-students'],
    queryFn: async () => {
      const res = await api.get('/students', {
        params: { limit: 100 },
      });
      return res.data.data.students || [];
    },
    enabled: isCreateModalOpen,
  });

  // 4. Student Boost Preview Query
  const { data: studentPreviewData } = useQuery({
    queryKey: ['boost-student-preview', selectedStudent?.id],
    queryFn: async () => {
      if (!selectedStudent?.id) return null;
      const res = await api.get(`/boost-up/preview/${selectedStudent.id}`);
      return res.data.data;
    },
    enabled: !!selectedStudent?.id,
  });

  // Automatically adjust recommended percentage when target proforma is selected
  const handleProformaSelect = (pfId: string) => {
    setTargetProformaId(pfId);
    if (studentPreviewData?.proformaAnalysis) {
      const targetPf = studentPreviewData.proformaAnalysis.find(
        (p: any) => p.proformaId === pfId
      );
      if (targetPf && targetPf.recommendedBoost > 0) {
        setBoostUpPercentage(targetPf.recommendedBoost);
      }
    }
  };

  // 5. Submit Request Mutation
  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/boost-up/request', {
        studentId: selectedStudent?.id,
        proformaId: targetProformaId,
        percentage: Number(boostUpPercentage),
        remarks: requestRemarks,
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['boost-up-requests'] });
      setIsCreateModalOpen(false);
      resetCreateForm();
      setFeedback({ type: 'success', message: data.message });
      setTimeout(() => setFeedback(null), 4000);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to submit Boost Up request',
      });
      setTimeout(() => setFeedback(null), 5000);
    },
  });

  // 6. Approve / Reject Mutation
  const actionMutation = useMutation({
    mutationFn: async () => {
      if (!actionModal) return;
      const endpoint =
        actionModal.type === 'APPROVE'
          ? `/boost-up/${actionModal.request.id}/approve`
          : `/boost-up/${actionModal.request.id}/reject`;

      const res = await api.post(endpoint, {
        remarks: actionRemarks,
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['boost-up-requests'] });
      setActionModal(null);
      setActionRemarks('');
      setFeedback({ type: 'success', message: data.message });
      setTimeout(() => setFeedback(null), 4000);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Action failed',
      });
      setTimeout(() => setFeedback(null), 5000);
    },
  });

  const resetCreateForm = () => {
    setSelectedStudent(null);
    setStudentSearchQuery('');
    setTargetProformaId('');
    setBoostUpPercentage(5.0);
    setRequestRemarks('');
  };

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/50 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header & New Request Button */}
      <div className="bg-white dark:bg-[#1e151b] rounded-xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#fdf2f4] dark:bg-[#400010] border border-[#f0abb9] dark:border-[#800021] flex items-center justify-center text-[#800021] dark:text-[#f0abb9]">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Attendance Boost Up Approval Workflow
              </h1>
              <p className="text-xs text-slate-500 dark:text-[#a89aa1] font-medium">
                Review and approve staff-submitted attendance condonations and institutional shortage allowances.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              id="new-boost-up-btn"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#800021] hover:bg-[#6d0722] active:bg-brand-800 rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Boost Up Request</span>
            </button>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <div className="bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#a89aa1]">
                Total Requests
              </span>
              <FileText className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
              {summary.total}
            </p>
          </div>

          <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Pending Review
              </span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-black text-amber-800 dark:text-amber-200 mt-1 font-mono">
              {summary.pending}
            </p>
          </div>

          <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Approved
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-black text-emerald-800 dark:text-emerald-200 mt-1 font-mono">
              {summary.approved}
            </p>
          </div>

          <div className="bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                Rejected / Cancelled
              </span>
              <XCircle className="w-4 h-4 text-rose-500" />
            </div>
            <p className="text-2xl font-black text-rose-800 dark:text-rose-200 mt-1 font-mono">
              {summary.rejected}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Toolbar & Status Tabs */}
      <div className="bg-white dark:bg-[#1e151b] rounded-xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] p-5 space-y-4">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-2 border-b border-[#EADDE0] dark:border-[#38232c] pb-3 overflow-x-auto">
          {[
            { id: 'ALL', label: 'All Requests', count: summary.total },
            { id: 'PENDING', label: 'Pending Review', count: summary.pending },
            { id: 'APPROVED', label: 'Approved', count: summary.approved },
            { id: 'REJECTED', label: 'Rejected', count: summary.rejected },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                id={`status-tab-${tab.id.toLowerCase()}`}
                onClick={() => setStatusFilter(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#fdf2f4] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021]'
                    : 'text-slate-600 dark:text-[#c7b9c1] hover:text-slate-900 dark:hover:text-white hover:bg-[#FFF8F6] dark:hover:bg-[#140D11]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-[#f0abb9]/40 dark:bg-[#800021] text-[#800021] dark:text-white' : 'bg-slate-200 dark:bg-[#2a1b24] text-slate-700 dark:text-[#d1c3cb]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dropdowns & Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-end">
          {/* Programme */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1.5">
              Programme
            </label>
            <select
              value={selectedProgramme}
              onChange={(e) => {
                setSelectedProgramme(e.target.value);
                setSelectedBatch('');
                setSelectedSection('');
              }}
              className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-brand-500 font-medium"
            >
              <option value="">All Programmes</option>
              {programmes.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.code} - {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Batch */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1.5">
              Batch
            </label>
            <select
              value={selectedBatch}
              onChange={(e) => {
                setSelectedBatch(e.target.value);
                setSelectedSection('');
              }}
              disabled={!selectedProgramme}
              className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-brand-500 font-medium disabled:opacity-50"
            >
              <option value="">All Batches</option>
              {batches.map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1.5">
              Section
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              disabled={!selectedBatch}
              className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-brand-500 font-medium disabled:opacity-50"
            >
              <option value="">All Sections</option>
              {sections.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name.startsWith('Section') ? s.name : `Section ${s.name}`}
                </option>
              ))}
            </select>
          </div>

          {/* Proforma */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1.5">
              Proforma
            </label>
            <select
              value={selectedProforma}
              onChange={(e) => setSelectedProforma(e.target.value)}
              className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-brand-500 font-medium"
            >
              <option value="">All Proformas</option>
              {proformas.map((pf: any) => (
                <option key={pf.id} value={pf.id}>
                  {pf.code} - {pf.name}
                </option>
              ))}
            </select>
          </div>

          {/* Search */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1.5">
              Search Student
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Reg No or Name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg text-slate-800 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-brand-500 font-medium"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Requests Inbox Table */}
      <div className="bg-white dark:bg-[#1e151b] rounded-xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 dark:bg-[#140D11] text-white uppercase text-[10px] tracking-wider font-bold">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Register Number</th>
                <th className="py-3 px-4">Student Details</th>
                <th className="py-3 px-4">Target Proforma</th>
                <th className="py-3 px-3 text-center">Requested Boost %</th>
                <th className="py-3 px-4">Staff Remarks / Justification</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions / Reviewed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#38232c]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="animate-spin w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full mx-auto mb-2" />
                    Loading Boost Up inbox...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No Boost Up requests found for this filter.
                  </td>
                </tr>
              ) : (
                requests.map((req: any, idx: number) => {
                  const isPending = req.status === 'PENDING';
                  const isApproved = req.status === 'APPROVED';

                  return (
                    <tr key={req.id} className="hover:bg-[#FFF8F6] dark:hover:bg-[#291b24] transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-brand-900 dark:text-[#f0abb9]">
                        {req.student?.registerNo}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800 dark:text-white">
                          {req.student?.fullName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {req.student?.programme?.code} | {req.student?.section?.name}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700 dark:text-[#d1c3cb]">
                        <div className="font-bold text-slate-800 dark:text-white">{req.proforma?.code}</div>
                        <div className="text-[10px] text-slate-400">
                          {req.proforma?.minPercent}% - {req.proforma?.maxPercent}%
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-block px-2.5 py-1 rounded-md font-mono font-bold text-[#800021] dark:text-[#f0abb9] bg-[#fdf2f4] dark:bg-[#400010] border border-[#f0abb9] dark:border-[#800021]">
                          +{req.percentage}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-[#c7b9c1] max-w-xs truncate" title={req.remarks}>
                        {req.remarks || '-'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            isApproved
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : isPending
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                          }`}
                        >
                          {isApproved && <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />}
                          {isPending && <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />}
                          {!isApproved && !isPending && <XCircle className="w-3 h-3 text-rose-600 dark:text-rose-400" />}
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isPending && isPrincipalOrAdmin ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              id={`approve-btn-${req.id}`}
                              onClick={() => setActionModal({ type: 'APPROVE', request: req })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 rounded-md transition-colors cursor-pointer"
                              title="Approve Boost Up Request"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Approve</span>
                            </button>
                            <button
                              id={`reject-btn-${req.id}`}
                              onClick={() => setActionModal({ type: 'REJECT', request: req })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 rounded-md transition-colors cursor-pointer"
                              title="Reject Boost Up Request"
                            >
                              <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <div className="text-right">
                            <div className="font-semibold text-slate-700 dark:text-white">
                              {req.approvedBy?.fullName || '-'}
                            </div>
                            {req.approvedAt && (
                              <div className="text-[10px] text-slate-400">
                                {new Date(req.approvedAt).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: NEW BOOST UP REQUEST */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e151b] rounded-2xl shadow-xl border border-[#EADDE0] dark:border-[#38232c] w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#FFF8F6] dark:bg-[#140D11] border-b border-[#EADDE0] dark:border-[#38232c] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] flex items-center justify-center font-bold">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Submit Attendance Boost Up Request
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#a89aa1]">
                    Apply for condonation or shortage adjustment for a student.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsCreateModalOpen(false);
                  resetCreateForm();
                }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Step 1: Search & Pick Student */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  1. Select or Search Student *
                </label>
                <select
                  id="student-select-dropdown"
                  value={selectedStudent?.id || ''}
                  onChange={(e) => {
                    if (!e.target.value) {
                      setSelectedStudent(null);
                      setStudentSearchQuery('');
                      return;
                    }
                    const st = allStudents?.find((s: any) => s.id === e.target.value);
                    if (st) {
                      setSelectedStudent(st);
                      setStudentSearchQuery(`${st.registerNo} - ${st.fullName}`);
                    }
                  }}
                  className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:ring-2 focus:ring-brand-500 font-medium mb-2 cursor-pointer"
                >
                  <option value="">-- Choose Student from Directory --</option>
                  {allStudents?.map((st: any) => (
                    <option key={st.id} value={st.id}>
                      {st.registerNo} - {st.fullName} ({st.programme?.code})
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="search-student-modal-input"
                    type="text"
                    placeholder="Or type to search (e.g. Deva, Chetan, BCA)..."
                    value={studentSearchQuery}
                    onChange={(e) => setStudentSearchQuery(e.target.value)}
                    className="w-full text-xs pl-9 pr-3 py-2 bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg text-slate-800 dark:text-white focus:ring-2 focus:ring-brand-500 font-medium"
                  />
                </div>

                {/* Search Results Dropdown List */}
                {studentSearchResults && studentSearchResults.length > 0 && !selectedStudent && (
                  <div className="mt-1 border border-[#EADDE0] dark:border-[#38232c] rounded-lg bg-white dark:bg-[#140D11] shadow-lg max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-[#38232c]">
                    {studentSearchResults.map((st: any) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setSelectedStudent(st);
                          setStudentSearchQuery(`${st.registerNo} - ${st.fullName}`);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#FFF8F6] dark:hover:bg-[#291b24] flex items-center justify-between text-xs cursor-pointer"
                      >
                        <span className="font-mono font-bold text-brand-900 dark:text-[#f0abb9]">{st.registerNo}</span>
                        <span className="font-medium text-slate-800 dark:text-white">{st.fullName}</span>
                        <span className="text-[10px] text-slate-400">
                          {st.programme?.code} ({st.section?.name})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Student Attendance Preview Card */}
              {selectedStudent && (
                <div className="bg-[#fdf2f4]/60 dark:bg-[#400010]/30 border border-[#f0abb9] dark:border-[#800021] rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-brand-950 dark:text-[#f0abb9] font-mono">
                        {selectedStudent.registerNo}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 dark:text-white ml-2">
                        {selectedStudent.fullName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudent(null);
                        setStudentSearchQuery('');
                      }}
                      className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      Change
                    </button>
                  </div>

                  {studentPreviewData && (
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-brand-200/60 dark:border-[#800021]/40 text-center">
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-[#a89aa1] uppercase block">Attended</span>
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                          {studentPreviewData.attendance.presentHours} Hours
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-[#a89aa1] uppercase block">ML/OD</span>
                        <span className="text-xs font-bold text-blue-700 dark:text-blue-400 font-mono">
                          {studentPreviewData.attendance.mlodHours} Hours
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-[#a89aa1] uppercase block">Current %</span>
                        <span className="text-xs font-extrabold text-brand-800 dark:text-[#f0abb9] font-mono">
                          {studentPreviewData.attendance.currentPercentage}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 2: Target Proforma */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  2. Select Target Proforma *
                </label>
                <select
                  id="target-proforma-select"
                  value={targetProformaId}
                  onChange={(e) => handleProformaSelect(e.target.value)}
                  className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:ring-2 focus:ring-brand-500 font-medium"
                >
                  <option value="">Select Proforma Category</option>
                  {proformas.map((pf: any) => (
                    <option key={pf.id} value={pf.id}>
                      {pf.code} ({pf.minPercent}% - {pf.maxPercent}%) - {pf.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 3: Requested Boost Up Percentage */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-[#d1c3cb]">
                    3. Boost Up Percentage to Add (%) *
                  </label>
                  <span className="text-[11px] font-mono font-bold text-[#800021] dark:text-[#f0abb9]">
                    +{boostUpPercentage}%
                  </span>
                </div>
                <input
                  id="boost-up-percentage-input"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="50"
                  value={boostUpPercentage}
                  onChange={(e) => setBoostUpPercentage(parseFloat(e.target.value) || 0)}
                  className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:ring-2 focus:ring-brand-500 font-medium font-mono"
                />
              </div>

              {/* Step 4: Remarks / Justification */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  4. Staff Remarks / Justification *
                </label>
                <textarea
                  id="boost-up-remarks-input"
                  rows={3}
                  placeholder="Detail the valid justification (e.g., Medical cert verified, university sports representation, etc.)..."
                  value={requestRemarks}
                  onChange={(e) => setRequestRemarks(e.target.value)}
                  className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:ring-2 focus:ring-brand-500 font-medium"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-[#FFF8F6] dark:bg-[#140D11] border-t border-[#EADDE0] dark:border-[#38232c] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  resetCreateForm();
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-[#c7b9c1] hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#291b24] rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="submit-boost-up-btn"
                type="button"
                onClick={() => createMutation.mutate()}
                disabled={
                  !selectedStudent ||
                  !targetProformaId ||
                  boostUpPercentage <= 0 ||
                  requestRemarks.trim().length < 3 ||
                  createMutation.isPending
                }
                className="px-4 py-2 text-xs font-semibold text-white bg-[#800021] hover:bg-[#6d0722] active:bg-brand-800 rounded-lg transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {createMutation.isPending ? 'Submitting...' : 'Submit to Principal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: PRINCIPAL APPROVE / REJECT CONFIRMATION */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e151b] rounded-2xl shadow-xl border border-[#EADDE0] dark:border-[#38232c] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div
              className={`px-6 py-4 border-b flex items-center justify-between ${
                actionModal.type === 'APPROVE'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {actionModal.type === 'APPROVE' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                )}
                <h3 className="text-sm font-bold">
                  {actionModal.type === 'APPROVE' ? 'Approve Boost Up' : 'Reject Boost Up'}
                </h3>
              </div>
              <button
                onClick={() => {
                  setActionModal(null);
                  setActionRemarks('');
                }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-xs text-slate-600 dark:text-[#c7b9c1]">
                You are about to{' '}
                <strong
                  className={actionModal.type === 'APPROVE' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}
                >
                  {actionModal.type.toLowerCase()}
                </strong>{' '}
                the attendance boost up request for:
                <div className="mt-2 p-3 bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl space-y-1">
                  <div className="font-bold text-slate-800 dark:text-white font-mono">
                    {actionModal.request.student?.registerNo} - {actionModal.request.student?.fullName}
                  </div>
                  <div className="text-slate-500 dark:text-[#a89aa1]">
                    Target: {actionModal.request.proforma?.name} (+{actionModal.request.percentage}%)
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  {actionModal.type === 'APPROVE'
                    ? 'Principal Review Remarks (Optional)'
                    : 'Rejection Reason (Required) *'}
                </label>
                <textarea
                  id="action-modal-remarks-input"
                  rows={3}
                  placeholder={
                    actionModal.type === 'APPROVE'
                      ? 'Approved under institutional condonation quota...'
                      : 'State the specific reason for rejecting this boost up request...'
                  }
                  value={actionRemarks}
                  onChange={(e) => setActionRemarks(e.target.value)}
                  className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-slate-300 dark:border-[#38232c] rounded-lg px-3 py-2 text-slate-800 dark:text-white focus:ring-2 focus:ring-brand-500 font-medium"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-[#FFF8F6] dark:bg-[#140D11] border-t border-[#EADDE0] dark:border-[#38232c] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActionModal(null);
                  setActionRemarks('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-[#c7b9c1] hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#291b24] rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="confirm-action-modal-btn"
                type="button"
                onClick={() => actionMutation.mutate()}
                disabled={
                  (actionModal.type === 'REJECT' && actionRemarks.trim().length < 3) ||
                  actionMutation.isPending
                }
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors shadow-xs disabled:opacity-50 cursor-pointer ${
                  actionModal.type === 'APPROVE'
                    ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                    : 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800'
                }`}
              >
                {actionMutation.isPending
                  ? 'Processing...'
                  : actionModal.type === 'APPROVE'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BoostUpApprovalPage;
