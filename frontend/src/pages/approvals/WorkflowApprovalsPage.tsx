import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GitPullRequest,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  AlertCircle,
  FileText,
  UserCheck,
  Calendar,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';

export const WorkflowApprovalsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'CORRECTIONS' | 'LEAVES'>('CORRECTIONS');
  const [actionModal, setActionModal] = useState<{
    type: 'CORRECTION' | 'LEAVE';
    action: 'APPROVE' | 'REJECT';
    item: any;
  } | null>(null);
  const [remarks, setRemarks] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1. Fetch Correction Requests
  const { data: corrections = [], isLoading: isLoadingCorrections } = useQuery({
    queryKey: ['workflow-corrections'],
    queryFn: async () => {
      const res = await api.get('/workflows/corrections');
      return res.data.data;
    },
  });

  // 2. Fetch Online Leave Requests
  const { data: leaveRequests = [], isLoading: isLoadingLeaves } = useQuery({
    queryKey: ['workflow-leaves'],
    queryFn: async () => {
      const res = await api.get('/workflows/leaves/inbox');
      return res.data.data;
    },
  });

  // Review Correction Mutation
  const reviewCorrectionMutation = useMutation({
    mutationFn: async ({ id, action, remarks }: { id: string; action: string; remarks: string }) => {
      const res = await api.patch(`/workflows/corrections/${id}/review`, { action, remarks });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['workflow-corrections'] });
      setActionModal(null);
      setRemarks('');
      setFeedback({ type: 'success', message: data.message });
      setTimeout(() => setFeedback(null), 3500);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to review correction request',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  // Review Leave Mutation
  const reviewLeaveMutation = useMutation({
    mutationFn: async ({ id, action, remarks }: { id: string; action: string; remarks: string }) => {
      const res = await api.patch(`/workflows/leaves/${id}/review`, { action, remarks });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['workflow-leaves'] });
      setActionModal(null);
      setRemarks('');
      setFeedback({ type: 'success', message: data.message });
      setTimeout(() => setFeedback(null), 3500);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to review leave application',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  const handleConfirmAction = () => {
    if (!actionModal) return;
    if (actionModal.type === 'CORRECTION') {
      reviewCorrectionMutation.mutate({
        id: actionModal.item.id,
        action: actionModal.action,
        remarks,
      });
    } else {
      reviewLeaveMutation.mutate({
        id: actionModal.item.id,
        action: actionModal.action,
        remarks,
      });
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <GitPullRequest className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Workflow & Correction Approvals</h1>
            <p className="text-xs text-slate-500 dark:text-[#a89aa1] mt-0.5">
              Review locked attendance correction requests with before/after diffs and student leave applications
            </p>
          </div>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center bg-slate-100 dark:bg-[#140D11] p-1 rounded-xl border border-transparent dark:border-[#38232c]">
          <button
            onClick={() => setActiveTab('CORRECTIONS')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'CORRECTIONS'
                ? 'bg-white dark:bg-[#2a1b24] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-[#a89aa1] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Attendance Corrections
          </button>
          <button
            onClick={() => setActiveTab('LEAVES')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'LEAVES'
                ? 'bg-white dark:bg-[#2a1b24] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-[#a89aa1] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Student Leave Requests
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 border shadow-sm transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/50'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800/50'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* TAB 1: CORRECTION REQUESTS */}
      {activeTab === 'CORRECTIONS' && (
        <div className="space-y-4">
          {corrections.length === 0 ? (
            <div className="bg-white dark:bg-[#1e151b] p-8 rounded-2xl border border-slate-200 dark:border-[#38232c] text-center text-slate-400 text-xs">
              No locked hour correction requests submitted.
            </div>
          ) : (
            corrections.map((req: any) => (
              <div
                key={req.id}
                className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-[#38232c] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white text-sm">
                        {req.header?.programme?.name || 'Programme'} &bull; Hour {req.header?.hour}
                      </span>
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
                    <span className="text-[11px] text-slate-500 dark:text-[#a89aa1]">
                      Requested by {req.requester?.fullName} on {new Date(req.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {req.status === 'PENDING' && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          setActionModal({ type: 'CORRECTION', action: 'REJECT', item: req })
                        }
                      >
                        Reject
                      </Button>
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() =>
                          setActionModal({ type: 'CORRECTION', action: 'APPROVE', item: req })
                        }
                      >
                        Approve & Apply
                      </Button>
                    </div>
                  )}
                </div>

                <div className="text-xs text-slate-700 dark:text-[#d1c3cb] bg-slate-50 dark:bg-[#140D11] p-3 rounded-xl border border-slate-100 dark:border-[#38232c]">
                  <span className="font-semibold text-slate-900 dark:text-white">Reason:</span> {req.reason}
                </div>

                {/* Proposed Changes Diff Table */}
                <div>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#a89aa1] uppercase tracking-wider block mb-1.5">
                    Proposed Student Adjustments:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {req.proposedChanges?.map((ch: any, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 bg-slate-50/80 dark:bg-[#140D11] rounded-lg text-xs border border-slate-200/70 dark:border-[#38232c]"
                      >
                        <div>
                          <span className="font-medium text-slate-800 dark:text-white block">
                            {ch.studentName || `Student ID: ${ch.studentId.slice(0, 8)}...`}
                          </span>
                          {ch.registerNo && (
                            <span className="text-[10px] font-mono text-slate-400">{ch.registerNo}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {ch.previousStatus && (
                            <span className="text-slate-400 text-[10px]">{ch.previousStatus} &rarr;</span>
                          )}
                          <Badge variant={ch.newStatus === 'PRESENT' ? 'success' : 'danger'} size="sm">
                            {ch.newStatus}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {req.reviewRemarks && (
                  <div className="text-xs text-slate-500 dark:text-[#a89aa1] border-t border-slate-100 dark:border-[#38232c] pt-2">
                    <b>Reviewer Remark:</b> {req.reviewRemarks}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: ONLINE LEAVE REQUESTS */}
      {activeTab === 'LEAVES' && (
        <div className="space-y-4">
          {leaveRequests.length === 0 ? (
            <div className="bg-white dark:bg-[#1e151b] p-8 rounded-2xl border border-slate-200 dark:border-[#38232c] text-center text-slate-400 text-xs">
              No online leave applications submitted.
            </div>
          ) : (
            leaveRequests.map((l: any) => (
              <div
                key={l.id}
                className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-[#38232c] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white text-sm">{l.student?.fullName}</span>
                      <span className="text-xs font-mono text-slate-500 dark:text-[#a89aa1]">({l.student?.registerNo})</span>
                      <Badge variant="primary" size="sm">
                        {l.type} LEAVE
                      </Badge>
                      <Badge
                        variant={
                          l.status === 'APPROVED'
                            ? 'success'
                            : l.status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {l.status}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-[#a89aa1]">
                      Duration: <b>{l.noOfDays} Day(s)</b> ({l.session} session) &bull;{' '}
                      {new Date(l.fromDate).toLocaleDateString()} to{' '}
                      {new Date(l.toDate).toLocaleDateString()}
                    </span>
                  </div>

                  {l.status === 'PENDING' && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          setActionModal({ type: 'LEAVE', action: 'REJECT', item: l })
                        }
                      >
                        Reject
                      </Button>
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() =>
                          setActionModal({ type: 'LEAVE', action: 'APPROVE', item: l })
                        }
                      >
                        Approve Leave
                      </Button>
                    </div>
                  )}
                </div>

                <div className="text-xs text-slate-700 dark:text-[#d1c3cb] bg-slate-50 dark:bg-[#140D11] p-3 rounded-xl border border-slate-100 dark:border-[#38232c]">
                  <span className="font-semibold text-slate-900 dark:text-white">Reason:</span> {l.reason}
                </div>

                {/* Supporting Document Proof */}
                {l.documentUrl && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600 dark:text-[#c7b9c1]">Attached Proof:</span>
                    <a
                      href={l.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-[#f0abb9] hover:text-indigo-700 underline font-medium"
                    >
                      <FileText className="w-3.5 h-3.5" /> View Medical Certificate / OD Letter
                    </a>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      {actionModal && (
        <Modal
          isOpen={Boolean(actionModal)}
          onClose={() => setActionModal(null)}
          title={`Confirm ${actionModal.action} Request`}
          maxWidth="sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-[#c7b9c1] leading-relaxed">
              Are you sure you want to <b>{actionModal.action.toLowerCase()}</b> this{' '}
              {actionModal.type === 'CORRECTION' ? 'attendance correction' : 'student leave application'}?
              {actionModal.action === 'APPROVE' && actionModal.type === 'LEAVE' && (
                <span className="block mt-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  This will automatically generate the official ML/OD entry in the attendance database.
                </span>
              )}
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Reviewer Remarks (Optional)
              </label>
              <textarea
                rows={3}
                placeholder="Enter remarks or justification..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-[#38232c]">
              <Button variant="secondary" size="sm" onClick={() => setActionModal(null)}>
                Cancel
              </Button>
              <Button
                variant={actionModal.action === 'APPROVE' ? 'success' : 'danger'}
                size="sm"
                onClick={handleConfirmAction}
              >
                Confirm {actionModal.action}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default WorkflowApprovalsPage;
