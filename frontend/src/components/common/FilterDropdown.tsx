import React, { useState } from 'react';
import { Filter, ChevronDown, Check } from 'lucide-react';

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterDropdownProps {
  label: string;
  options: FilterOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  className?: string;
}

export const FilterDropdown: React.FC<FilterDropdownProps> = ({
  label,
  options,
  selectedValue,
  onSelect,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const currentOption = options.find((o) => o.value === selectedValue);

  return (
    <div className={`relative inline-block text-left ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-white dark:bg-[#172338] hover:bg-[#F5F7FB] dark:hover:bg-[#1D2D43] text-xs font-bold text-[#64748B] dark:text-[#A7B4C8] flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
      >
        <Filter className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
        <span>
          {label}:{' '}
          <strong className="text-[#172033] dark:text-white">
            {currentOption?.label || 'All'}
          </strong>
        </span>
        <ChevronDown className="w-3.5 h-3.5 ml-1" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 mt-2 w-48 bg-white dark:bg-[#172338] rounded-2xl shadow-xl border border-[#E2E8F0] dark:border-[#29384D] p-1.5 z-30">
            {options.map((opt) => {
              const isSelected = opt.value === selectedValue;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onSelect(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#EFF6FF] dark:bg-[#1E2E4A] text-[#2563EB] dark:text-[#60A5FA] font-bold'
                      : 'text-[#172033] dark:text-white hover:bg-[#F5F7FB] dark:hover:bg-[#1D2D43]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default FilterDropdown;

