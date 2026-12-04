import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  BUSINESS_SUSPENSION_REASONS,
  RIDER_SUSPENSION_REASONS,
  SUSPENSION_PRESETS,
  computeSuspendedUntilIso,
  formatSuspensionRemaining,
  formatSuspensionUntilDate,
  isAccountSuspended,
} from '../utils/suspension';

export interface SuspendModalTarget {
  type: 'rider' | 'business';
  id: string;
  name: string;
  loginId?: string;
  suspendedUntil?: string;
  suspensionReason?: string;
}

interface SuspendAccountModalProps {
  target: SuspendModalTarget | null;
  onConfirmSuspend: (
    target: SuspendModalTarget,
    suspendedUntilIso: string,
    reason: string
  ) => Promise<void>;
  onLiftSuspension: (target: SuspendModalTarget) => Promise<void>;
  onClose: () => void;
}

export const SuspendAccountModal: React.FC<SuspendAccountModalProps> = ({
  target,
  onConfirmSuspend,
  onLiftSuspension,
  onClose,
}) => {
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('24h');
  const [customAmount, setCustomAmount] = useState<string>('2');
  const [customUnit, setCustomUnit] = useState<'hours' | 'days'>('days');
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lifting, setLifting] = useState(false);

  useEffect(() => {
    if (!target) return;
    setMode('preset');
    setSelectedPresetId('24h');
    setCustomAmount('2');
    setCustomUnit('days');
    setReason(target.suspensionReason || '');
    setError(null);
    setSubmitting(false);
    setLifting(false);
  }, [target]);

  const previewUntilIso = useMemo(() => {
    if (mode === 'preset') {
      const preset =
        SUSPENSION_PRESETS.find((p) => p.id === selectedPresetId) || SUSPENSION_PRESETS[2];
      return computeSuspendedUntilIso(preset.amount, preset.unit);
    }
    const numeric = Number(customAmount);
    if (!Number.isFinite(numeric) || numeric < 1) return null;
    return computeSuspendedUntilIso(numeric, customUnit);
  }, [mode, selectedPresetId, customAmount, customUnit]);

  if (!target) return null;

  const alreadySuspended = isAccountSuspended(target);
  const quickReasons =
    target.type === 'rider' ? RIDER_SUSPENSION_REASONS : BUSINESS_SUSPENSION_REASONS;
  const roleLabel = target.type === 'rider' ? 'Delivery Rider' : 'Business Owner';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'custom') {
      const numeric = Number(customAmount);
      if (!Number.isFinite(numeric) || numeric < 1) {
        setError('Enter a valid duration of at least 1 hour or 1 day.');
        return;
      }
      const maxForUnit = customUnit === 'days' ? 365 : 365 * 24;
      if (numeric > maxForUnit) {
        setError(`Maximum suspension duration is 365 days (${maxForUnit} ${customUnit}).`);
        return;
      }
    }

    const cleanReason = reason.trim();
    if (cleanReason.length < 3) {
      setError('Please enter a short suspension reason (at least 3 characters) to show the user.');
      return;
    }

    const finalUntilIso =
      mode === 'preset'
        ? (() => {
            const preset =
              SUSPENSION_PRESETS.find((p) => p.id === selectedPresetId) || SUSPENSION_PRESETS[2];
            return computeSuspendedUntilIso(preset.amount, preset.unit);
          })()
        : computeSuspendedUntilIso(Number(customAmount), customUnit);

    setSubmitting(true);
    try {
      await onConfirmSuspend(target, finalUntilIso, cleanReason.slice(0, 240));
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not apply suspension. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLiftNow = async () => {
    setError(null);
    setLifting(true);
    try {
      await onLiftSuspension(target);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not lift suspension. Please try again.'
      );
    } finally {
      setLifting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#081734] border border-zinc-800 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-400">
              <Ban className="w-4 h-4 shrink-0" />
              <span>{alreadySuspended ? 'Manage Active Suspension' : 'Temporary ID Suspension'}</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5 truncate">{target.name}</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              <span>{roleLabel}</span>
              {target.loginId && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-tabular text-yellow-300">{target.loginId}</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors shrink-0"
            aria-label="Close suspension dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Active Suspension Banner if already suspended */}
          {alreadySuspended && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    Currently Suspended ·{' '}
                    <span className="font-mono-tabular text-white">
                      {formatSuspensionRemaining(target.suspendedUntil)} left
                    </span>
                  </span>
                </p>
                <p className="text-xs text-zinc-300">
                  Auto-unlocks{' '}
                  <span className="font-mono-tabular font-semibold text-zinc-100">
                    {formatSuspensionUntilDate(target.suspendedUntil)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={lifting || submitting}
                onClick={handleLiftNow}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-bold hover:bg-emerald-400 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {lifting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                Lift Suspension Now
              </button>
            </div>
          )}

          {/* Duration Mode Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-zinc-200">
                {alreadySuspended ? 'Set New Suspension Duration' : 'Select Suspension Duration'}
              </label>
              <div className="inline-flex items-center p-1 rounded-xl bg-zinc-950 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('preset');
                    setError(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    mode === 'preset'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Quick Presets
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('custom');
                    setError(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    mode === 'custom'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Custom Time
                </button>
              </div>
            </div>

            {mode === 'preset' ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {SUSPENSION_PRESETS.map((preset) => {
                  const active = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedPresetId(preset.id);
                        setError(null);
                      }}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-rose-500/20 border-rose-400 text-white'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Duration Value
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={customUnit === 'days' ? 365 : 8760}
                    value={customAmount}
                    onChange={(e) => {
                      setCustomAmount(e.target.value);
                      setError(null);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm font-mono-tabular font-bold text-white focus:outline-none focus:border-amber-400"
                    placeholder="e.g., 48"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">Unit</label>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-950 border border-zinc-700 min-h-[44px]">
                    <button
                      type="button"
                      onClick={() => setCustomUnit('hours')}
                      className={`rounded-lg text-xs font-bold transition-colors ${
                        customUnit === 'hours'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Hours
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomUnit('days')}
                      className={`rounded-lg text-xs font-bold transition-colors ${
                        customUnit === 'days'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Days
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Calculated Expiry Preview */}
            {previewUntilIso && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800 text-xs">
                <span className="text-zinc-400 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-yellow-400" />
                  Automatic Unlock Time
                </span>
                <span className="font-mono-tabular font-bold text-yellow-300">
                  {formatSuspensionUntilDate(previewUntilIso)}
                </span>
              </div>
            )}
          </div>

          {/* Suspension Reason */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-zinc-200">
              Reason for Suspension (Shown to {roleLabel}) *
            </label>
            <textarea
              rows={2}
              required
              maxLength={240}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              placeholder={
                target.type === 'rider'
                  ? 'e.g., Unsettled COD balance or repeated delivery policy violation'
                  : 'e.g., Repeated order cancellations or store quality review'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 resize-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {quickReasons.map((presetReason) => (
                <button
                  key={presetReason}
                  type="button"
                  onClick={() => {
                    setReason(presetReason);
                    setError(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:border-amber-400 hover:text-yellow-300 text-left transition-colors"
                >
                  {presetReason}
                </button>
              ))}
            </div>
          </div>

          {/* Operational Impact Notice */}
          <p className="text-xs text-zinc-400 leading-relaxed border-t border-zinc-800 pt-3">
            {target.type === 'rider'
              ? 'While suspended, this rider cannot sign in, is set offline, and cannot be dispatched new delivery jobs. Access unlocks automatically once the timer ends.'
              : 'While suspended, this business owner cannot sign in and their store is hidden from customers so no new orders can be placed. The store reappears automatically once the timer ends.'}
          </p>

          {error && (
            <p className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:text-white whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || lifting}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-500 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap shadow-lg shadow-rose-900/30"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Ban className="w-4 h-4" />
              )}
              {alreadySuspended ? 'Update Suspension Timer' : 'Suspend Account ID'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
