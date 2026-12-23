import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { CredentialHandoffPayload } from '../types';
import { formatWhatsAppUrl } from '../utils/hash';

interface CredentialHandoffCardProps {
  credential: CredentialHandoffPayload | null;
  onClose: () => void;
}

export const CredentialHandoffCard: React.FC<CredentialHandoffCardProps> = ({
  credential,
  onClose,
}) => {
  const [revealed, setRevealed] = useState(true);
  const [copied, setCopied] = useState(false);

  if (!credential) return null;

  const lines = [
    'HSP delivery — Account Login Details',
    `Role: ${credential.roleLabel}`,
    credential.storeName ? `Store: ${credential.storeName}` : '',
    `Name: ${credential.accountName}`,
    credential.email ? `Email: ${credential.email}` : '',
    `Login ID: ${credential.loginId}`,
    `Password: ${credential.password}`,
    '',
    'Keep these details private. Sign in using Email + Login ID + Password in the HSP delivery app.',
  ].filter(Boolean);

  const shareMessage = lines.join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Issued Account Credentials"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#081734] border-2 border-[#E2B743] p-6 shadow-2xl text-white space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 stroke-[2.4]" />
            </div>
            <div>
              <h3 className="text-base font-display font-extrabold text-white">
                Credentials Ready to Share
              </h3>
              <p className="text-xs font-semibold text-yellow-300">
                {credential.roleLabel}
                {credential.storeName ? ` · ${credential.storeName}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credentials card"
            className="w-9 h-9 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-300 hover:text-yellow-300 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#040d21] border border-[#d4af37]/40 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-zinc-400 font-semibold">Account Name</span>
            <span className="font-bold text-white text-right">{credential.accountName}</span>
          </div>
          {credential.email && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-400 font-semibold">Approved Email</span>
              <span className="font-mono font-bold text-sky-200 text-right break-all">
                {credential.email}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-zinc-400 font-semibold">Login ID</span>
            <span className="font-mono text-sm font-black text-yellow-300 tracking-wide">
              {credential.loginId}
            </span>
          </div>
          <div className="pt-2 border-t border-zinc-800 flex items-center justify-between gap-2">
            <span className="text-zinc-400 font-semibold">Password</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-black text-emerald-300 tracking-wider select-all">
                {revealed ? credential.password : '••••••••••'}
              </span>
              <button
                type="button"
                onClick={() => setRevealed((prev) => !prev)}
                aria-label={revealed ? 'Hide password' : 'Show password'}
                className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-yellow-300"
              >
                {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        <p className="flex items-start gap-2 text-[11px] text-sky-100/80 leading-relaxed bg-[#0B1F47]/60 border border-sky-400/25 rounded-xl px-3 py-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            For security, this password is stored encrypted and is shown only once right now. Copy or send it to the user before closing this card.
          </span>
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:brightness-105 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Details' : 'Copy Credentials'}
          </button>

          <a
            href={formatWhatsAppUrl(credential.phone || '', shareMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:bg-emerald-400"
          >
            <MessageCircle className="w-4 h-4" />
            Send on WhatsApp
          </a>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300 hover:text-white hover:border-amber-400/40 cursor-pointer"
        >
          Done (Close &amp; Clear Password)
        </button>
      </div>
    </div>
  );
};
