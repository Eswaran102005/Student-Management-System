import React from 'react';
import { Sparkles, FolderOpen, AlertCircle, RefreshCw } from 'lucide-react';

export interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'No records found',
  description = 'There are no items matching your criteria at this moment.',
  icon: Icon = FolderOpen,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl sm:rounded-3xl border border-dashed border-[#E2E8F0] dark:border-[#29384D] bg-white/50 dark:bg-[#172338]/40 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-[#F5F7FB] dark:bg-[#111C2E] border border-[#E2E8F0] dark:border-[#29384D] flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] mb-4 shadow-xs">
        <Icon className="w-7 h-7" />
      </div>

      <h3 className="text-sm sm:text-base font-bold text-[#172033] dark:text-[#F8FAFC]">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A7B4C8] mt-1.5 max-w-sm leading-relaxed">
        {description}
      </p>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-md transition-all cursor-pointer flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#DBEAFE]" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
};

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Failed to load content',
  message = 'An unexpected error occurred while communicating with the server.',
  onRetry,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl sm:rounded-3xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4 shadow-xs">
        <AlertCircle className="w-7 h-7" />
      </div>

      <h3 className="text-sm sm:text-base font-bold text-rose-900 dark:text-rose-200">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-rose-700 dark:text-rose-300 mt-1.5 max-w-sm leading-relaxed">
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer flex items-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Operation</span>
        </button>
      )}
    </div>
  );
};

export default { EmptyState, ErrorState };

