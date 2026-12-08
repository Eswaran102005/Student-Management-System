import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Shield,
  Laptop,
  Smartphone,
  Globe,
  Clock,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import api from '../../services/api';

export const SessionManagementPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const { data: sessions = [], isLoading, refetch } = useQuery({
    queryKey: ['user-active-sessions'],
    queryFn: async () => {
      const res = await api.get('/auth/sessions');
      return res.data.data || [];
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/auth/sessions/${id}`);
    },
    onSuccess: () => {
      setSuccessMessage('Session successfully revoked');
      queryClient.invalidateQueries({ queryKey: ['user-active-sessions'] });
      setTimeout(() => setSuccessMessage(''), 3000);
    },
    onError: (err: any) => {
      setErrorMessage(err.response?.data?.message || 'Failed to revoke session');
    },
  });

  const revokeAllOtherMutation = useMutation({
    mutationFn: async () => {
      await api.delete('/auth/sessions/other');
    },
    onSuccess: () => {
      setSuccessMessage('All other active sessions have been terminated');
      queryClient.invalidateQueries({ queryKey: ['user-active-sessions'] });
      setTimeout(() => setSuccessMessage(''), 3000);
    },
    onError: (err: any) => {
      setErrorMessage(err.response?.data?.message || 'Failed to terminate other sessions');
    },
  });

  return (
    <div className="space-y-6 text-left">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EADDE0] dark:border-[#38232c]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#292126] dark:text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-[#800021] dark:text-[#f0abb9]" /> Active Devices & Sessions
          </h1>
          <p className="text-xs text-[#81747A] dark:text-[#a89aa1] mt-1">
            Manage your authenticated logins, active browsers, and revoke suspicious devices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2 border border-[#EADDE0] dark:border-[#38232c] rounded-xl hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] text-[#81747A] cursor-pointer"
            title="Refresh sessions"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => revokeAllOtherMutation.mutate()}
            disabled={revokeAllOtherMutation.isPending || sessions.length <= 1}
            className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold text-xs rounded-xl hover:bg-rose-100 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" /> Revoke All Other Sessions
          </button>
        </div>
      </div>

      {successMessage && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-800 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Sessions Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-[#81747A]">Loading active device sessions...</div>
      ) : sessions.length === 0 ? (
        <div className="p-12 text-center text-xs text-[#81747A] bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c]">
          No active sessions detected.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sessions.map((s: any) => (
            <div
              key={s.id}
              className={`p-4 rounded-2xl border transition-all ${
                s.isCurrent
                  ? 'bg-[#FFF8F6] dark:bg-[#20141b] border-[#800021] dark:border-[#800021]/60 shadow-sm'
                  : 'bg-white dark:bg-[#1e151b] border-[#EADDE0] dark:border-[#38232c]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] flex items-center justify-center text-[#800021] dark:text-[#f0abb9] shrink-0">
                    {s.device === 'Mobile' ? <Smartphone className="w-5 h-5" /> : <Laptop className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[#292126] dark:text-white">
                        {s.browser} on {s.os}
                      </span>
                      {s.isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#800021] text-white">
                          Current Device
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#81747A] dark:text-[#a89aa1] flex items-center gap-1.5 mt-1">
                      <Globe className="w-3 h-3" />
                      <span>{s.ipAddress} &bull; {s.location}</span>
                    </div>
                    <div className="text-[11px] text-[#81747A] dark:text-[#a89aa1] flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>Last active: {new Date(s.lastActiveAt).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {!s.isCurrent && (
                  <button
                    onClick={() => revokeMutation.mutate(s.id)}
                    disabled={revokeMutation.isPending}
                    className="p-2 text-[#81747A] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
                    title="Terminate this session"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SessionManagementPage;

