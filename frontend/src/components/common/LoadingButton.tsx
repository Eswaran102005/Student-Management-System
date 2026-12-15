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
      'bg-[#DC0208] hover:bg-[#B80207] text-white shadow-md hover:shadow-lg shadow-[#DC0208]/20',
    secondary:
      'bg-[#FFF5F5] hover:bg-[#FFE3E3] text-[#DC0208] dark:bg-[#270B0E] dark:hover:bg-[#B80207] dark:text-[#FFEF93]',
    outline:
      'border border-[#E8DFDF] dark:border-[#3D1518] hover:border-[#DC0208] bg-white dark:bg-[#1D0709] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-[#100001] dark:text-white',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20',
    success:
      'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20',
    ghost:
      'text-[#6B5557] hover:text-[#100001] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] dark:hover:text-white',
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

