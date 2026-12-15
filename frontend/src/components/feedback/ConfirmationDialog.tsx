import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, AlertCircle, Info, Check, X, RefreshCw } from 'lucide-react';
import { modalVariants, backdropVariants } from '../../design-system/animations';

export interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info' | 'success';
  isLoading?: boolean;
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'warning',
  isLoading = false,
}) => {
  if (!isOpen) return null;

  const variantConfig = {
    danger: {
      icon: <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400" />,
      iconBg: 'bg-rose-100 dark:bg-rose-950/60',
      buttonBg: 'bg-rose-600 hover:bg-rose-700 text-white',
    },
    warning: {
      icon: <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400" />,
      iconBg: 'bg-amber-100 dark:bg-amber-950/60',
      buttonBg: 'bg-amber-600 hover:bg-amber-700 text-white',
    },
    info: {
      icon: <Info className="w-6 h-6 text-[#2563EB] dark:text-[#60A5FA]" />,
      iconBg: 'bg-[#EFF6FF] dark:bg-[#1E2E4A]',
      buttonBg: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white',
    },
    success: {
      icon: <Check className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />,
      iconBg: 'bg-emerald-100 dark:bg-emerald-950/60',
      buttonBg: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    },
  }[variant];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={isLoading ? undefined : onClose}
          className="fixed inset-0 bg-[#172033]/60 backdrop-blur-xs"
        />

        {/* Modal Card */}
        <motion.div
          variants={modalVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="relative bg-white dark:bg-[#172338] rounded-2xl sm:rounded-3xl border border-[#E2E8F0] dark:border-[#29384D] shadow-2xl max-w-md w-full p-6 text-left z-10"
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${variantConfig.iconBg}`}
            >
              {variantConfig.icon}
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-[#172033] dark:text-[#F8FAFC]">
                {title}
              </h3>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A7B4C8] mt-1.5 leading-relaxed">
                {message}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-[#E2E8F0]/60 dark:border-[#29384D]">
            <button
              type="button"
              disabled={isLoading}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#64748B] hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {cancelLabel}
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={onConfirm}
              className={`px-5 py-2 rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 ${variantConfig.buttonBg}`}
            >
              {isLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ConfirmationDialog;

