import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  UserCheck,
  Plus,
  Trash2,
  Calendar,
  Clock,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';

function getTodayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const SubstituteAssignmentPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(getTodayLocal);
  const [hour, setHour] = useState<number>(1);
  const [originalStaffId, setOriginalStaffId] = useState('');
  const [substituteStaffId, setSubstituteStaffId] = useState('');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1. Fetch Users / Faculty
  const { data: users = [] } = useQuery({
    queryKey: ['rbac-users'],
    queryFn: async () => {
      const res = await api.get('/rbac/users', { params: { limit: 100 } });
      const payload = res.data?.data;
      return Array.isArray(payload) ? payload : payload?.users || [];
    },
  });

  const facultyUsers = (Array.isArray(users) ? users : []).filter((u: any) =>
    ['Staff', 'Faculty', 'HOD', 'Admin', 'Class Advisor'].includes(u.role?.name)
  );

  // 2. Fetch Substitutes
  const { data: substitutes = [], isLoading } = useQuery({
    queryKey: ['substitute-assignments', selectedDate],
    queryFn: async () => {
      const res = await api.get('/workflows/substitutes', {
        params: { date: selectedDate },
      });
      return res.data.data;
    },
  });

  // Assign Mutation
  const assignMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('/workflows/substitutes', payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['substitute-assignments'] });
      setIsAddModalOpen(false);
      setReason('');
      setFeedback({ type: 'success', message: data.message });
      setTimeout(() => setFeedback(null), 3500);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to assign proxy staff',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/workflows/substitutes/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['substitute-assignments'] });
      setFeedback({ type: 'success', message: 'Substitute assignment removed' });
      setTimeout(() => setFeedback(null), 3500);
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!originalStaffId || !substituteStaffId) return;
    assignMutation.mutate({
      date: selectedDate,
      hour,
      originalStaffId,
      substituteStaffId,
      reason,
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Proxy & Substitute Faculty Assignments</h1>
            <p className="text-xs text-slate-500 dark:text-[#a89aa1] mt-0.5">
              Assign substitute faculty for specific calendar dates and hour slots with automated schedule conflict detection
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsAddModalOpen(true)}
        >
          Assign Substitute
        </Button>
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

      {/* Date Filter Bar */}
      <div className="bg-white dark:bg-[#1e151b] p-4 rounded-xl border border-slate-200 dark:border-[#38232c] shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-700 dark:text-[#d1c3cb]">Filter by Date:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Assignments List */}
      <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm overflow-hidden">
        <div className="divide-y divide-slate-100 dark:divide-[#38232c] text-xs">
          {substitutes.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              No substitute assignments found for {selectedDate}.
            </div>
          ) : (
            substitutes.map((s: any) => (
              <div
                key={s.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#291b24] transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" size="sm">
                      Hour {s.hour}
                    </Badge>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {s.substituteStaff?.fullName} (Proxy)
                    </span>
                    <span className="text-slate-400">&larr; substituting for &rarr;</span>
                    <span className="font-semibold text-slate-700 dark:text-[#d1c3cb]">{s.originalStaff?.fullName}</span>
                  </div>
                  {s.reason && (
                    <p className="text-[11px] text-slate-500 dark:text-[#a89aa1] italic">Reason: {s.reason}</p>
                  )}
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                  onClick={() => deleteMutation.mutate(s.id)}
                >
                  Remove
                </Button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Assign Modal */}
      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Assign Proxy / Substitute Faculty"
          maxWidth="md"
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  Assignment Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  Target Hour Slot
                </label>
                <select
                  value={hour}
                  onChange={(e) => setHour(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {[1, 2, 3, 4, 5, 6].map((h) => (
                    <option key={h} value={h}>
                      Hour {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Original Regular Faculty
              </label>
              <select
                value={originalStaffId}
                onChange={(e) => setOriginalStaffId(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">Select regular faculty...</option>
                {facultyUsers.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.role?.name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Assigned Substitute Faculty
              </label>
              <select
                value={substituteStaffId}
                onChange={(e) => setSubstituteStaffId(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">Select substitute faculty...</option>
                {facultyUsers
                  .filter((u: any) => u.id !== originalStaffId)
                  .map((u: any) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.role?.name})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Assignment Reason (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Leave, External evaluation, Symposium escort"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-[#38232c]">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsAddModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={assignMutation.isPending}>
                Save Assignment
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default SubstituteAssignmentPage;
