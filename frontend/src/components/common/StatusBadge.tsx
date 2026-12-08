import React from 'react';

export type StatusVariant =
  | 'PRESENT'
  | 'ABSENT'
  | 'ON_DUTY'
  | 'OD'
  | 'MEDICAL_LEAVE'
  | 'ML'
  | 'LONG_ABSENT'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'LOCKED'
  | 'UNMARKED'
  | 'SUCCESS'
  | 'FAILED'
  | 'SUSPENDED';

interface StatusBadgeProps {
  status: StatusVariant | string;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  size = 'md',
  className = '',
}) => {
  const normalized = String(status).toUpperCase();

  const config: Record<string, { bg: string; text: string; dot: string; label: string }> = {
    PRESENT: {
      bg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/40',
      text: 'text-emerald-700 dark:text-emerald-300',
      dot: 'bg-emerald-500 ring-emerald-200 dark:ring-emerald-900',
      label: 'Present',
    },
    ABSENT: {
      bg: 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/40',
      text: 'text-rose-700 dark:text-rose-300',
      dot: 'bg-rose-500 ring-rose-200 dark:ring-rose-900',
      label: 'Absent',
    },
    ON_DUTY: {
      bg: 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/40',
      text: 'text-blue-700 dark:text-blue-300',
      dot: 'bg-blue-500 ring-blue-200 dark:ring-blue-900',
      label: 'On Duty (OD)',
    },
    OD: {
      bg: 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/40',
      text: 'text-blue-700 dark:text-blue-300',
      dot: 'bg-blue-500 ring-blue-200 dark:ring-blue-900',
      label: 'OD',
    },
    MEDICAL_LEAVE: {
      bg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/40',
      text: 'text-amber-700 dark:text-amber-300',
      dot: 'bg-amber-500 ring-amber-200 dark:ring-amber-900',
      label: 'Medical Leave (ML)',
    },
    ML: {
      bg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/40',
      text: 'text-amber-700 dark:text-amber-300',
      dot: 'bg-amber-500 ring-amber-200 dark:ring-amber-900',
      label: 'ML',
    },
    LONG_ABSENT: {
      bg: 'bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-purple-800/40',
      text: 'text-purple-700 dark:text-purple-300',
      dot: 'bg-purple-500 ring-purple-200 dark:ring-purple-900',
      label: 'Long Absent',
    },
    ACTIVE: {
      bg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/40',
      text: 'text-emerald-700 dark:text-emerald-300',
      dot: 'bg-emerald-500 ring-emerald-200 dark:ring-emerald-900',
      label: 'Active',
    },
    INACTIVE: {
      bg: 'bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700',
      text: 'text-slate-600 dark:text-slate-300',
      dot: 'bg-slate-400 ring-slate-200 dark:ring-slate-700',
      label: 'Inactive',
    },
    PENDING: {
      bg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/40',
      text: 'text-amber-700 dark:text-amber-300',
      dot: 'bg-amber-500 ring-amber-200 dark:ring-amber-900',
      label: 'Pending',
    },
    APPROVED: {
      bg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/40',
      text: 'text-emerald-700 dark:text-emerald-300',
      dot: 'bg-emerald-500 ring-emerald-200 dark:ring-emerald-900',
      label: 'Approved',
    },
    REJECTED: {
      bg: 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/40',
      text: 'text-rose-700 dark:text-rose-300',
      dot: 'bg-rose-500 ring-rose-200 dark:ring-rose-900',
      label: 'Rejected',
    },
    LOCKED: {
      bg: 'bg-slate-100 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700',
      text: 'text-slate-700 dark:text-slate-200',
      dot: 'bg-slate-500 ring-slate-200 dark:ring-slate-700',
      label: 'Locked',
    },
    UNMARKED: {
      bg: 'bg-[#FFF8F6] dark:bg-[#1a1216] border-[#EADDE0] dark:border-[#38232c]',
      text: 'text-[#81747A] dark:text-[#a899a1]',
      dot: 'bg-[#81747A] ring-[#EADDE0] dark:ring-[#38232c]',
      label: 'Unmarked',
    },
    SUCCESS: {
      bg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/40',
      text: 'text-emerald-700 dark:text-emerald-300',
      dot: 'bg-emerald-500 ring-emerald-200 dark:ring-emerald-900',
      label: 'Success',
    },
    FAILED: {
      bg: 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/40',
      text: 'text-rose-700 dark:text-rose-300',
      dot: 'bg-rose-500 ring-rose-200 dark:ring-rose-900',
      label: 'Failed',
    },
  };

  const current = config[normalized] || {
    bg: 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    dot: 'bg-slate-400 ring-slate-200 dark:ring-slate-800',
    label: status,
  };

  const sizeClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-[10px] gap-1.5'
      : 'px-2.5 py-1 text-xs gap-2';

  return (
    <span
      className={`inline-flex items-center font-bold tracking-tight rounded-full border transition-all ${sizeClasses} ${current.bg} ${current.text} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ring-2 shrink-0 ${current.dot}`} />
      <span>{label || current.label}</span>
    </span>
  );
};

export default StatusBadge;

