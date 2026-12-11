import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Mail,
  MessageSquare,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  RotateCw,
  Search,
  Edit,
  Save,
  Send,
  Sparkles,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';

export const NotificationTemplatesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'TEMPLATES' | 'LOGS'>('TEMPLATES');
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null);
  const [subjectInput, setSubjectInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1. Fetch Templates
  const { data: templates = [], isLoading: isLoadingTemplates } = useQuery({
    queryKey: ['notification-templates'],
    queryFn: async () => {
      const res = await api.get('/notifications/templates');
      return res.data.data;
    },
  });

  // 2. Fetch Logs
  const { data: logs = [], isLoading: isLoadingLogs } = useQuery({
    queryKey: ['notification-logs'],
    queryFn: async () => {
      const res = await api.get('/notifications/logs?limit=50');
      return res.data.data;
    },
  });

  // Update Template Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ code, subject, bodyText }: { code: string; subject: string; bodyText: string }) => {
      const res = await api.put(`/notifications/templates/${code}`, { subject, bodyText });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-templates'] });
      setEditingTemplate(null);
      setFeedback({ type: 'success', message: 'Notification template updated successfully' });
      setTimeout(() => setFeedback(null), 3500);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update template',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  // Retry Mutation
  const retryMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/notifications/logs/${id}/retry`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-logs'] });
      setFeedback({ type: 'success', message: 'Notification retry successfully queued' });
      setTimeout(() => setFeedback(null), 3500);
    },
  });

  const placeholders = [
    { label: 'Student Name', tag: '{studentName}' },
    { label: 'Register No', tag: '{registerNo}' },
    { label: 'Date', tag: '{date}' },
    { label: 'Hour', tag: '{hour}' },
    { label: 'Attendance %', tag: '{percentage}' },
  ];

  const handleInsertTag = (tag: string) => {
    setBodyInput((prev) => prev + ` ${tag} `);
  };

  const openEditModal = (tmpl: any) => {
    setEditingTemplate(tmpl);
    setSubjectInput(tmpl.subject);
    setBodyInput(tmpl.bodyText);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 rounded-xl">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Notification Center & Templates</h1>
            <p className="text-xs text-slate-500 dark:text-[#a89aa1] mt-0.5">
              Manage automated guardian alert templates, placeholders, and multi-channel delivery audit logs
            </p>
          </div>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center bg-slate-100 dark:bg-[#140D11] p-1 rounded-xl border border-transparent dark:border-[#38232c]">
          <button
            onClick={() => setActiveTab('TEMPLATES')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'TEMPLATES'
                ? 'bg-white dark:bg-[#2a1b24] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-[#a89aa1] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Message Templates
          </button>
          <button
            onClick={() => setActiveTab('LOGS')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'LOGS'
                ? 'bg-white dark:bg-[#2a1b24] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-[#a89aa1] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Delivery Logs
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

      {/* TAB 1: TEMPLATES */}
      {activeTab === 'TEMPLATES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tmpl: any) => (
            <div
              key={tmpl.id}
              className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{tmpl.name}</h3>
                  <Badge variant="primary" size="sm">
                    {tmpl.channels}
                  </Badge>
                </div>
                <div className="text-xs font-medium text-indigo-700 dark:text-[#f0abb9] bg-indigo-50/60 dark:bg-[#400010]/40 p-2 rounded-lg mb-2">
                  <span className="font-bold">Subject:</span> {tmpl.subject}
                </div>
                <p className="text-xs text-slate-600 dark:text-[#d1c3cb] line-clamp-3 bg-slate-50 dark:bg-[#140D11] p-3 rounded-xl border border-slate-100 dark:border-[#38232c]">
                  {tmpl.bodyText}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#38232c] flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Edit className="w-3.5 h-3.5 text-indigo-600 dark:text-[#f0abb9]" />}
                  onClick={() => openEditModal(tmpl)}
                >
                  Edit Template
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: DELIVERY LOGS */}
      {activeTab === 'LOGS' && (
        <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#140D11] text-slate-600 dark:text-[#c7b9c1] font-semibold border-b border-slate-200 dark:border-[#38232c]">
                <tr>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Template</th>
                  <th className="py-3 px-4">Content Preview</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Sent Time</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#38232c] text-slate-700 dark:text-[#d1c3cb]">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No dispatch logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log: any) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-[#291b24] transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{log.recipient}</td>
                      <td className="py-3 px-4">
                        <Badge variant="neutral" size="sm">
                          {log.channel}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-[#a89aa1]">
                        {log.templateCode}
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate text-slate-500 dark:text-[#a89aa1]" title={log.content}>
                        {log.content}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={log.status === 'SENT' || log.status === 'DELIVERED' ? 'success' : 'danger'} size="sm">
                          {log.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<RotateCw className="w-3.5 h-3.5 text-slate-500 dark:text-[#a89aa1]" />}
                          onClick={() => retryMutation.mutate(log.id)}
                        >
                          Retry
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Template Modal */}
      {editingTemplate && (
        <Modal
          isOpen={Boolean(editingTemplate)}
          onClose={() => setEditingTemplate(null)}
          title={`Edit Template: ${editingTemplate.name}`}
          maxWidth="lg"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Email Subject Line
              </label>
              <input
                type="text"
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mb-1">
                Message Body
              </label>
              <textarea
                rows={5}
                value={bodyInput}
                onChange={(e) => setBodyInput(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed"
              />
            </div>

            {/* Placeholder Chips */}
            <div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#a89aa1] block mb-1">
                Available Dynamic Placeholders (Click to Insert):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {placeholders.map((p) => (
                  <button
                    key={p.tag}
                    type="button"
                    onClick={() => handleInsertTag(p.tag)}
                    className="px-2 py-1 bg-indigo-50 dark:bg-[#400010] text-indigo-700 dark:text-[#f0abb9] hover:bg-indigo-100 dark:hover:bg-[#800021] dark:hover:text-white rounded-md text-[11px] font-mono transition-colors"
                  >
                    + {p.tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Preview Box */}
            <div className="p-3 bg-slate-50 dark:bg-[#140D11] border border-slate-200 dark:border-[#38232c] rounded-xl text-xs text-slate-700 dark:text-[#d1c3cb]">
              <span className="font-bold text-slate-900 dark:text-white block mb-1">Live Sample Preview:</span>
              <p className="italic text-slate-600 dark:text-[#c7b9c1]">
                {bodyInput
                  .replace(/{studentName}/g, 'Aarav Sundaram')
                  .replace(/{registerNo}/g, 'BCA-2024-A-0001')
                  .replace(/{date}/g, '2026-10-15')
                  .replace(/{hour}/g, '2')
                  .replace(/{percentage}/g, '68.5%')}
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-[#38232c]">
              <Button variant="secondary" size="sm" onClick={() => setEditingTemplate(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Save className="w-4 h-4" />}
                onClick={() =>
                  updateMutation.mutate({
                    code: editingTemplate.code,
                    subject: subjectInput,
                    bodyText: bodyInput,
                  })
                }
              >
                Save Template
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default NotificationTemplatesPage;
