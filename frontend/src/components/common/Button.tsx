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
    'inline-flex items-center justify-center font-semibold rounded-xl transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#100001] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.985] active:duration-[90ms]';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-[36px]',
    md: 'text-sm px-4 py-2.5 gap-2 min-h-[44px]',
    lg: 'text-base px-6 py-3 gap-2.5 min-h-[50px]',
  }[size];

  const variantClasses = {
    primary: 'bg-[#DC0208] hover:bg-[#B80207] text-white shadow-sm',
    secondary: 'bg-[#FFF5F5] dark:bg-[#270B0E] hover:bg-[#FFE3E3] dark:hover:bg-[#3D1518] text-[#B80207] dark:text-[#FFEF93] border border-[#FFB8BA] dark:border-[#3D1518]',
    outline: 'border border-[#E8DFDF] dark:border-[#3D1518] hover:border-[#DC0208] dark:hover:border-[#DC0208] bg-white dark:bg-[#1D0709] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-[#100001] dark:text-[#FFF7F5]',
    danger: 'bg-[#7F1D1D] hover:bg-[#631515] text-white border border-[#FF6B6B]/30 shadow-sm',
    success: 'bg-[#059669] hover:bg-[#047857] text-white shadow-sm',
    ghost: 'text-[#6B5557] dark:text-[#D4B4B6] hover:bg-[#F5ECEA] dark:hover:bg-[#270B0E] hover:text-[#DC0208] dark:hover:text-[#FFF7F5]',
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
