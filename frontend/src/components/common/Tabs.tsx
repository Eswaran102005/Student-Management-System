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
      className={`flex items-center gap-1.5 p-1 rounded-2xl bg-[#F5F7FB] dark:bg-[#111C2E] border border-[#E2E8F0] dark:border-[#29384D] overflow-x-auto custom-scrollbar ${className}`}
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
            className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
              isActive
                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-[#64748B] dark:text-[#A7B4C8] hover:text-[#172033] dark:hover:text-[#F8FAFC]'
            }`}
          >
            {isActive && (
              <motion.div
                layoutId={`tab-active-indicator-${tabs[0]?.id}`}
                className="absolute inset-0 bg-white dark:bg-[#172338] rounded-xl shadow-xs border border-[#BFDBFE] dark:border-[#29384D] -z-10"
                transition={{ duration: 0.24, ease: [0.65, 0, 0.35, 1] }}
              />
            )}

            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{tab.label}</span>

            {tab.count !== undefined && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold tnum ${
                  isActive
                    ? 'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#1E2E4A] dark:text-[#60A5FA]'
                    : 'bg-[#E2E8F0] text-[#64748B] dark:bg-[#29384D] dark:text-[#A7B4C8]'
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

