import React, { useEffect, useState } from 'react';
import { Ban, Clock, LogOut, ShieldAlert, ShoppingBag } from 'lucide-react';
import {
  formatSuspensionRemaining,
  formatSuspensionUntilDate,
  getSuspensionRemainingMs,
} from '../utils/suspension';

interface SuspendedAccountLockoutProps {
  roleLabel: 'Delivery Rider' | 'Business Owner';
  accountName: string;
  loginId?: string;
  suspendedUntil: string;
  suspensionReason?: string;
  onAutoUnlocked: () => void;
  onSwitchToCustomer: () => void;
  onSignOut: () => void;
}

export const SuspendedAccountLockout: React.FC<SuspendedAccountLockoutProps> = ({
  roleLabel,
  accountName,
  loginId,
  suspendedUntil,
  suspensionReason,
  onAutoUnlocked,
  onSwitchToCustomer,
  onSignOut,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      if (getSuspensionRemainingMs(suspendedUntil, current) <= 0) {
        onAutoUnlocked();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [suspendedUntil, onAutoUnlocked]);

  const remainingText = formatSuspensionRemaining(suspendedUntil, nowMs, true);
  const unlockAtText = formatSuspensionUntilDate(suspendedUntil);

  return (
    <div className="max-w-xl mx-auto my-8 px-4">
      <div className="rounded-2xl bg-[#081734] border border-rose-500/45 shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-zinc-800 bg-rose-500/10 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center shrink-0">
            <Ban className="w-6 h-6 text-rose-400" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-rose-400">Account Temporarily Suspended</p>
            <h1 className="text-xl font-bold text-white truncate">{accountName}</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              <span>{roleLabel}</span>
              {loginId && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-tabular text-yellow-300">{loginId}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Live Countdown Block */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-center space-y-1.5">
            <p className="text-xs font-semibold text-zinc-400 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-yellow-400" />
              <span>Automatic Unlock Countdown</span>
            </p>
            <p className="text-2xl sm:text-3xl font-mono-tabular font-bold text-rose-400 tracking-tight">
              {remainingText}
            </p>
            {unlockAtText && (
              <p className="text-xs text-zinc-400">
                Scheduled reactivation:{' '}
                <span className="font-mono-tabular font-semibold text-zinc-200">{unlockAtText}</span>
              </p>
            )}
          </div>

          {/* Suspension Reason */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Reason Provided by HSP Admin Office</span>
            </p>
            <p className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 text-sm text-zinc-100 leading-relaxed">
              {suspensionReason?.trim() ||
                'Your account has been temporarily paused by HSP Admin Office for review.'}
            </p>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            {roleLabel === 'Delivery Rider'
              ? 'New delivery dispatches are paused while this suspension is active. Your ID will unlock automatically once the countdown reaches zero.'
              : 'Your store is temporarily hidden from customers and portal access is paused. Your store and Login ID will unlock automatically once the countdown reaches zero.'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onSwitchToCustomer}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-white hover:border-amber-400 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              Browse as Customer
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-300 hover:bg-rose-500/25 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
