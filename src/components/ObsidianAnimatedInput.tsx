import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface ObsidianAnimatedInputProps {
  id: string;
  label: string;
  type?: 'email' | 'text' | 'password';
  value: string;
  onChange: (value: string) => void;
  icon: React.ComponentType<{ className?: string }>;
  isValid?: boolean;
  hasError?: boolean;
  disabled?: boolean;
  required?: boolean;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  monoUppercase?: boolean;
  autoFocus?: boolean;
}

/**
 * Luxury Obsidian Glass Input with:
 * - Animated metallic gold shimmer focus border & ambient warm glow
 * - Smooth GPU-composited floating label rise on focus or filled text
 * - Spring-in live emerald validation checkmark & 1-tap clear action
 */
export const ObsidianAnimatedInput: React.FC<ObsidianAnimatedInputProps> = ({
  id,
  label,
  type = 'text',
  value,
  onChange,
  icon: Icon,
  isValid = false,
  hasError = false,
  disabled = false,
  required = false,
  autoComplete,
  inputMode,
  monoUppercase = false,
  autoFocus = false,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [focusGlintNonce, setFocusGlintNonce] = useState(0);
  const [showPassword, setShowPassword] = useState(false);

  const isPasswordType = type === 'password';
  const effectiveType = isPasswordType && showPassword ? 'text' : type;
  const hasValue = value.length > 0;
  const isFloating = isFocused || hasValue;

  const handleFocus = () => {
    setIsFocused(true);
    setFocusGlintNonce((n) => n + 1);
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const outerRingClass = hasError
    ? 'bg-gradient-to-r from-rose-500/85 via-rose-400/85 to-rose-500/85 shadow-[0_0_24px_rgba(244,63,94,0.22)]'
    : isFocused
      ? 'hsp-gold-border-flow shadow-[0_0_28px_rgba(0,168,204,0.28)]'
      : isValid
        ? 'bg-gradient-to-r from-[#00A8CC]/60 via-[#E2B743]/55 to-emerald-400/55 shadow-[0_0_16px_rgba(0,168,204,0.16)]'
        : 'bg-gradient-to-b from-[#1E3E75]/85 via-[#132B56]/85 to-[#0D2044]/65 hover:from-[#00A8CC]/55 hover:via-[#1E3E75]/85 hover:to-[#0D2044]/75';

  const iconColorClass = hasError
    ? 'text-rose-400'
    : isFocused
      ? 'text-[#22D3EE] scale-105'
      : isValid
        ? 'text-emerald-400'
        : 'text-sky-300/60';

  const labelColorClass = hasError
    ? 'text-rose-300'
    : isFocused
      ? 'text-[#F2CA52]'
      : isValid && isFloating
        ? 'text-emerald-300'
        : isFloating
          ? 'text-sky-200/75'
          : 'text-sky-200/70';

  return (
    <div
      className={`relative rounded-2xl p-[1.5px] transition-all duration-200 ${outerRingClass} ${
        disabled ? 'opacity-60' : ''
      }`}
    >
      {/* Inner Royal Midnight Glass Surface */}
      <div className="relative flex items-center min-h-[58px] rounded-[14.5px] bg-[#081734]/95 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] overflow-hidden">
        {/* Subtle Turquoise-Gold Glint Sweep on Focus */}
        {isFocused && focusGlintNonce > 0 && (
          <span
            key={focusGlintNonce}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#22D3EE]/16 to-transparent hsp-field-glint"
          />
        )}

        {/* Leading Icon */}
        <div
          className={`pl-4 pr-2.5 flex items-center justify-center shrink-0 transition-all duration-200 ${iconColorClass}`}
        >
          <Icon className="w-[18px] h-[18px] stroke-[2.2]" />
        </div>

        {/* Input + Floating Label Stack */}
        <div className="relative flex-1 min-w-0 h-[58px]">
          <label
            htmlFor={id}
            className={`pointer-events-none absolute left-0 right-2 truncate transition-all duration-200 ease-out origin-left ${labelColorClass} ${
              isFloating
                ? 'top-2 text-[11px] font-semibold tracking-wide'
                : 'top-1/2 -translate-y-1/2 text-sm font-medium'
            }`}
          >
            {label}
          </label>
          <input
            id={id}
            type={effectiveType}
            required={required}
            disabled={disabled}
            autoFocus={autoFocus}
            autoComplete={autoComplete}
            inputMode={inputMode}
            aria-invalid={hasError}
            value={value}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={(e) => onChange(e.target.value)}
            className={`hsp-obsidian-input w-full h-full pt-5 pb-1.5 pr-1 bg-transparent text-[15px] leading-tight focus:outline-none focus-visible:outline-none ${
              monoUppercase
                ? 'font-mono-tabular font-bold uppercase tracking-wider text-yellow-300'
                : 'font-semibold text-white'
            }`}
          />
        </div>

        {/* Trailing Quick-Clear & Live Animated Validation Checkmark */}
        <div className="pr-3 pl-1 flex items-center gap-1 shrink-0">
          {isPasswordType && !disabled && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-sky-300/75 hover:text-[#F2CA52] hover:bg-white/5 transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
          <AnimatePresence initial={false}>
            {hasValue && !disabled && (
              <motion.button
                key="clear-btn"
                type="button"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.14 }}
                onClick={() => onChange('')}
                aria-label={`Clear ${label}`}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/80 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </motion.button>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {isValid && !hasError && (
              <motion.span
                key="valid-check"
                initial={{ opacity: 0, scale: 0.45 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.45 }}
                transition={{ type: 'spring', stiffness: 480, damping: 24 }}
                aria-label={`${label} valid`}
                className="w-6 h-6 rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
