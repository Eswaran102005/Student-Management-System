import React, { useRef, useState, useEffect, useId } from 'react';
import { motion, AnimatePresence, useReducedMotion, type Variants } from 'framer-motion';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  hasError?: boolean;
  errorMessage?: string;
  onComplete?: (otp: string) => void;
  className?: string;
  id?: string;
}

export const OtpInput: React.FC<OtpInputProps> = ({
  value = '',
  onChange,
  length = 6,
  disabled = false,
  autoFocus = true,
  hasError = false,
  errorMessage,
  onComplete,
  className = '',
  id,
}) => {
  const generatedId = useId();
  const inputGroupId = id || `otp-input-group-${generatedId}`;
  const shouldReduceMotion = useReducedMotion();

  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Split string into array of characters padded to length
  const digits = Array.from({ length }, (_, i) => value[i] || '');
  const isComplete = value.length === length;

  // Auto-focus first input on mount if requested
  useEffect(() => {
    if (autoFocus && !disabled) {
      const firstEmptyIndex = value.length < length ? value.length : 0;
      inputRefs.current[firstEmptyIndex]?.focus();
    }
  }, [autoFocus, disabled]);

  // Handle single cell digit input
  const handleCellChange = (index: number, val: string) => {
    if (disabled) return;

    // Filter only numeric characters
    const numericChar = val.replace(/\D/g, '');
    if (!numericChar) {
      // Clear current cell
      const newDigits = [...digits];
      newDigits[index] = '';
      const newOtp = newDigits.join('').trimEnd();
      onChange(newOtp);
      return;
    }

    // Take the last entered character if multiple were pasted or entered
    const lastChar = numericChar.slice(-1);
    const newDigits = [...digits];
    newDigits[index] = lastChar;
    const newOtp = newDigits.join('');
    onChange(newOtp);

    // If digit was entered, auto-advance to next cell
    if (index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    // Check if fully completed
    if (newOtp.length === length) {
      onComplete?.(newOtp);
    }
  };

  // Keyboard navigation (Backspace, Arrow keys)
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        // If current cell is empty, clear previous cell and focus it
        e.preventDefault();
        const newDigits = [...digits];
        newDigits[index - 1] = '';
        onChange(newDigits.join(''));
        inputRefs.current[index - 1]?.focus();
      } else if (digits[index]) {
        // Clear current cell
        e.preventDefault();
        const newDigits = [...digits];
        newDigits[index] = '';
        onChange(newDigits.join(''));
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Paste handling: distribute up to 6 digits across cells
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (disabled) return;

    const pastedData = e.clipboardData.getData('text/plain').replace(/\D/g, '').slice(0, length);
    if (!pastedData) return;

    onChange(pastedData);

    // Focus the next empty cell or the last cell
    const targetIndex = Math.min(pastedData.length, length - 1);
    inputRefs.current[targetIndex]?.focus();

    if (pastedData.length === length) {
      onComplete?.(pastedData);
    }
  };

  // Shake variant for error state
  const shakeVariants: Variants = {
    error: {
      x: [0, -6, 6, -4, 4, -2, 2, 0],
      transition: { duration: 0.4, ease: 'easeInOut' },
    },
    idle: { x: 0 },
  };

  return (
    <div className={`space-y-2 text-center ${className}`}>
      {/* 6-Cell OTP Interactive Grid */}
      <motion.div
        role="group"
        aria-label="6-Digit Verification Code"
        id={inputGroupId}
        variants={shakeVariants}
        animate={hasError && !shouldReduceMotion ? 'error' : 'idle'}
        className="flex items-center justify-center gap-2 sm:gap-3 my-2"
      >
        {Array.from({ length }).map((_, index) => {
          const isFocused = focusedIndex === index;
          const digit = digits[index];
          const isFilled = Boolean(digit);

          // Combined Stretchy Focus Animation Variant
          const stretchyAnimate = shouldReduceMotion
            ? {}
            : {
                scaleX: isFocused ? 1.06 : 1.0,
                scaleY: isFocused ? 1.02 : 1.0,
                y: isFocused ? -2 : 0,
              };

          return (
            <motion.div
              key={index}
              animate={stretchyAnimate}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : {
                      type: 'spring',
                      stiffness: 420,
                      damping: 26,
                      mass: 0.75,
                    }
              }
              className={`relative w-11 h-14 sm:w-12 sm:h-16 rounded-2xl border flex items-center justify-center cursor-pointer transition-colors duration-200 select-none ${
                hasError
                  ? 'border-rose-500 dark:border-rose-400 bg-rose-50/50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500/20'
                  : isFocused
                  ? 'border-[#800021] dark:border-[#f0abb9] bg-white dark:bg-[#1e151b] ring-2 ring-[#800021]/20 dark:ring-[#f0abb9]/25 shadow-[0_6px_20px_rgba(128,0,33,0.12)] dark:shadow-[0_6px_20px_rgba(240,171,185,0.15)] z-10'
                  : isFilled
                  ? 'border-[#800021]/50 dark:border-[#f0abb9]/50 bg-white dark:bg-[#1e151b] shadow-xs'
                  : 'border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] hover:border-[#800021]/40 dark:hover:border-[#f0abb9]/40'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={() => {
                if (!disabled) {
                  inputRefs.current[index]?.focus();
                }
              }}
            >
              {/* 2. TINT RISE ANIMATION
                  Subtle accent tint rising smoothly from the bottom to the top */}
              <div className="absolute inset-0 rounded-[inherit] overflow-hidden pointer-events-none">
                <motion.div
                  initial={false}
                  animate={{
                    y: isFocused ? '0%' : '100%',
                    opacity: isFocused ? 1 : 0,
                  }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          duration: 0.28,
                          ease: [0.16, 1, 0.3, 1], // Smooth fluid reveal
                        }
                  }
                  className="absolute inset-0 bg-gradient-to-t from-[#800021]/15 via-[#800021]/8 to-transparent dark:from-[#800021]/40 dark:via-[#800021]/20 dark:to-transparent"
                />

                {/* Subtle success glow when fully completed */}
                {isComplete && !hasError && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 bg-emerald-500/5 dark:bg-emerald-400/10"
                  />
                )}
              </div>

              {/* 3. ENTERED DIGIT ANIMATION (Spring pop-in & blinking cursor) */}
              <div className="relative z-10 flex items-center justify-center">
                <AnimatePresence mode="popLayout">
                  {digit ? (
                    <motion.span
                      key={`digit-${digit}`}
                      initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.45, y: 3 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.45, y: -3 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                      className="text-xl sm:text-2xl font-mono font-extrabold text-[#800021] dark:text-[#f0abb9] pointer-events-none"
                    >
                      {digit}
                    </motion.span>
                  ) : isFocused ? (
                    <motion.span
                      key="blinking-cursor"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 1, 0] }}
                      transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                      className="w-0.5 h-5 sm:h-6 bg-[#800021] dark:text-[#f0abb9] dark:bg-[#f0abb9] rounded-full inline-block pointer-events-none"
                    />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#EADDE0] dark:bg-[#38232c] pointer-events-none" />
                  )}
                </AnimatePresence>
              </div>

              {/* 4. UNDERLYING ACCESSIBLE NATIVE INPUT
                  Captures keyboard, mobile numeric keypad, paste, and screen-readers */}
              <input
                ref={(el) => (inputRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                pattern="[0-9]*"
                maxLength={1}
                disabled={disabled}
                value={digit}
                onFocus={(e) => {
                  setFocusedIndex(index);
                  e.target.select();
                }}
                onBlur={() => setFocusedIndex(null)}
                onChange={(e) => handleCellChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                aria-label={`Digit ${index + 1} of ${length}`}
                className="absolute inset-0 w-full h-full opacity-0 text-transparent cursor-pointer caret-transparent z-20"
              />
            </motion.div>
          );
        })}
      </motion.div>

      {/* Visual Indication when all 6 digits are ready */}
      {isComplete && !hasError && (
        <motion.div
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 py-1"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Code complete & ready for verification</span>
        </motion.div>
      )}

      {/* Error Message Display */}
      {hasError && errorMessage && (
        <motion.div
          initial={{ opacity: 0, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 py-1"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </motion.div>
      )}
    </div>
  );
};

export default OtpInput;
