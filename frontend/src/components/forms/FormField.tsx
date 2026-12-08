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
            className="block text-xs font-bold text-[#292126] dark:text-[#fcf6f8]"
          >
            {label}
            {required && <span className="text-rose-500 ml-1">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          {icon && (
            <div className="absolute left-3 text-[#53434B] dark:text-[#d1c3cb] pointer-events-none flex items-center justify-center">
              {icon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            className={`w-full text-xs font-semibold rounded-xl border bg-white dark:bg-[#1e151b] text-[#292126] dark:text-[#fcf6f8] placeholder-[#81747A] dark:placeholder-[#a89aa1] transition-all shadow-xs focus:outline-none focus:ring-2 py-2.5 ${
              icon ? 'pl-9' : 'pl-3.5'
            } ${rightElement ? 'pr-10' : 'pr-3.5'} ${
              error
                ? 'border-rose-400 focus:ring-rose-500/20 text-rose-900 dark:text-rose-200'
                : 'border-[#EADDE0] dark:border-[#38232c] focus:border-[#800021] focus:ring-[#800021]/15'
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
          <p className="text-[11px] text-[#53434B] dark:text-[#d1c3cb]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

FormField.displayName = 'FormField';

export default FormField;
