import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Sliders,
  Bell,
  Clock,
  Sparkles,
  Database,
  Lock,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';

export const FeatureSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Fetch Settings
  const { data: settings = [], isLoading } = useQuery({
    queryKey: ['feature-settings'],
    queryFn: async () => {
      const res = await api.get('/settings/features');
      return res.data.data;
    },
  });

  // Toggle Mutation
  const toggleMutation = useMutation({
    mutationFn: async ({ key, isEnabled }: { key: string; isEnabled: boolean }) => {
      const res = await api.put(`/settings/features/${key}`, { isEnabled });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['feature-settings'] });
      setFeedback({ type: 'success', message: data.message || 'Setting updated successfully' });
      setTimeout(() => setFeedback(null), 3000);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update feature setting',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  const getFeatureIcon = (key: string) => {
    switch (key) {
      case 'SMART_ANALYTICS':
        return <Sparkles className="w-5 h-5 text-indigo-600" />;
      case 'AT_RISK_WARNING':
        return <AlertCircle className="w-5 h-5 text-amber-600" />;
      case 'PARENT_NOTIFICATIONS':
        return <Bell className="w-5 h-5 text-sky-600" />;
      case 'EDIT_LOCK_WORKFLOW':
        return <Lock className="w-5 h-5 text-rose-600" />;
      case 'OFFLINE_PWA':
        return <Database className="w-5 h-5 text-emerald-600" />;
      default:
        return <Sliders className="w-5 h-5 text-slate-600" />;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Institutional Feature Settings</h1>
            <p className="text-xs text-[#53434B] dark:text-[#d1c3cb] mt-0.5">
              Configure and toggle modular micro-features, thresholds, and administrative automation workflows
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="primary" size="md">
            Admin Controlled
          </Badge>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 border shadow-sm transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800'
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

      {/* Feature Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {settings.map((feature: any) => {
          let config: any = null;
          if (feature.configJson) {
            try {
              config = JSON.parse(feature.configJson);
            } catch {
              config = { raw: feature.configJson };
            }
          }

          return (
            <div
              key={feature.key}
              className={`p-5 rounded-xl border transition-all ${
                feature.isEnabled
                  ? 'bg-white dark:bg-[#1e151b] border-[#EADDE0] dark:border-[#38232c] shadow-sm hover:border-indigo-300 dark:hover:border-indigo-700'
                  : 'bg-[#FFF8F6] dark:bg-[#140D11] border-[#EADDE0] dark:border-[#38232c] opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-slate-100 dark:bg-[#2d1e26] rounded-lg shrink-0">
                    {getFeatureIcon(feature.key)}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{feature.name}</h3>
                    <p className="text-xs text-[#53434B] dark:text-[#d1c3cb] mt-1 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>

                {/* Toggle Button */}
                <button
                  type="button"
                  onClick={() =>
                    toggleMutation.mutate({
                      key: feature.key,
                      isEnabled: !feature.isEnabled,
                    })
                  }
                  className={`p-1 rounded-full transition-colors shrink-0 focus:outline-none ${
                    feature.isEnabled ? 'text-indigo-600 dark:text-indigo-400 hover:text-indigo-700' : 'text-slate-400 hover:text-slate-500'
                  }`}
                  title={feature.isEnabled ? 'Click to disable' : 'Click to enable'}
                >
                  {feature.isEnabled ? (
                    <ToggleRight className="w-8 h-8 fill-indigo-600 dark:fill-indigo-500" />
                  ) : (
                    <ToggleLeft className="w-8 h-8 fill-slate-300 dark:fill-slate-700" />
                  )}
                </button>
              </div>

              {/* Config Badges / Parameters if any */}
              {config && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#38232c] flex flex-wrap gap-2 text-[11px] text-[#53434B] dark:text-[#d1c3cb]">
                  {config.threshold && (
                    <span className="bg-slate-100 dark:bg-[#2d1e26] text-[#292126] dark:text-[#fcf6f8] px-2 py-0.5 rounded-md font-medium">
                      Threshold: <b>{config.threshold}%</b>
                    </span>
                  )}
                  {config.lockWindowHours && (
                    <span className="bg-slate-100 dark:bg-[#2d1e26] text-[#292126] dark:text-[#fcf6f8] px-2 py-0.5 rounded-md font-medium">
                      Lock Window: <b>{config.lockWindowHours} Hours</b>
                    </span>
                  )}
                  {config.consecutiveDays && (
                    <span className="bg-slate-100 dark:bg-[#2d1e26] text-[#292126] dark:text-[#fcf6f8] px-2 py-0.5 rounded-md font-medium">
                      Consecutive Days: <b>{config.consecutiveDays} Days</b>
                    </span>
                  )}
                  {config.dropRatePercent && (
                    <span className="bg-slate-100 dark:bg-[#2d1e26] text-[#292126] dark:text-[#fcf6f8] px-2 py-0.5 rounded-md font-medium">
                      Drop Rate Alert: <b>{config.dropRatePercent}%</b>
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default FeatureSettingsPage;
