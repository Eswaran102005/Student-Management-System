import React from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';

export interface DatePickerProps {
  value: string;
  onChange: (dateStr: string) => void;
  label?: string;
  className?: string;
  min?: string;
  max?: string;
}

function formatLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  label,
  className = '',
  min,
  max,
}) => {
  const todayStr = formatLocalYmd(new Date());

  const handleSetToday = () => {
    onChange(todayStr);
  };

  const handleSetYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    onChange(formatLocalYmd(d));
  };

  return (
    <div className={`space-y-1.5 text-left ${className}`}>
      {label && (
        <label className="block text-xs font-bold text-[#172033] dark:text-[#F8FAFC]">
          {label}
        </label>
      )}

      <div className="flex items-center gap-2">
        <div className="relative flex items-center flex-1">
          <CalendarIcon className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] absolute left-3 pointer-events-none" />
          <input
            type="date"
            value={value}
            min={min}
            max={max}
            onChange={(e) => onChange(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#29384D] bg-white dark:bg-[#172338] text-xs font-semibold text-[#172033] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-xs"
          />
        </div>

        <button
          type="button"
          onClick={handleSetToday}
          className={`px-2.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
            value === todayStr
              ? 'bg-[#2563EB] text-white border-[#2563EB]'
              : 'border-[#E2E8F0] dark:border-[#29384D] text-[#64748B] dark:text-[#A7B4C8] hover:text-[#2563EB] dark:hover:text-[#60A5FA] bg-white dark:bg-[#172338]'
          }`}
        >
          Today
        </button>

        <button
          type="button"
          onClick={handleSetYesterday}
          className="hidden sm:inline-flex px-2.5 py-2 text-xs font-bold rounded-xl border border-[#E2E8F0] dark:border-[#29384D] text-[#64748B] dark:text-[#A7B4C8] hover:text-[#2563EB] dark:hover:text-[#60A5FA] bg-white dark:bg-[#172338] transition-colors cursor-pointer"
        >
          Yesterday
        </button>
      </div>
    </div>
  );
};

export default DatePicker;

