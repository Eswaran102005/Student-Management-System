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
    'inline-flex items-center justify-center font-bold rounded-xl transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-[36px]',
    md: 'text-sm px-4 py-2.5 gap-2 min-h-[44px]',
    lg: 'text-base px-6 py-3 gap-2.5 min-h-[50px]',
  }[size];

  const variantClasses = {
    primary: 'bg-gradient-to-r from-[#0891B2] to-[#0D9488] dark:from-[#22B8E6] dark:to-[#2DD4BF] hover:opacity-95 text-white dark:text-[#080F1D] shadow-md shadow-[#0891B2]/20 dark:shadow-[#22B8E6]/20',
    secondary: 'bg-[#0891B2]/10 dark:bg-[#22B8E6]/15 hover:bg-[#0891B2]/20 dark:hover:bg-[#22B8E6]/25 text-[#0891B2] dark:text-[#22B8E6]',
    outline: 'border border-[#E2E8F0] dark:border-[#304158] hover:border-[#0891B2] dark:hover:border-[#22B8E6] bg-white dark:bg-[#172438] hover:bg-[#F4F7FB] dark:hover:bg-[#1D2D43] text-[#172033] dark:text-[#F8FAFC]',
    danger: 'bg-[#DC2626] hover:bg-red-700 text-white shadow-md shadow-red-600/20',
    success: 'bg-[#059669] hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20',
    ghost: 'text-[#64748B] dark:text-[#A7B4C5] hover:bg-[#F1F5F9] dark:hover:bg-[#1D2D43] hover:text-[#0891B2] dark:hover:text-[#F8FAFC]',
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
