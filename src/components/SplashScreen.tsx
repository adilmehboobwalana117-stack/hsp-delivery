import { motion } from 'motion/react';
import { HSP_APP_ICON_URL } from '../utils/appDownload';

interface SplashScreenProps {
  onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  return (
    <motion.div
      key="hsp-splash-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#061229] text-white overflow-hidden select-none"
    >
      {/* Royal Blue, Turquoise & Gold Ambient Glow */}
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1.15 }}
        transition={{ duration: 1.1, ease: 'easeOut' }}
        className="pointer-events-none absolute w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,_rgba(0,168,204,0.34)_0%,_rgba(0,56,147,0.28)_44%,_rgba(226,183,67,0.12)_68%,_transparent_80%)] blur-2xl"
      />

      {/* Logo Fade-In & Scale-Up */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{
          duration: 0.45,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative z-10 flex flex-col items-center text-center px-6"
      >
        <motion.div
          initial={{ scale: 0.88 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative p-1.5 rounded-3xl bg-gradient-to-br from-[#00A8CC] via-[#E2B743] to-[#003893] shadow-[0_0_52px_rgba(0,168,204,0.36)]"
        >
          <div className="rounded-[20px] bg-[#F9F9F6] p-1 overflow-hidden">
            <img
              src={HSP_APP_ICON_URL}
              alt="HSP delivery logo"
              className="w-28 h-28 sm:w-32 sm:h-32 rounded-[16px] object-contain block"
            />
          </div>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.35, ease: 'easeOut' }}
          className="mt-5 text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-white"
        >
          HSP{' '}
          <span className="bg-gradient-to-r from-[#22D3EE] via-[#F2CA52] to-[#00A8CC] bg-clip-text text-transparent">
            delivery
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.35, ease: 'easeOut' }}
          className="mt-1.5 text-xs sm:text-sm font-semibold text-sky-200/80 tracking-wide"
        >
          Hasilpur &amp; Pakistan Multi-Store Express Delivery
        </motion.p>

        {/* Smooth Turquoise & Gold Progress Bar */}
        <div className="mt-6 w-44 h-1.5 rounded-full bg-[#0A1A3A] border border-[#00A8CC]/30 overflow-hidden">
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-gradient-to-r from-[#003893] via-[#00A8CC] to-[#F2CA52]"
          />
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="mt-6 text-[11px] font-semibold text-sky-300/70 hover:text-[#F2CA52] transition-colors"
        >
          Tap to enter
        </button>
      </motion.div>
    </motion.div>
  );
}
