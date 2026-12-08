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
            className="block text-xs font-bold text-[#292126] dark:text-[#fcf6f8]"
          >
            {label}
            {required && <span className="text-rose-500 ml-1">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            className={`w-full text-xs font-semibold rounded-xl border bg-white dark:bg-[#1e151b] text-[#292126] dark:text-[#fcf6f8] transition-all shadow-xs focus:outline-none focus:ring-2 py-2.5 pl-3.5 pr-9 appearance-none cursor-pointer ${
              error
                ? 'border-rose-400 dark:border-rose-500 focus:ring-rose-500/20 text-rose-900 dark:text-rose-200'
                : 'border-[#EADDE0] dark:border-[#38232c] focus:border-[#800021] dark:focus:border-[#f0abb9] focus:ring-[#800021]/15'
            } ${className}`}
            {...props}
          >
            {placeholder && (
              <option value="" disabled className="bg-white dark:bg-[#1e151b] text-[#53434B] dark:text-[#a89aa1]">
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled} className="bg-white dark:bg-[#1e151b] text-[#292126] dark:text-[#fcf6f8]">
                {opt.label}
              </option>
            ))}
          </select>

          <ChevronDown className="w-4 h-4 text-[#53434B] dark:text-[#d1c3cb] absolute right-3 pointer-events-none" />
        </div>

        {error ? (
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-[#53434B] dark:text-[#c7b9c1]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

SelectField.displayName = 'SelectField';

export default SelectField;

