import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Sparkles, Send } from 'lucide-react';

interface EnvelopeSealAnimationProps {
  isOpen: boolean;
  onComplete: () => void;
  title?: string;
  recipientLabel?: string;
}

export const EnvelopeSealAnimation: React.FC<EnvelopeSealAnimationProps> = ({
  isOpen,
  onComplete,
  title = 'Institutional Dispatch',
  recipientLabel,
}) => {
  const [stage, setStage] = useState<'FOLDING' | 'SEALING' | 'FLYING' | 'CONFIRMED'>('FOLDING');

  useEffect(() => {
    if (!isOpen) {
      setStage('FOLDING');
      return;
    }

    // Sequence the animations
    const t1 = setTimeout(() => setStage('SEALING'), 700);
    const t2 = setTimeout(() => setStage('FLYING'), 1800);
    const t3 = setTimeout(() => setStage('CONFIRMED'), 2600);
    const t4 = setTimeout(() => onComplete(), 3600);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [isOpen, onComplete]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div className="relative w-full max-w-sm flex flex-col items-center">
        {/* ENVELOPE CONTAINER */}
        <div className="relative w-72 h-52 flex items-center justify-center perspective-[1000px]">
          <AnimatePresence mode="wait">
            {stage !== 'CONFIRMED' ? (
              <motion.div
                key="envelope"
                className="relative w-64 h-44 rounded-2xl shadow-2xl flex items-center justify-center overflow-visible"
                style={{
                  background: 'linear-gradient(135deg, #800021 0%, #5a0017 100%)',
                  boxShadow: '0 25px 50px -12px rgba(128, 0, 33, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
                }}
                animate={
                  stage === 'FLYING'
                    ? {
                        y: -120,
                        scale: 0.6,
                        opacity: 0,
                        rotateZ: 4,
                        transition: { duration: 0.7, ease: [0.32, 0, 0.67, 0] },
                      }
                    : { y: 0, scale: 1, opacity: 1 }
                }
              >
                {/* PARCHMENT LETTER SLIDING IN */}
                <motion.div
                  className="absolute inset-x-4 top-2 h-36 bg-[#FFFDF9] rounded-xl shadow-inner border border-[#EADBCE] p-4 flex flex-col gap-2 z-10"
                  initial={{ y: -45, opacity: 1 }}
                  animate={
                    stage === 'FOLDING'
                      ? { y: 4, opacity: 0.95, transition: { duration: 0.6, ease: 'easeInOut' } }
                      : { y: 10, opacity: 0.7 }
                  }
                >
                  <div className="w-16 h-2 bg-[#800021]/30 rounded-full" />
                  <div className="w-full h-1.5 bg-[#81747A]/20 rounded-full" />
                  <div className="w-3/4 h-1.5 bg-[#81747A]/20 rounded-full" />
                  <div className="w-1/2 h-1.5 bg-[#81747A]/20 rounded-full" />
                </motion.div>

                {/* ENVELOPE BODY FRONT V-SHAPE */}
                <div
                  className="absolute inset-0 rounded-2xl z-20 pointer-events-none"
                  style={{
                    background: 'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.15) 100%)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                  }}
                />

                {/* BOTTOM TRIANGLE FLAPS (CSS clip-path) */}
                <div
                  className="absolute inset-x-0 bottom-0 h-28 z-20"
                  style={{
                    background: 'linear-gradient(135deg, #70001d 0%, #4f0014 100%)',
                    clipPath: 'polygon(0% 100%, 50% 30%, 100% 100%)',
                  }}
                />
                <div
                  className="absolute inset-y-0 left-0 w-32 z-20"
                  style={{
                    background: 'linear-gradient(90deg, #7a0020 0%, #63001a 100%)',
                    clipPath: 'polygon(0% 0%, 0% 100%, 100% 50%)',
                  }}
                />
                <div
                  className="absolute inset-y-0 right-0 w-32 z-20"
                  style={{
                    background: 'linear-gradient(270deg, #7a0020 0%, #63001a 100%)',
                    clipPath: 'polygon(100% 0%, 100% 100%, 0% 50%)',
                  }}
                />

                {/* TOP CLOSING FLAP WITH 3D FOLD */}
                <motion.div
                  className="absolute top-0 inset-x-0 h-24 z-30 origin-top"
                  style={{
                    background: 'linear-gradient(180deg, #94082b 0%, #6d001c 100%)',
                    clipPath: 'polygon(0% 0%, 100% 0%, 50% 100%)',
                    filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))',
                  }}
                  initial={{ rotateX: 180 }}
                  animate={
                    stage === 'FOLDING'
                      ? { rotateX: [180, 0], transition: { duration: 0.65, delay: 0.2, ease: 'easeOut' } }
                      : { rotateX: 0 }
                  }
                />

                {/* WAX SEAL STAMP ANIMATION */}
                {stage !== 'FOLDING' && (
                  <motion.div
                    className="absolute z-40 w-16 h-16 rounded-full flex items-center justify-center"
                    style={{
                      background: 'radial-gradient(circle at 35% 35%, #D4AF37 0%, #AA771C 50%, #800021 100%)',
                      boxShadow:
                        '0 10px 25px rgba(0,0,0,0.6), inset 0 2px 4px rgba(255,255,255,0.4), inset 0 -2px 4px rgba(0,0,0,0.5)',
                      border: '2px solid rgba(255, 215, 0, 0.6)',
                    }}
                    initial={{ scale: 3, rotate: -25, opacity: 0 }}
                    animate={{
                      scale: [3, 0.85, 1],
                      rotate: [-25, 4, 0],
                      opacity: 1,
                      transition: { duration: 0.45, ease: 'backOut' },
                    }}
                  >
                    {/* EMBOSSED MONOGRAM */}
                    <div className="w-12 h-12 rounded-full border border-amber-300/40 flex flex-col items-center justify-center text-amber-100 font-serif font-black tracking-widest text-xs select-none">
                      <Sparkles className="w-3.5 h-3.5 text-amber-200 mb-0.5 animate-pulse" />
                      <span className="text-[10px] drop-shadow-md">EA</span>
                    </div>

                    {/* WAX DRIPS DETAIL */}
                    <div className="absolute -bottom-1 left-2 w-3 h-3 bg-[#AA771C] rounded-full blur-[0.5px]" />
                    <div className="absolute -bottom-1.5 right-3 w-2.5 h-2.5 bg-[#800021] rounded-full blur-[0.5px]" />
                  </motion.div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="confirmed"
                className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shadow-2xl"
                initial={{ scale: 0, rotate: -45, opacity: 0 }}
                animate={{ scale: [0, 1.2, 1], rotate: 0, opacity: 1, transition: { duration: 0.5 } }}
              >
                <CheckCircle2 className="w-12 h-12 text-emerald-400" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* STATUS CAPTION */}
        <motion.div
          className="mt-6 text-center"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white/90 text-xs font-semibold tracking-wide border border-white/10 mb-2">
            <Send className="w-3.5 h-3.5 text-[#f0abb9] animate-spin" />
            {stage === 'FOLDING' && 'Inserting Letter into Institutional Envelope...'}
            {stage === 'SEALING' && 'Stamping Official Crest Wax Seal...'}
            {stage === 'FLYING' && 'Dispatched into Carrier Transit...'}
            {stage === 'CONFIRMED' && 'Message Delivered & Logged!'}
          </div>

          <h4 className="text-white font-bold text-base tracking-tight">{title}</h4>
          {recipientLabel && (
            <p className="text-white/70 text-xs mt-0.5 font-medium">To: {recipientLabel}</p>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default EnvelopeSealAnimation;

