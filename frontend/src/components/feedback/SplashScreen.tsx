import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GraduationCap, Sparkles } from 'lucide-react';

interface SplashScreenProps {
  onFinish?: () => void;
  minimumDuration?: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  minimumDuration = 650,
}) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onFinish?.();
    }, minimumDuration);

    return () => clearTimeout(timer);
  }, [minimumDuration, onFinish]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeInOut' }}
          className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-center bg-gradient-to-br from-[#800021] via-[#6d0722] to-[#243A66] text-white"
        >
          {/* Ambient Glow */}
          <div className="absolute w-72 h-72 rounded-full bg-[#881144]/40 blur-3xl pointer-events-none -top-10 -left-10" />
          <div className="absolute w-72 h-72 rounded-full bg-[#243A66]/50 blur-3xl pointer-events-none -bottom-10 -right-10" />

          {/* Central Logo Container */}
          <motion.div
            initial={{ scale: 0.85, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center text-center px-4 relative z-10"
          >
            <div className="relative mb-6">
              <div className="w-20 h-20 rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
                <GraduationCap className="w-10 h-10 text-[#FFE4D8]" />
              </div>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                className="absolute -top-1 -right-1 text-[#FF69B4]"
              >
                <Sparkles className="w-5 h-5" />
              </motion.div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-1">
              Apex University
            </h1>
            <p className="text-xs sm:text-sm text-[#FFE4D8]/80 font-medium tracking-wide uppercase">
              Student Attendance & Campus SaaS
            </p>

            {/* Subtle Progress Bar */}
            <div className="w-48 h-1 bg-white/20 rounded-full mt-8 overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                className="w-1/2 h-full bg-gradient-to-r from-transparent via-[#FFE4D8] to-transparent"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SplashScreen;

