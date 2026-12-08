import React from 'react';
import { SkeletonKPI, SkeletonTable, SkeletonChart } from './SkeletonLoader';

export const RouteLoader: React.FC = () => {
  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn text-left">
      {/* Header skeleton */}
      <div className="space-y-2">
        <div className="h-4 w-32 bg-slate-200/80 dark:bg-[#271a21] rounded-lg animate-pulse" />
        <div className="h-8 w-64 bg-slate-200/80 dark:bg-[#271a21] rounded-xl animate-pulse" />
        <div className="h-3 w-80 bg-slate-200/80 dark:bg-[#271a21] rounded-lg animate-pulse" />
      </div>

      {/* KPI Cards skeleton */}
      <SkeletonKPI count={4} />

      {/* Main card skeleton */}
      <SkeletonTable rows={6} cols={5} />
    </div>
  );
};

export default RouteLoader;

