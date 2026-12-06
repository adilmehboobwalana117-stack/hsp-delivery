import React, { useState } from 'react';
import { X, Wallet, Copy, Check, ArrowDownLeft, ArrowUpRight, ShieldCheck, IdCard } from 'lucide-react';
import { WalletTransaction } from '../types';

interface CustomerWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerCode: string;
  customerName: string;
  isSignedIn: boolean;
  walletBalancePkr: number;
  transactions: WalletTransaction[];
  onSignInRequest?: () => void;
}

export const CustomerWalletModal: React.FC<CustomerWalletModalProps> = ({
  isOpen,
  onClose,
  customerCode,
  customerName,
  isSignedIn,
  walletBalancePkr,
  transactions,
  onSignInRequest,
}) => {
  const [copiedId, setCopiedId] = useState(false);

  if (!isOpen) return null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(customerCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-amber-400/30 bg-[#061229] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-400/20 bg-[#081734] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400 text-zinc-950 shadow-lg">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-amber-300">
                HSP Customer Wallet &amp; ID
              </h2>
              <p className="text-xs text-slate-300">
                {customerName || 'HSP Customer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 transition hover:bg-white/10"
            aria-label="Close wallet modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Customer ID Card */}
          <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#0b1f47] to-[#081734] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <IdCard className="h-3.5 w-3.5" />
                  Official HSP Customer ID
                </div>
                <div className="mt-1 font-mono text-2xl font-black tracking-wider text-white">
                  {customerCode}
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Share this ID with HSP Support anytime to track orders or wallet refunds instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-zinc-950 transition hover:bg-amber-300"
              >
                {copiedId ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedId ? 'Copied' : 'Copy ID'}
              </button>
            </div>
          </div>

          {/* Wallet Balance */}
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/30 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Available Wallet Balance
              </span>
              <span className="flex items-center gap-1 rounded-lg bg-emerald-400/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Usable on Next Order
              </span>
            </div>
            <div className="mt-2 text-4xl font-black tracking-tight text-amber-300">
              Rs. {Math.max(0, Math.round(walletBalancePkr)).toLocaleString()}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-200">
              If an online-paid order is cancelled, HSP Admin or an authorized Accountant credits the refund amount directly into your HSP Wallet. Simply switch on{' '}
              <strong className="text-amber-300">Use HSP Wallet Balance</strong> during checkout to apply it automatically to your next order.
            </p>
            {!isSignedIn && onSignInRequest && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignInRequest();
                }}
                className="mt-3 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-amber-300"
              >
                Sign In to Sync Wallet Across Devices
              </button>
            )}
          </div>

          {/* Ledger */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-300">
                Wallet Transaction History
              </h3>
              <span className="text-xs text-slate-400">
                {transactions.length} {transactions.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            {transactions.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
                <Wallet className="mx-auto mb-2 h-8 w-8 text-amber-300/60" />
                <p className="text-sm font-semibold text-white">No wallet transactions yet</p>
                <p className="mt-1 text-xs text-slate-300">
                  Any cancelled-order refund credited by HSP Office or wallet payment used at checkout will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {transactions.map((tx) => {
                  const isCredit = tx.type === 'credit';
                  return (
                    <div
                      key={tx.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-[#081734] p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isCredit
                              ? 'bg-emerald-400/20 text-emerald-300'
                              : 'bg-amber-400/20 text-amber-300'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-white">{tx.reason}</div>
                          <div className="mt-0.5 text-[11px] text-slate-300">
                            {tx.orderCode ? `Order #${tx.orderCode} · ` : ''}
                            {new Date(tx.createdAt).toLocaleString()}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            By: {tx.performedByName} ({tx.performedByRole})
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`text-sm font-black ${
                            isCredit ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {isCredit ? '+' : '-'}Rs. {tx.amountPkr.toLocaleString()}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Bal: Rs. {tx.balanceAfterPkr.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
