import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Scale,
  ShieldCheck,
  Store,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AppSettings, CancellationPolicies } from '../types';
import { formatPkr } from '../data/pakistanData';
import { resolveCancellationPolicies, splitPolicyLines } from '../utils/policies';

export type PolicyModalTab = 'customer' | 'business' | 'rider' | 'privacy' | 'terms' | 'deletion';

const DEFAULT_TERMS_RULES = [
  'HSP delivery acts as a local ordering and delivery coordination marketplace connecting customers with independent merchants and riders.',
  'Users must be at least 13 years old (or have parental consent) to create an account or place orders.',
  'All order totals, delivery fees, and payment options (COD, JazzCash, EasyPaisa, Card) are displayed transparently in PKR before checkout.',
  'Prohibited items including illegal goods, weapons, hazardous materials, or unprescribed controlled medicines are strictly forbidden.',
  'Location access is used solely for delivery pinning, distance calculation, and live order tracking with user consent.',
  'Users may permanently delete their account and personal profile data at any time in-app or via the public Account Deletion link.',
].join('\n');

interface CancellationPolicyModalProps {
  open: boolean;
  initialTab?: PolicyModalTab;
  policies?: CancellationPolicies;
  appSettings?: AppSettings;
  whatsappNumber?: string;
  supportEmail?: string;
  signedInUserEmail?: string | null;
  onDeleteMyAccount?: () => Promise<void>;
  onClose: () => void;
}

