import React from 'react';

export const SkeletonBox: React.FC<{ className?: string; style?: React.CSSProperties }> = ({
  className = '',
  style,
}) => (
  <div
    style={style}
    className={`animate-pulse bg-slate-200/80 dark:bg-[#271a21] rounded-xl ${className}`}
  />
);

export const SkeletonKPI: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] space-y-3"
        >
          <div className="flex items-center justify-between">
            <SkeletonBox className="h-3 w-24" />
            <SkeletonBox className="h-10 w-10 rounded-xl" />
          </div>
          <SkeletonBox className="h-8 w-20" />
          <div className="pt-2 border-t border-[#f4eaec] dark:border-[#2d1e26] flex items-center justify-between">
            <SkeletonBox className="h-3 w-32" />
            <SkeletonBox className="h-4 w-12 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
};

export const SkeletonHourCards: React.FC<{ count?: number }> = ({ count = 8 }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-3.5 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] space-y-2.5 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <SkeletonBox className="h-3 w-10" />
            <SkeletonBox className="h-2 w-6" />
          </div>
          <SkeletonBox className="h-4 w-16" />
          <SkeletonBox className="h-2.5 w-full" />
          <SkeletonBox className="h-7 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
};

export const SkeletonChart: React.FC<{ height?: string }> = ({ height = 'h-64' }) => {
  return (
    <div
      className={`w-full ${height} rounded-2xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] p-5 flex flex-col justify-between animate-pulse`}
    >
      <div className="flex items-center justify-between">
        <SkeletonBox className="h-4 w-36" />
        <SkeletonBox className="h-6 w-24 rounded-lg" />
      </div>
      <div className="flex items-end gap-3 h-40 pt-4">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className="flex-1 bg-slate-200 dark:bg-[#271a21] rounded-t-lg"
            style={{ height: `${30 + ((i * 23) % 65)}%` }}
          />
        ))}
      </div>
    </div>
  );
};

export const SkeletonTable: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 5,
}) => {
  return (
    <div className="w-full rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] p-4 space-y-4">
      <div className="flex items-center justify-between">
        <SkeletonBox className="h-8 w-48 rounded-xl" />
        <SkeletonBox className="h-8 w-24 rounded-xl" />
      </div>
      <div className="space-y-3 pt-2">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4">
            {Array.from({ length: cols }).map((_, c) => (
              <SkeletonBox
                key={c}
                className="h-4 flex-1"
                style={{ opacity: 1 - r * 0.12 }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export default {
  Box: SkeletonBox,
  KPI: SkeletonKPI,
  HourCards: SkeletonHourCards,
  Chart: SkeletonChart,
  Table: SkeletonTable,
};
