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
        <label className="block text-xs font-bold text-[#292126] dark:text-[#fcf6f8]">
          {label}
        </label>
      )}

      <div className="flex items-center gap-2">
        <div className="relative flex items-center flex-1">
          <CalendarIcon className="w-4 h-4 text-[#800021] dark:text-[#f0abb9] absolute left-3 pointer-events-none" />
          <input
            type="date"
            value={value}
            min={min}
            max={max}
            onChange={(e) => onChange(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-xs font-semibold text-[#292126] dark:text-[#fcf6f8] focus:outline-none focus:ring-2 focus:ring-[#800021]/15 transition-all shadow-xs"
          />
        </div>

        <button
          type="button"
          onClick={handleSetToday}
          className={`px-2.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
            value === todayStr
              ? 'bg-[#800021] text-white border-[#800021]'
              : 'border-[#EADDE0] dark:border-[#38232c] text-[#53434B] dark:text-[#d1c3cb] hover:text-[#800021] dark:hover:text-[#f0abb9] bg-white dark:bg-[#1e151b]'
          }`}
        >
          Today
        </button>

        <button
          type="button"
          onClick={handleSetYesterday}
          className="hidden sm:inline-flex px-2.5 py-2 text-xs font-bold rounded-xl border border-[#EADDE0] dark:border-[#38232c] text-[#53434B] dark:text-[#d1c3cb] hover:text-[#800021] dark:hover:text-[#f0abb9] bg-white dark:bg-[#1e151b] transition-colors cursor-pointer"
        >
          Yesterday
        </button>
      </div>
    </div>
  );
};

export default DatePicker;

