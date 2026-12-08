import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GraduationCap, Sparkles } from 'lucide-react';
import { topLeftExpandVariants } from '../../design-system/animations';

interface TopLeftRevealOverlayProps {
  onComplete?: () => void;
  duration?: number;
}

export const TopLeftRevealOverlay: React.FC<TopLeftRevealOverlayProps> = ({
  onComplete,
  duration = 900,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsOpen(false);
      onComplete?.();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onComplete]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="top-left-portal-reveal"
          variants={topLeftExpandVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 0% 0%, rgba(128, 0, 33, 0.55) 0%, rgba(136, 17, 68, 0.3) 30%, rgba(36, 58, 102, 0.18) 60%, transparent 100%)',
          }}
        >
          {/* Radiating Shockwave Rings from Top-Left Origin (0 0) */}
          <div className="absolute top-0 left-0 pointer-events-none">
            {/* Ring 1 - Luminous Champagne Wave */}
            <motion.div
              initial={{ width: 0, height: 0, opacity: 0.95 }}
              animate={{ width: '240vmax', height: '240vmax', opacity: 0 }}
              transition={{ duration: 0.88, ease: [0.16, 1, 0.3, 1] }}
              className="absolute -top-[120vmax] -left-[120vmax] rounded-full border-2 border-[#FFE4D8]/80 shadow-[0_0_80px_rgba(255,105,180,0.6)]"
            />
            {/* Ring 2 - Master Burgundy Shockwave */}
            <motion.div
              initial={{ width: 0, height: 0, opacity: 0.85 }}
              animate={{ width: '240vmax', height: '240vmax', opacity: 0 }}
              transition={{ duration: 1.05, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="absolute -top-[120vmax] -left-[120vmax] rounded-full border border-[#FF69B4]/50 shadow-[0_0_120px_rgba(128,0,33,0.7)]"
            />
            {/* Ring 3 - Deep Slate Wave */}
            <motion.div
              initial={{ width: 0, height: 0, opacity: 0.7 }}
              animate={{ width: '240vmax', height: '240vmax', opacity: 0 }}
              transition={{ duration: 1.25, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="absolute -top-[120vmax] -left-[120vmax] rounded-full border border-white/25 shadow-[0_0_140px_rgba(36,58,102,0.4)]"
            />
          </div>

          {/* Top-Left Origin Crest Pulse */}
          <motion.div
            initial={{ scale: 0.3, opacity: 0, rotate: -20 }}
            animate={{
              scale: [0.3, 1.15, 1, 0],
              opacity: [0, 1, 0.9, 0],
              rotate: [ -20, 0, 0, 5 ],
            }}
            transition={{ duration: 0.82, times: [0, 0.35, 0.7, 1], ease: 'easeOut' }}
            className="absolute top-6 left-6 z-20 flex items-center gap-3.5"
          >
            <div className="w-14 h-14 rounded-2xl bg-[#800021]/80 backdrop-blur-xl border border-white/40 flex items-center justify-center text-white shadow-2xl ring-4 ring-[#FF69B4]/20">
              <GraduationCap className="w-8 h-8 text-[#FFE4D8]" />
            </div>
            <div className="text-left text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
              <span className="font-extrabold text-base tracking-tight block">Apex University</span>
              <span className="text-[11px] text-[#FFE4D8] font-bold tracking-wider uppercase block flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#FF69B4] animate-spin" /> Entering Dashboard...
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default TopLeftRevealOverlay;
