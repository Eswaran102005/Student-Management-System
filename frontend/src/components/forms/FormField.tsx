import React from 'react';

export interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  required?: boolean;
}

export const FormField = React.forwardRef<HTMLInputElement, FormFieldProps>(
  ({ label, error, helperText, icon, rightElement, required, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? `field-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    return (
      <div className="w-full text-left space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-bold text-[#172033] dark:text-[#F8FAFC]"
          >
            {label}
            {required && <span className="text-rose-500 ml-1">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          {icon && (
            <div className="absolute left-3 text-[#64748B] dark:text-[#A7B4C8] pointer-events-none flex items-center justify-center">
              {icon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            className={`w-full text-xs font-semibold rounded-xl border bg-white dark:bg-[#172338] text-[#172033] dark:text-[#F8FAFC] placeholder-[#64748B] dark:placeholder-[#A7B4C8] transition-colors duration-150 shadow-xs focus-visible:outline-none focus-visible:ring-2 py-2.5 ${
              icon ? 'pl-9' : 'pl-3.5'
            } ${rightElement ? 'pr-10' : 'pr-3.5'} ${
              error
                ? 'border-[#DC2626] dark:border-[#F87171] focus-visible:ring-red-500/30 text-red-900 dark:text-red-200'
                : 'border-[#E2E8F0] dark:border-[#29384D] focus-visible:border-[#2563EB] dark:focus-visible:border-[#3B82F6] focus-visible:ring-[#2563EB]/25'
            } ${className}`}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-3 flex items-center">
              {rightElement}
            </div>
          )}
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

FormField.displayName = 'FormField';

export default FormField;
