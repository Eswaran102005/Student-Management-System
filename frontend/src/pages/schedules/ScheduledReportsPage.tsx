import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  Plus,
  Play,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Mail,
  FileText,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';

export const ScheduledReportsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [reportType, setReportType] = useState<'DAILY' | 'MONTHLY' | 'SEMESTER' | 'BOOST_UP'>('DAILY');
  const [recipients, setRecipients] = useState('');
  const [format, setFormat] = useState<'PDF' | 'EXCEL'>('PDF');
  const [scheduleFrequency, setScheduleFrequency] = useState('DAILY_6PM');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Fetch Schedules
  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ['scheduled-reports'],
    queryFn: async () => {
      const res = await api.get('/scheduler');
      return res.data.data;
    },
  });

  // Create Mutation
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('/scheduler', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
      setIsAddModalOpen(false);
      setName('');
      setRecipients('');
      setFeedback({ type: 'success', message: 'Automated report schedule created successfully' });
      setTimeout(() => setFeedback(null), 3500);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to create schedule',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  // Run Now Mutation
  const runNowMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/scheduler/${id}/run-now`);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
      setFeedback({ type: 'success', message: data.message });
      setTimeout(() => setFeedback(null), 3500);
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/scheduler/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
      setFeedback({ type: 'success', message: 'Report schedule deleted' });
      setTimeout(() => setFeedback(null), 3500);
    },
  });

  const getCronExpression = (freq: string) => {
    switch (freq) {
      case 'DAILY_6PM':
        return '0 18 * * 1-5';
      case 'WEEKLY_MON':
        return '0 8 * * 1';
      case 'MONTHLY_1ST':
        return '0 9 1 * *';
      default:
        return '0 18 * * 1-5';
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name,
      reportType,
      recipients,
      format,
      cronExpr: getCronExpression(scheduleFrequency),
      filtersJson: JSON.stringify({}),
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 rounded-xl">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Scheduled & Auto-Emailed Reports</h1>
            <p className="text-xs text-slate-500 dark:text-[#a89aa1] mt-0.5">
              Automate periodic attendance PDF/Excel exports dispatched directly to Principal and Department HOD inboxes
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsAddModalOpen(true)}
        >
          New Scheduled Job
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

      {/* Schedules List */}
      <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm overflow-hidden">
        <div className="divide-y divide-slate-100 dark:divide-[#38232c] text-xs">
          {schedules.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              No scheduled report jobs configured. Click "New Scheduled Job" to automate.
            </div>
          ) : (
            schedules.map((s: any) => (
              <div key={s.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#291b24] transition-colors">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white text-sm">{s.name}</span>
                    <Badge variant="primary" size="sm">
                      {s.reportType}
                    </Badge>
                    <Badge variant="neutral" size="sm">
                      {s.format}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-slate-500 dark:text-[#a89aa1] text-[11px]">
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-400" /> {s.cronExpr}
                    </span>
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-slate-400" /> {s.recipients}
                    </span>
                  </div>
                  {s.lastRunAt && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">
                      Last executed on: {new Date(s.lastRunAt).toLocaleString()}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Play className="w-3.5 h-3.5 text-indigo-600 dark:text-[#f0abb9]" />}
                    onClick={() => runNowMutation.mutate(s.id)}
                  >
                    Run Now
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                    onClick={() => deleteMutation.mutate(s.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Schedule Modal */}
      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Configure Automated Report Job"
          maxWidth="md"
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Schedule Job Name
              </label>
              <input
                type="text"
                placeholder="e.g. Daily Attendance Digest to Principal"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  Report Type
                </label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="DAILY">Daily Report</option>
                  <option value="MONTHLY">Monthly Report</option>
                  <option value="SEMESTER">Semester Report</option>
                  <option value="BOOST_UP">Boost-Up Report</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                  Attachment Format
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="PDF">PDF Document (.pdf)</option>
                  <option value="EXCEL">Excel Spreadsheet (.xlsx)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Execution Frequency
              </label>
              <select
                value={scheduleFrequency}
                onChange={(e) => setScheduleFrequency(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="DAILY_6PM">Every Working Day at 6:00 PM</option>
                <option value="WEEKLY_MON">Weekly on Monday at 8:00 AM</option>
                <option value="MONTHLY_1ST">Monthly on the 1st day at 9:00 AM</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Recipient Emails (comma-separated)
              </label>
              <input
                type="text"
                placeholder="principal@eduattend.edu, hod@eduattend.edu"
                value={recipients}
                onChange={(e) => setRecipients(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-[#38232c]">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsAddModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={createMutation.isPending}>
                Create Schedule
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default ScheduledReportsPage;
