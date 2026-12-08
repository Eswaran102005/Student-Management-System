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
      className={`flex items-center gap-1.5 p-1 rounded-2xl bg-[#f4eaec]/70 dark:bg-[#140D11]/70 border border-[#EADDE0] dark:border-[#38232c] overflow-x-auto custom-scrollbar ${className}`}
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
            className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer z-10 ${
              isActive
                ? 'text-[#800021] dark:text-[#f0abb9]'
                : 'text-[#53434B] dark:text-[#d1c3cb] hover:text-[#292126] dark:hover:text-white'
            }`}
          >
            {isActive && (
              <motion.div
                layoutId={`tab-active-indicator-${tabs[0]?.id}`}
                className="absolute inset-0 bg-white dark:bg-[#1e151b] rounded-xl shadow-xs border border-[#EADDE0]/60 dark:border-[#38232c] -z-10"
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              />
            )}

            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{tab.label}</span>

            {tab.count !== undefined && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  isActive
                    ? 'bg-[#fbe6e9] text-[#800021] dark:bg-[#400010] dark:text-[#f0abb9]'
                    : 'bg-[#EADDE0]/80 text-[#53434B] dark:bg-[#38232c] dark:text-[#d1c3cb]'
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

