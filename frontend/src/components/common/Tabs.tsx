import React from 'react';
import { motion } from 'framer-motion';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
  variant?: 'pill' | 'underline';
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className = '',
  variant = 'pill',
}) => {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-1.5 p-1 rounded-2xl bg-[#FAF7F5] dark:bg-[#160405] border border-[#E8DFDF] dark:border-[#3D1518] overflow-x-auto custom-scrollbar ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208] ${
              isActive
                ? 'text-[#DC0208] dark:text-[#FFEF93]'
                : 'text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#100001] dark:hover:text-[#FFF7F5]'
            }`}
          >
            {isActive && (
              <motion.div
                layoutId={`tab-active-indicator-${tabs[0]?.id}`}
                className="absolute inset-0 bg-white dark:bg-[#1D0709] rounded-xl shadow-xs border border-[#FFB8BA] dark:border-[#3D1518] -z-10"
                transition={{ duration: 0.24, ease: [0.65, 0, 0.35, 1] }}
              />
            )}

            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{tab.label}</span>

            {tab.count !== undefined && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold tnum ${
                  isActive
                    ? 'bg-[#FFF5F5] text-[#DC0208] dark:bg-[#270B0E] dark:text-[#FFEF93]'
                    : 'bg-[#E8DFDF] text-[#6B5557] dark:bg-[#3D1518] dark:text-[#D4B4B6]'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;

