import React from 'react';
import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

export interface LoadingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'success';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const LoadingButton: React.FC<LoadingButtonProps> = ({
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
    'inline-flex items-center justify-center font-bold rounded-xl transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-[34px]',
    md: 'text-xs sm:text-sm px-4 py-2.5 gap-2 min-h-[40px]',
    lg: 'text-sm sm:text-base px-6 py-3 gap-2.5 min-h-[46px]',
  }[size];

  const variantClasses = {
    primary:
      'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-md hover:shadow-lg shadow-[#2563EB]/20',
    secondary:
      'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] dark:bg-[#1E2E4A] dark:hover:bg-[#1D4ED8] dark:text-[#60A5FA]',
    outline:
      'border border-[#E2E8F0] dark:border-[#29384D] hover:border-[#2563EB] bg-white dark:bg-[#172338] hover:bg-[#F5F7FB] dark:hover:bg-[#1D2D43] text-[#172033] dark:text-white',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20',
    success:
      'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20',
    ghost:
      'text-[#64748B] hover:text-[#172033] hover:bg-[#F5F7FB] dark:hover:bg-[#1D2D43] dark:hover:text-white',
  }[variant];

  return (
    <button
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : icon}
      <span>{children}</span>
    </button>
  );
};

export default LoadingButton;

