import React from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
  required?: boolean;
  placeholder?: string;
}

export const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ label, options, error, helperText, required, placeholder, className = '', id, ...props }, ref) => {
    const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    return (
      <div className="w-full text-left space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-bold text-[#172033] dark:text-[#F8FAFC]"
          >
            {label}
            {required && <span className="text-rose-500 ml-1">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            className={`w-full text-xs font-semibold rounded-xl border bg-white dark:bg-[#172338] text-[#172033] dark:text-[#F8FAFC] transition-[border-color,box-shadow] duration-150 shadow-xs focus:outline-none focus:ring-2 py-2.5 pl-3.5 pr-9 appearance-none cursor-pointer ${
              error
                ? 'border-[#DC2626] dark:border-[#F87171] focus:ring-red-500/20 text-red-900 dark:text-red-200'
                : 'border-[#E2E8F0] dark:border-[#29384D] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-[#2563EB]/20 dark:focus:ring-[#60A5FA]/20'
            } ${className}`}
            {...props}
          >
            {placeholder && (
              <option value="" disabled className="bg-white dark:bg-[#172338] text-[#64748B] dark:text-[#A7B4C8]">
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled} className="bg-white dark:bg-[#172338] text-[#172033] dark:text-[#F8FAFC]">
                {opt.label}
              </option>
            ))}
          </select>

          <ChevronDown className="w-4 h-4 text-[#64748B] dark:text-[#A7B4C8] absolute right-3 pointer-events-none" />
        </div>

        {error ? (
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-[#64748B] dark:text-[#A7B4C8]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

SelectField.displayName = 'SelectField';

export default SelectField;

