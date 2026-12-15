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
            className="block text-xs font-bold text-[#100001] dark:text-[#FFF7F5]"
          >
            {label}
            {required && <span className="text-rose-500 ml-1">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            className={`w-full text-xs font-semibold rounded-xl border bg-white dark:bg-[#1D0709] text-[#100001] dark:text-[#FFF7F5] transition-[border-color,box-shadow] duration-150 shadow-xs focus:outline-none focus:ring-2 py-2.5 pl-3.5 pr-9 appearance-none cursor-pointer ${
              error
                ? 'border-[#DC2626] dark:border-[#F87171] focus:ring-red-500/20 text-red-900 dark:text-red-200'
                : 'border-[#E8DFDF] dark:border-[#3D1518] focus:border-[#DC0208] dark:focus:border-[#FFEF93] focus:ring-[#DC0208]/20 dark:focus:ring-[#FFEF93]/20'
            } ${className}`}
            {...props}
          >
            {placeholder && (
              <option value="" disabled className="bg-white dark:bg-[#1D0709] text-[#6B5557] dark:text-[#D4B4B6]">
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled} className="bg-white dark:bg-[#1D0709] text-[#100001] dark:text-[#FFF7F5]">
                {opt.label}
              </option>
            ))}
          </select>

          <ChevronDown className="w-4 h-4 text-[#6B5557] dark:text-[#D4B4B6] absolute right-3 pointer-events-none" />
        </div>

        {error ? (
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-[#6B5557] dark:text-[#D4B4B6]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

SelectField.displayName = 'SelectField';

export default SelectField;

