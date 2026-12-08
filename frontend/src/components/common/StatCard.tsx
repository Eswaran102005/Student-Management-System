import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cardHoverVariants } from '../../design-system/animations';

export type StatTone = 'burgundy' | 'wine' | 'emerald' | 'amber' | 'blue' | 'slate' | 'rose' | 'default';

export interface StatTrend {
  value?: number;
  isPositive?: boolean;
  label?: string;
  direction?: 'up' | 'down' | 'neutral';
}

export interface StatCardProps {
  title?: string;
  label?: string;
  value: number | string;
  subtitle?: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: StatTrend;
  accentColor?: StatTone;
  tone?: StatTone | string;
  suffix?: string;
  prefix?: string;
  onClick?: () => void;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  label,
  value,
  subtitle,
  description,
  icon: Icon,
  trend,
  accentColor,
  tone,
  suffix = '',
  prefix = '',
  onClick,
  className = '',
}) => {
  const resolvedTitle = title || label || '';
  const resolvedSubtitle = subtitle || description || '';
  const resolvedTone = (accentColor || tone || 'burgundy') as StatTone;

  // Animated Count-Up for Numeric Values
  const [displayValue, setDisplayValue] = useState<number | string>(() =>
    typeof value === 'number' ? 0 : value
  );

  useEffect(() => {
    if (typeof value !== 'number') {
      setDisplayValue(value);
      return;
    }

    let start = 0;
    const duration = 600; // ms
    const startTime = performance.now();

    const animateCount = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (value - start) * eased);
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(animateCount);
      } else {
        setDisplayValue(value);
      }
    };

    requestAnimationFrame(animateCount);
  }, [value]);

  const colorConfig: Record<string, { border: string; iconBg: string; glow: string }> = {
    burgundy: {
      border: 'border-[#EADDE0] dark:border-[#38232c] hover:border-[#f0abb9] dark:hover:border-[#800021]',
      iconBg: 'bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9]',
      glow: 'group-hover:shadow-[0_8px_30px_rgb(128,0,33,0.08)]',
    },
    wine: {
      border: 'border-[#EADDE0] dark:border-[#38232c] hover:border-[#f6a9c4] dark:hover:border-[#881144]',
      iconBg: 'bg-[#fce7ee] dark:bg-[#46071f] text-[#881144] dark:text-[#f6a9c4]',
      glow: 'group-hover:shadow-[0_8px_30px_rgb(136,17,68,0.08)]',
    },
    emerald: {
      border: 'border-emerald-100 dark:border-emerald-950/80 hover:border-emerald-300 dark:hover:border-emerald-800',
      iconBg: 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400',
      glow: 'group-hover:shadow-[0_8px_30px_rgb(16,185,129,0.08)]',
    },
    amber: {
      border: 'border-amber-100 dark:border-amber-950/80 hover:border-amber-300 dark:hover:border-amber-800',
      iconBg: 'bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400',
      glow: 'group-hover:shadow-[0_8px_30px_rgb(245,158,11,0.08)]',
    },
    blue: {
      border: 'border-blue-100 dark:border-blue-950/80 hover:border-blue-300 dark:hover:border-blue-800',
      iconBg: 'bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400',
      glow: 'group-hover:shadow-[0_8px_30px_rgb(59,130,246,0.08)]',
    },
    rose: {
      border: 'border-rose-100 dark:border-rose-950/80 hover:border-rose-300 dark:hover:border-rose-800',
      iconBg: 'bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400',
      glow: 'group-hover:shadow-[0_8px_30px_rgb(225,29,72,0.08)]',
    },
    slate: {
      border: 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
      iconBg: 'bg-[#e8edf4] dark:bg-[#151f33] text-[#243A66] dark:text-[#9fb4d4]',
      glow: 'group-hover:shadow-[0_8px_30px_rgb(36,58,102,0.08)]',
    },
  };

  const scheme = colorConfig[resolvedTone] || colorConfig.burgundy;

  const isTrendPositive = trend?.isPositive !== undefined
    ? trend.isPositive
    : trend?.direction === 'up';

  const isTrendNeutral = trend?.direction === 'neutral' || (trend?.value === 0 && !trend?.direction);

  return (
    <motion.div
      variants={cardHoverVariants}
      initial="rest"
      whileHover="hover"
      onClick={onClick}
      className={`group bg-white dark:bg-[#1e151b] p-5 sm:p-6 rounded-2xl sm:rounded-3xl border transition-all duration-200 text-left relative overflow-hidden ${
        scheme.border
      } ${scheme.glow} ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#53434B] dark:text-[#d1c3cb] truncate">
          {resolvedTitle}
        </span>
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${scheme.iconBg}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="flex items-baseline gap-1 mt-1">
        {prefix && <span className="text-lg font-bold text-[#53434B] dark:text-[#d1c3cb]">{prefix}</span>}
        <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#292126] dark:text-[#fcf6f8] tnum">
          {displayValue}
        </span>
        {suffix && (
          <span className="text-sm font-bold text-[#53434B] dark:text-[#d1c3cb] ml-0.5">
            {suffix}
          </span>
        )}
      </div>

      {(resolvedSubtitle || trend) && (
        <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-[#f4eaec] dark:border-[#2d1e26] text-xs">
          {resolvedSubtitle && (
            <span className="text-[11px] text-[#53434B] dark:text-[#c7b9c1] truncate">
              {resolvedSubtitle}
            </span>
          )}
          {trend && (
            <span
              className={`inline-flex items-center gap-1 font-bold text-[11px] px-1.5 py-0.5 rounded-md shrink-0 ${
                isTrendNeutral
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  : isTrendPositive
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400'
                  : 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-400'
              }`}
            >
              {isTrendNeutral ? (
                <Minus className="w-3 h-3" />
              ) : isTrendPositive ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {trend.value !== undefined && (
                <span>
                  {trend.value > 0 && isTrendPositive ? `+${trend.value}%` : `${trend.value}%`}
                </span>
              )}
              {trend.label && !trend.value && (
                <span>{trend.label}</span>
              )}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default StatCard;