export function CancellationPolicyModal({
  open,
  initialTab = 'customer',
  policies,
  appSettings,
  whatsappNumber = '+92 300 7741209',
  supportEmail,
  signedInUserEmail,
  onDeleteMyAccount,
  onClose,
}: CancellationPolicyModalProps) {
  const [activeTab, setActiveTab] = useState<PolicyModalTab>(initialTab);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const originUrl =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://ais-pre-jjyvyo7m4unbdm4dz4upjq-756142993760.asia-southeast1.run.app';

  const privacyPolicyUrl = `${originUrl}/privacy-policy.html`;
  const termsUrl = `${originUrl}/terms.html`;
  const deleteAccountUrl = `${originUrl}/delete-account.html`;

  const handleCopyUrl = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setDeleteConfirmText('');
      setDeleteFeedback(null);
      setDeleteError(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const resolved = resolveCancellationPolicies(policies);
  const customerLines = splitPolicyLines(resolved.customerPolicyRules);
  const businessLines = splitPolicyLines(resolved.businessPolicyRules);
  const riderLines = splitPolicyLines(resolved.riderPolicyRules || '');
  const termsLines = splitPolicyLines(appSettings?.termsOfServiceRules || DEFAULT_TERMS_RULES);
  const resolvedSupportEmail = supportEmail || appSettings?.playSupportEmail || 'adilmehboobwalana117@gmail.com';
  const legalEntityName =
    appSettings?.legalEntityName || 'HSP delivery (Hasilpur Local Delivery Services)';
  const legalBusinessAddress =
    appSettings?.legalBusinessAddress || 'Hasilpur, District Bahawalpur, Punjab, Pakistan';
  const legalJurisdiction = appSettings?.legalJurisdiction || 'Islamic Republic of Pakistan';
  const minimumAgeYears = appSettings?.minimumAgeYears ?? 13;

  const handleConfirmAccountDeletion = async () => {
    setDeleteError(null);
    setDeleteFeedback(null);
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Please type DELETE in the confirmation box to proceed.');
      return;
    }
    if (!onDeleteMyAccount) {
      setDeleteError('Account deletion handler is unavailable. Use the public deletion link or WhatsApp support.');
      return;
    }
    setDeletingAccount(true);
    try {
      await onDeleteMyAccount();
      setDeleteFeedback(
        'Your user profile and local app session have been permanently deleted and signed out.'
      );
      setDeleteConfirmText('');
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to complete deletion right now. Please contact support.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="HSP delivery Legal, Cancellation & Play Console Compliance Policies"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0E0E14] border border-amber-500/40 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-950/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 text-yellow-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-white truncate">
                Legal, Cancellation &amp; Play Store Compliance
              </h2>
              <p className="text-xs font-semibold text-zinc-400">
                HSP delivery · Terms, Privacy, Cancellation Rules &amp; Account Deletion
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-400 hover:text-white hover:border-amber-400 transition-colors"
            aria-label="Close policies"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Policy Audience Tabs */}
        <div className="px-5 pt-3 pb-2 bg-zinc-950/60 border-b border-zinc-800 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('customer')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'customer'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300 shadow-sm'
                : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-amber-400/60'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Customer Policy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('business')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'business'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300 shadow-sm'
                : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-amber-400/60'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            Business Policy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rider')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'rider'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300 shadow-sm'
                : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-amber-400/60'
            }`}
          >
            <Bike className="w-3.5 h-3.5" />
            Rider Policy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'terms'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300 shadow-sm'
                : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-amber-400/60'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'privacy'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300 shadow-sm'
                : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-amber-400/60'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Privacy &amp; Data
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('deletion')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 ${
              activeTab === 'deletion'
                ? 'bg-rose-500 text-white border-rose-300 shadow-sm'
                : 'bg-zinc-900 text-rose-300 border-rose-500/40 hover:border-rose-400'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'rider' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35">
                  <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    Identity Verification
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-yellow-400 shrink-0" />
                    CNIC + Front/Back Photo
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35">
                  <p className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
                    Activation Process
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    Admin Verification &amp; ID
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-700">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Conduct &amp; COD Rules
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <Bike className="w-4 h-4 text-amber-400 shrink-0" />
                    Strict Zero-Tampering
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
                <h3 className="text-sm font-extrabold text-yellow-300 flex items-center gap-2">
                  <Bike className="w-4 h-4" />
                  Official HSP delivery Rider Policy &amp; Code of Conduct
                </h3>
                <ul className="space-y-2.5 text-xs sm:text-sm text-zinc-200 leading-relaxed">
                  {riderLines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {activeTab === 'customer' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35">
                  <p className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
                    Before Store Accepts
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    {resolved.customerFreeCancelBeforeAccept
                      ? '100% Free Cancel'
                      : 'Requires Support'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35">
                  <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    After Confirmation
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0" />
                    {resolved.customerLateCancelFeePkr > 0
                      ? `Up to ${formatPkr(resolved.customerLateCancelFeePkr)} Fee`
                      : 'Support Approval Only'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-700">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Prepaid Refund SLA
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
                    Within {resolved.customerRefundWindowHours} Hours
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-yellow-400">
                  Customer Order Cancellation Rules
                </h3>
                <ul className="space-y-2.5">
                  {customerLines.map((line, idx) => (
                    <li
                      key={idx}
                      className="text-xs sm:text-sm font-medium text-zinc-200 leading-relaxed flex items-start gap-2.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {activeTab === 'business' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35">
                  <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    Response Time SLA
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
                    Within {resolved.businessResponseSlaMinutes} Minutes
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-700">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Monthly Allowance
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-amber-400 shrink-0" />
                    Max {resolved.businessMaxMonthlyCancellations} / Month
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35">
                  <p className="text-[11px] font-bold text-rose-300 uppercase tracking-wider">
                    Post-Accept Penalty
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    {resolved.businessCancelPenaltyPkr > 0
                      ? `${formatPkr(resolved.businessCancelPenaltyPkr)} / Order`
                      : 'Account Warning'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-yellow-400">
                  Business Owner Rejection &amp; Cancellation Policy
                </h3>
                <ul className="space-y-2.5">
                  {businessLines.map((line, idx) => (
                    <li
                      key={idx}
                      className="text-xs sm:text-sm font-medium text-zinc-200 leading-relaxed flex items-start gap-2.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-yellow-300 inline-flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-yellow-400" />
                    Public Terms of Service URL
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('terms', termsUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/40 text-[11px] font-bold text-yellow-300 hover:bg-amber-500/15"
                    >
                      {copiedKey === 'terms' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'terms' ? 'URL Copied' : 'Copy URL'}
                    </button>
                    <a
                      href="/terms.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-zinc-950 text-[11px] font-extrabold hover:bg-yellow-300"
                    >
                      Open Page
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <p className="font-mono-tabular text-xs font-semibold text-amber-200 bg-zinc-950/90 border border-amber-500/25 rounded-lg px-3 py-2 break-all select-all">
                  {termsUrl}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                  <p className="text-[10px] font-bold uppercase text-zinc-500">Legal Operator</p>
                  <p className="font-extrabold text-white mt-1">{legalEntityName}</p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                  <p className="text-[10px] font-bold uppercase text-zinc-500">Governing Law</p>
                  <p className="font-extrabold text-white mt-1">{legalJurisdiction}</p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                  <p className="text-[10px] font-bold uppercase text-zinc-500">Minimum Age</p>
                  <p className="font-extrabold text-yellow-300 mt-1 font-mono-tabular">
                    {minimumAgeYears}+ Years
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-yellow-400">
                  HSP delivery Terms of Service &amp; User Agreement
                </h3>
                <ul className="space-y-2.5">
                  {termsLines.map((line, idx) => (
                    <li
                      key={idx}
                      className="text-xs sm:text-sm font-medium text-zinc-200 leading-relaxed flex items-start gap-2.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] font-semibold text-zinc-400 pt-2 border-t border-zinc-800">
                  Operating Address: <span className="text-zinc-200">{legalBusinessAddress}</span> ·
                  Package ID: <span className="font-mono-tabular text-yellow-300">addeliverypk.com</span>
                </p>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    Public Privacy Policy URL (Google Play Ready)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('privacy', privacyPolicyUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-emerald-500/40 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/15"
                    >
                      {copiedKey === 'privacy' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'privacy' ? 'URL Copied' : 'Copy URL'}
                    </button>
                    <a
                      href="/privacy-policy.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-[11px] font-extrabold hover:bg-emerald-400"
                    >
                      Open Page
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <p className="font-mono-tabular text-xs font-semibold text-emerald-200 bg-zinc-950/90 border border-emerald-500/25 rounded-lg px-3 py-2 break-all select-all">
                  {privacyPolicyUrl}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3 text-xs sm:text-sm text-zinc-200 leading-relaxed">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-yellow-400">
                  HSP delivery Privacy &amp; Data Protection Policy
                </h3>
                <p>
                  HSP delivery collects only the information necessary to fulfill your delivery
                  orders, including your name, mobile number, delivery address, GPS pin coordinates
                  (to calculate distance charges and route riders), and order history.
                </p>
                <p>
                  <strong>Customer Privacy Protection:</strong> Customer mobile numbers are hidden
                  from store owners and shared strictly with the assigned HSP rider (for one-tap
                  delivery calls) and operations team for delivery coordination.
                </p>
                <p>
                  <strong>Delivery Photo Proof Isolation:</strong> Photos captured by riders at
                  drop-off are stored in an Admin-only verification record and are never visible to
                  customers, other riders, or business owners.
                </p>
                <p>
                  <strong>Location Data:</strong> Precise location is requested only when pinning a
                  delivery address, registering a store location, or tracking an active delivery
                  after rider pickup. We never sell personal data or use third-party ad trackers.
                </p>
                <p>
                  <strong>Support &amp; Data Deletion Requests:</strong> For refunds, cancellations,
                  or account/data deletion requests, contact HSP Support on WhatsApp at{' '}
                  <span className="font-mono-tabular font-bold text-yellow-300">
                    {whatsappNumber}
                  </span>{' '}
                  or email <span className="font-bold text-yellow-300">{resolvedSupportEmail}</span>.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'deletion' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-300 inline-flex items-center gap-1.5">
                    <Trash2 className="w-4 h-4 text-rose-400" />
                    Public Account Deletion URL (Google Play Data Safety Required)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('deletion', deleteAccountUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-rose-500/40 text-[11px] font-bold text-rose-300 hover:bg-rose-500/15"
                    >
                      {copiedKey === 'deletion' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'deletion' ? 'URL Copied' : 'Copy URL'}
                    </button>
                    <a
                      href="/delete-account.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 text-white text-[11px] font-extrabold hover:bg-rose-400"
                    >
                      Open Page
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <p className="font-mono-tabular text-xs font-semibold text-rose-200 bg-zinc-950/90 border border-rose-500/25 rounded-lg px-3 py-2 break-all select-all">
                  {deleteAccountUrl}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3 text-xs text-zinc-200 leading-relaxed">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                  In-App Account &amp; Personal Data Deletion
                </h3>
                <p>
                  In compliance with Google Play Data Safety rules, you can permanently delete your
                  HSP delivery profile record and clear your local session directly below. Completed
                  order tax/accounting receipts required for merchant settlement may be retained in
                  anonymized form for up to 90 days.
                </p>

                {signedInUserEmail ? (
                  <div className="p-3.5 rounded-xl bg-zinc-900 border border-rose-500/35 space-y-3">
                    <p className="text-xs font-bold text-white">
                      Signed-in Account:{' '}
                      <span className="font-mono-tabular text-yellow-300">{signedInUserEmail}</span>
                    </p>
                    <div>
                      <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                        Type <span className="text-rose-300 font-mono-tabular">DELETE</span> to permanently remove your profile and sign out:
                      </label>
                      <input
                        type="text"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        placeholder="Type DELETE"
                        className="w-full px-3 py-2 text-xs font-mono-tabular font-bold rounded-xl bg-zinc-950 border border-zinc-700 text-white focus:outline-none focus:border-rose-400"
                      />
                    </div>
                    {deleteError && (
                      <p className="text-xs font-bold text-rose-300">{deleteError}</p>
                    )}
                    {deleteFeedback && (
                      <p className="text-xs font-bold text-emerald-300">{deleteFeedback}</p>
                    )}
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={handleConfirmAccountDeletion}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {deletingAccount ? 'Deleting Account Data...' : 'Permanently Delete My Account'}
                    </button>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                    <p className="font-bold text-zinc-200">
                      Not signed in with Google on this device.
                    </p>
                    <p className="text-zinc-400">
                      Sign in first to delete your profile instantly in-app, or email{' '}
                      <span className="text-yellow-300 font-bold">{resolvedSupportEmail}</span> /
                      WhatsApp <span className="font-mono-tabular text-yellow-300">{whatsappNumber}</span>{' '}
                      to request deletion within 48 hours.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/90 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-zinc-400 font-semibold">
            Questions? WhatsApp Support:{' '}
            <span className="font-mono-tabular text-yellow-300 font-bold">{whatsappNumber}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 font-extrabold text-xs hover:brightness-105 transition-all"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
