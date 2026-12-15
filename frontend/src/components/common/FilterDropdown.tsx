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
        className="px-3 py-2 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-xs font-bold text-[#6B5557] dark:text-[#D4B4B6] flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
      >
        <Filter className="w-3.5 h-3.5 text-[#DC0208] dark:text-[#FFEF93]" />
        <span>
          {label}:{' '}
          <strong className="text-[#100001] dark:text-white">
            {currentOption?.label || 'All'}
          </strong>
        </span>
        <ChevronDown className="w-3.5 h-3.5 ml-1" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 mt-2 w-48 bg-white dark:bg-[#1D0709] rounded-2xl shadow-xl border border-[#E8DFDF] dark:border-[#3D1518] p-1.5 z-30">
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
                      ? 'bg-[#FFF5F5] dark:bg-[#270B0E] text-[#DC0208] dark:text-[#FFEF93] font-bold'
                      : 'text-[#100001] dark:text-white hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E]'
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

