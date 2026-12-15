import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'success';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-semibold rounded-xl transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1220] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.985] active:duration-[90ms]';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-[36px]',
    md: 'text-sm px-4 py-2.5 gap-2 min-h-[44px]',
    lg: 'text-base px-6 py-3 gap-2.5 min-h-[50px]',
  }[size];

  const variantClasses = {
    primary: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm',
    secondary: 'bg-[#EFF6FF] dark:bg-[#1E2E4A] hover:bg-[#DBEAFE] dark:hover:bg-[#29384D] text-[#1D4ED8] dark:text-[#60A5FA] border border-[#BFDBFE] dark:border-[#29384D]',
    outline: 'border border-[#E2E8F0] dark:border-[#29384D] hover:border-[#2563EB] dark:hover:border-[#3B82F6] bg-white dark:bg-[#172338] hover:bg-[#F5F7FB] dark:hover:bg-[#1E2E4A] text-[#172033] dark:text-[#F8FAFC]',
    danger: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-sm',
    success: 'bg-[#059669] hover:bg-[#047857] text-white shadow-sm',
    ghost: 'text-[#64748B] dark:text-[#A7B4C8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2E4A] hover:text-[#2563EB] dark:hover:text-[#F8FAFC]',
  }[variant];

  return (
    <button
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : icon}
      {children}
    </button>
  );
};

export default Button;
