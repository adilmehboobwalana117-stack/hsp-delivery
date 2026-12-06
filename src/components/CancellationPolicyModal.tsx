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
  Languages,
  Scale,
  ShieldCheck,
  Store,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AppSettings, CancellationPolicies, PolicyLanguage } from '../types';
import { formatPkr } from '../data/pakistanData';
import {
  DEFAULT_TERMS_RULES_EN,
  DEFAULT_TERMS_RULES_UR,
  getStoredPolicyLanguage,
  resolveCancellationPolicies,
  setStoredPolicyLanguage,
  splitPolicyLines,
} from '../utils/policies';

export type PolicyModalTab = 'customer' | 'business' | 'rider' | 'privacy' | 'terms' | 'deletion';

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

const URDU_FONT_CLASS =
  "text-right leading-[2.1] font-['Noto_Nastaliq_Urdu','Jameel_Noori_Nastaleeq','Segoe_UI',Tahoma,sans-serif]";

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
  const [lang, setLang] = useState<PolicyLanguage>(() => getStoredPolicyLanguage());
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

  const handleSelectLang = (next: PolicyLanguage) => {
    setLang(next);
    setStoredPolicyLanguage(next);
  };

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

  const showEn = lang === 'en' || lang === 'both';
  const showUr = lang === 'ur' || lang === 'both';

  const resolved = resolveCancellationPolicies(policies);
  const customerLinesEn = splitPolicyLines(resolved.customerPolicyRules);
  const customerLinesUr = splitPolicyLines(resolved.customerPolicyRulesUr || '');
  const businessLinesEn = splitPolicyLines(resolved.businessPolicyRules);
  const businessLinesUr = splitPolicyLines(resolved.businessPolicyRulesUr || '');
  const riderLinesEn = splitPolicyLines(resolved.riderPolicyRules || '');
  const riderLinesUr = splitPolicyLines(resolved.riderPolicyRulesUr || '');
  const termsLinesEn = splitPolicyLines(appSettings?.termsOfServiceRules || DEFAULT_TERMS_RULES_EN);
  const termsLinesUr = splitPolicyLines(
    appSettings?.termsOfServiceRulesUr || DEFAULT_TERMS_RULES_UR
  );
  const resolvedSupportEmail =
    supportEmail || appSettings?.playSupportEmail || 'adilmehboobwalana117@gmail.com';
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
      setDeleteError(
        showUr && !showEn
          ? 'تصدیق کے لیے باکس میں DELETE لکھیں۔'
          : 'Please type DELETE in the confirmation box to proceed.'
      );
      return;
    }
    if (!onDeleteMyAccount) {
      setDeleteError(
        'Account deletion handler is unavailable. Use the public deletion link or WhatsApp support.'
      );
      return;
    }
    setDeletingAccount(true);
    try {
      await onDeleteMyAccount();
      setDeleteFeedback(
        'Your user profile and local app session have been permanently deleted and signed out. / آپ کا پروفائل اور سیشن مستقل طور پر ختم کر دیا گیا ہے۔'
      );
      setDeleteConfirmText('');
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Unable to complete deletion right now. Please contact support.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="HSP delivery Legal, Cancellation & Play Console Compliance Policies"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-[#061229] border border-[#d4af37]/45 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#d4af37]/25 bg-[#040d21] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-yellow-400/15 border border-[#d4af37]/40 text-yellow-300 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-white truncate">
                {showEn && showUr
                  ? 'Policies & Legal Terms · پالیسیاں اور شرائط'
                  : showUr
                    ? 'پالیسیاں، شرائطِ استعمال اور پرائیویسی'
                    : 'Legal, Cancellation & Play Store Compliance'}
              </h2>
              <p className="text-xs font-semibold text-[#fde68a]/85 truncate">
                HSP delivery · English &amp; اردو
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Language Switcher: English | اردو | Both */}
            <div
              className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[#081a3d] border border-[#d4af37]/35"
              role="group"
              aria-label="Policy Language Switcher"
            >
              <Languages className="w-3.5 h-3.5 text-yellow-400 mx-1.5 hidden sm:block" />
              {(
                [
                  { id: 'en', label: 'English' },
                  { id: 'ur', label: 'اردو' },
                  { id: 'both', label: 'Both' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectLang(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    lang === opt.id
                      ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 shadow-sm'
                      : 'text-[#fde68a] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#081a3d] border border-[#d4af37]/30 text-yellow-200 hover:text-white hover:border-yellow-400 transition-colors cursor-pointer"
              aria-label="Close policies"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Policy Audience Tabs */}
        <div className="px-5 py-2.5 bg-[#071633] border-b border-[#d4af37]/20 flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'customer', en: 'Customer Policy', ur: 'کسٹمر پالیسی', icon: UserCheck },
              { id: 'business', en: 'Store Policy', ur: 'دکاندار پالیسی', icon: Store },
              { id: 'rider', en: 'Rider Policy', ur: 'رائیڈر پالیسی', icon: Bike },
              { id: 'terms', en: 'Terms', ur: 'شرائط', icon: Scale },
              { id: 'privacy', en: 'Privacy', ur: 'پرائیویسی', icon: ShieldCheck },
              { id: 'deletion', en: 'Delete Account', ur: 'اکاؤنٹ ڈیلیٹ', icon: Trash2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 shadow-sm'
                    : 'bg-[#0a1d44] text-yellow-100 border-[#d4af37]/25 hover:border-yellow-400/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'ur' ? tab.ur : lang === 'both' ? `${tab.en} / ${tab.ur}` : tab.en}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* RIDER POLICY */}
          {activeTab === 'rider' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'شناختی تصدیق' : 'Identity & Selfie KYC'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-yellow-400 shrink-0" />
                    {lang === 'ur' ? 'CNIC + لائیو سیلفی' : 'CNIC + Live Selfie'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'دکان پر تصدیق' : 'Store Handover Card'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-yellow-400 shrink-0" />
                    {lang === 'ur' ? 'آفیشل HSP کارڈ لازمی' : 'Show Official HSP Card'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'نظم و ضبط اور COD' : 'Conduct & COD Rules'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <Bike className="w-4 h-4 text-yellow-400 shrink-0" />
                    {lang === 'ur' ? 'مکمل امانت داری' : 'Strict Zero-Tampering'}
                  </p>
                </div>
              </div>

              {showEn && (
                <div className="p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/30 space-y-3">
                  <h3 className="text-sm font-extrabold text-yellow-300 flex items-center gap-2">
                    <Bike className="w-4 h-4" />
                    Official HSP delivery Rider Policy &amp; Code of Conduct (English)
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-white leading-relaxed">
                    {riderLinesEn.map((line, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {showUr && (
                <div
                  dir="rtl"
                  className={`p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/35 space-y-3 ${URDU_FONT_CLASS}`}
                >
                  <h3 className="text-base font-bold text-yellow-300">
                    HSP delivery آفیشل رائیڈر پالیسی اور ضابطہ اخلاق (اردو)
                  </h3>
                  <ul className="space-y-3 text-sm sm:text-base text-white">
                    {riderLinesUr.map((line, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-yellow-400 shrink-0 mt-2" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {/* CUSTOMER POLICY */}
          {activeTab === 'customer' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'دکان کے قبول کرنے سے پہلے' : 'Before Store Accepts'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-yellow-400 shrink-0" />
                    {resolved.customerFreeCancelBeforeAccept
                      ? lang === 'ur'
                        ? '100% مفت کینسلیشن'
                        : '100% Free Cancel'
                      : lang === 'ur'
                        ? 'سپورٹ سے رابطہ'
                        : 'Requires Support'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'قبولیت کے بعد' : 'After Confirmation'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5 tabular-nums">
                    <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0" />
                    {resolved.customerLateCancelFeePkr > 0
                      ? lang === 'ur'
                        ? `زیادہ سے زیادہ ${formatPkr(resolved.customerLateCancelFeePkr)} فیس`
                        : `Up to ${formatPkr(resolved.customerLateCancelFeePkr)} Fee`
                      : lang === 'ur'
                        ? 'صرف سپورٹ منظوری'
                        : 'Support Approval Only'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'آن لائن ریفنڈ مدت' : 'Prepaid Refund SLA'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
                    {lang === 'ur'
                      ? `${resolved.customerRefundWindowHours} گھنٹوں کے اندر`
                      : `Within ${resolved.customerRefundWindowHours} Hours`}
                  </p>
                </div>
              </div>

              {showEn && (
                <div className="p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/30 space-y-3">
                  <h3 className="text-sm font-extrabold text-yellow-300">
                    Customer Order Cancellation &amp; Refund Policy (English)
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-white leading-relaxed">
                    {customerLinesEn.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 mt-2 shrink-0" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {showUr && (
                <div
                  dir="rtl"
                  className={`p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/35 space-y-3 ${URDU_FONT_CLASS}`}
                >
                  <h3 className="text-base font-bold text-yellow-300">
                    کسٹمر آرڈر کینسلیشن اور ریفنڈ پالیسی (اردو)
                  </h3>
                  <ul className="space-y-3 text-sm sm:text-base text-white">
                    {customerLinesUr.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-2 h-2 rounded-full bg-yellow-400 mt-3 shrink-0" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {/* BUSINESS OWNER POLICY */}
          {activeTab === 'business' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'جواب دینے کا وقت' : 'Response Time SLA'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
                    {lang === 'ur'
                      ? `${resolved.businessResponseSlaMinutes} منٹ کے اندر`
                      : `Within ${resolved.businessResponseSlaMinutes} Minutes`}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'ماہانہ کینسلیشن حد' : 'Monthly Allowance'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5 tabular-nums">
                    <Store className="w-4 h-4 text-yellow-400 shrink-0" />
                    {lang === 'ur'
                      ? `زیادہ سے زیادہ ${resolved.businessMaxMonthlyCancellations} / ماہ`
                      : `Max ${resolved.businessMaxMonthlyCancellations} / Month`}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35">
                  <p className="text-[11px] font-bold text-yellow-300">
                    {lang === 'ur' ? 'قبولیت کے بعد پینلٹی' : 'Post-Accept Penalty'}
                  </p>
                  <p className="text-sm font-extrabold text-white mt-1 flex items-center gap-1.5 tabular-nums">
                    <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0" />
                    {resolved.businessCancelPenaltyPkr > 0
                      ? `${formatPkr(resolved.businessCancelPenaltyPkr)} / Order`
                      : lang === 'ur'
                        ? 'اکاؤنٹ وارننگ'
                        : 'Account Warning'}
                  </p>
                </div>
              </div>

              {showEn && (
                <div className="p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/30 space-y-3">
                  <h3 className="text-sm font-extrabold text-yellow-300">
                    Store Owner Order, Handover &amp; Cancellation Policy (English)
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-white leading-relaxed">
                    {businessLinesEn.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 mt-2 shrink-0" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {showUr && (
                <div
                  dir="rtl"
                  className={`p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/35 space-y-3 ${URDU_FONT_CLASS}`}
                >
                  <h3 className="text-base font-bold text-yellow-300">
                    دکاندار آرڈر، رائیڈر کارڈ چیک اور کینسلیشن پالیسی (اردو)
                  </h3>
                  <ul className="space-y-3 text-sm sm:text-base text-white">
                    {businessLinesUr.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-2 h-2 rounded-full bg-yellow-400 mt-3 shrink-0" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {/* TERMS OF SERVICE */}
          {activeTab === 'terms' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-yellow-300 inline-flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-yellow-400" />
                    Public Terms of Service URL · عوامی شرائط کا لنک
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('terms', termsUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#061229] border border-[#d4af37]/40 text-xs font-bold text-yellow-300 hover:bg-yellow-400/15 cursor-pointer"
                    >
                      {copiedKey === 'terms' ? (
                        <Check className="w-3.5 h-3.5 text-yellow-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'terms' ? 'Copied' : 'Copy URL'}
                    </button>
                    <a
                      href="/terms.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-400 text-zinc-950 text-xs font-extrabold hover:bg-yellow-300"
                    >
                      Open Page
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <p className="font-mono text-xs text-yellow-200 bg-[#040d21] border border-[#d4af37]/25 rounded-lg px-3 py-2 break-all select-all">
                  {termsUrl}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#081734] border border-[#d4af37]/25">
                  <p className="text-[11px] font-bold text-yellow-300/80">Legal Operator</p>
                  <p className="font-extrabold text-white mt-1">{legalEntityName}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#081734] border border-[#d4af37]/25">
                  <p className="text-[11px] font-bold text-yellow-300/80">Governing Law</p>
                  <p className="font-extrabold text-white mt-1">{legalJurisdiction}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#081734] border border-[#d4af37]/25">
                  <p className="text-[11px] font-bold text-yellow-300/80">Minimum Age</p>
                  <p className="font-extrabold text-yellow-300 mt-1 tabular-nums">
                    {minimumAgeYears}+ Years
                  </p>
                </div>
              </div>

              {showEn && (
                <div className="p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/30 space-y-3">
                  <h3 className="text-sm font-extrabold text-yellow-300">
                    HSP delivery Terms of Service &amp; User Agreement (English)
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-white leading-relaxed">
                    {termsLinesEn.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 mt-2 shrink-0" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-[#fde68a]/85 pt-2 border-t border-[#d4af37]/20">
                    Operating Address: <span className="text-white font-semibold">{legalBusinessAddress}</span> · Package ID: <span className="font-mono text-yellow-300">addeliverypk.com</span>
                  </p>
                </div>
              )}

              {showUr && (
                <div
                  dir="rtl"
                  className={`p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/35 space-y-3 ${URDU_FONT_CLASS}`}
                >
                  <h3 className="text-base font-bold text-yellow-300">
                    HSP delivery شرائطِ استعمال اور صارف معاہدہ (اردو)
                  </h3>
                  <ul className="space-y-3 text-sm sm:text-base text-white">
                    {termsLinesUr.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-2 h-2 rounded-full bg-yellow-400 mt-3 shrink-0" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* PRIVACY & DATA */}
          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-yellow-300 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-yellow-400" />
                    Public Privacy Policy URL · عوامی پرائیویسی پالیسی لنک
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('privacy', privacyPolicyUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#061229] border border-[#d4af37]/40 text-xs font-bold text-yellow-300 hover:bg-yellow-400/15 cursor-pointer"
                    >
                      {copiedKey === 'privacy' ? (
                        <Check className="w-3.5 h-3.5 text-yellow-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'privacy' ? 'Copied' : 'Copy URL'}
                    </button>
                    <a
                      href="/privacy-policy.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-400 text-zinc-950 text-xs font-extrabold hover:bg-yellow-300"
                    >
                      Open Page
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <p className="font-mono text-xs text-yellow-200 bg-[#040d21] border border-[#d4af37]/25 rounded-lg px-3 py-2 break-all select-all">
                  {privacyPolicyUrl}
                </p>
              </div>

              {showEn && (
                <div className="p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/30 space-y-3 text-xs sm:text-sm text-white leading-relaxed">
                  <h3 className="text-sm font-extrabold text-yellow-300">
                    HSP delivery Privacy &amp; Data Protection Policy (English)
                  </h3>
                  <p>
                    HSP delivery collects only the information necessary to fulfill your delivery orders, including your name, mobile number, delivery address, GPS pin coordinates, and order history.
                  </p>
                  <p>
                    <strong className="text-yellow-300">Customer Privacy Protection:</strong> Customer mobile numbers are hidden from store owners and shared strictly with the assigned HSP rider and operations team for delivery coordination.
                  </p>
                  <p>
                    <strong className="text-yellow-300">Rider Photo &amp; Card Security:</strong> Rider selfie photos are displayed on the official HSP Rider ID Card (for store handover checks) and to customers on Live Tracking. Downloading the Rider ID Card and viewing drop-off delivery proofs are strictly Admin-only.
                  </p>
                  <p>
                    <strong className="text-yellow-300">Location &amp; Zero Ad Tracking:</strong> Precise GPS location is requested only for pinning addresses, store locations, or active delivery tracking. We never sell personal data.
                  </p>
                  <p>
                    <strong className="text-yellow-300">Support &amp; Data Deletion:</strong> Contact WhatsApp{' '}
                    <span className="font-mono font-bold text-yellow-300">{whatsappNumber}</span> or email{' '}
                    <span className="font-bold text-yellow-300">{resolvedSupportEmail}</span>.
                  </p>
                </div>
              )}

              {showUr && (
                <div
                  dir="rtl"
                  className={`p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/35 space-y-3 text-sm sm:text-base text-white ${URDU_FONT_CLASS}`}
                >
                  <h3 className="text-base font-bold text-yellow-300">
                    HSP delivery پرائیویسی اور ڈیٹا تحفظ پالیسی (اردو)
                  </h3>
                  <p>
                    HSP delivery صرف وہی بنیادی معلومات حاصل کرتا ہے جو آپ کے آرڈر کو مکمل کرنے کے لیے ضروری ہوں، جیسے آپ کا نام، موبائل نمبر، ڈیلیوری پتہ، GPS پن لوکیشن اور آرڈر ہسٹری۔
                  </p>
                  <p>
                    <strong className="text-yellow-300">کسٹمر پرائیویسی کا تحفظ:</strong> کسٹمر کا موبائل نمبر دکانداروں سے خفیہ رکھا جاتا ہے اور صرف مقرر کردہ HSP رائیڈر اور آپریشنز ٹیم کو ڈیلیوری رابطے کے لیے دکھایا جاتا ہے۔
                  </p>
                  <p>
                    <strong className="text-yellow-300">رائیڈر تصویر اور کارڈ سکیورٹی:</strong> رائیڈر کی سیلفی تصویر آفیشل HSP رائیڈر کارڈ (دکان پر حوالگی کی تصدیق کے لیے) اور لائیو ٹریکنگ پر کسٹمر کو دکھائی جاتی ہے۔ رائیڈر کارڈ ڈاؤن لوڈ اور ڈیلیوری پروف فوٹو صرف ایڈمن کے لیے محدود ہیں۔
                  </p>
                  <p>
                    <strong className="text-yellow-300">لوکیشن اور ڈیٹا فروخت نہ کرنے کی ضمانت:</strong> GPS لوکیشن صرف پتہ پن کرنے اور فعال آرڈر کی ٹریکنگ کے لیے استعمال ہوتی ہے۔ ہم آپ کا ذاتی ڈیٹا کبھی فروخت نہیں کرتے۔
                  </p>
                  <p>
                    <strong className="text-yellow-300">سپورٹ اور ڈیٹا ڈیلیشن:</strong> واٹس ایپ{' '}
                    <span dir="ltr" className="font-mono font-bold text-yellow-300">{whatsappNumber}</span> یا ای میل{' '}
                    <span dir="ltr" className="font-bold text-yellow-300">{resolvedSupportEmail}</span> پر رابطہ کریں۔
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ACCOUNT DELETION */}
          {activeTab === 'deletion' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0a1d44] border border-[#d4af37]/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-yellow-300 inline-flex items-center gap-1.5">
                    <Trash2 className="w-4 h-4 text-yellow-400" />
                    Public Account Deletion URL · اکاؤنٹ ڈیلیشن لنک
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('deletion', deleteAccountUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#061229] border border-[#d4af37]/40 text-xs font-bold text-yellow-300 hover:bg-yellow-400/15 cursor-pointer"
                    >
                      {copiedKey === 'deletion' ? (
                        <Check className="w-3.5 h-3.5 text-yellow-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'deletion' ? 'Copied' : 'Copy URL'}
                    </button>
                    <a
                      href="/delete-account.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-400 text-zinc-950 text-xs font-extrabold hover:bg-yellow-300"
                    >
                      Open Page
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <p className="font-mono text-xs text-yellow-200 bg-[#040d21] border border-[#d4af37]/25 rounded-lg px-3 py-2 break-all select-all">
                  {deleteAccountUrl}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#081734] border border-[#d4af37]/30 space-y-3 text-xs sm:text-sm text-white leading-relaxed">
                {showEn && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-extrabold text-yellow-300">
                      In-App Account &amp; Personal Data Deletion (English)
                    </h3>
                    <p>
                      You can permanently delete your HSP delivery profile record and clear your local session below. Completed accounting receipts required for merchant settlement may be retained in anonymized form for up to 90 days.
                    </p>
                  </div>
                )}

                {showUr && (
                  <div
                    dir="rtl"
                    className={`space-y-2 ${showEn ? 'pt-3 border-t border-[#d4af37]/20' : ''} ${URDU_FONT_CLASS}`}
                  >
                    <h3 className="text-base font-bold text-yellow-300">
                      ایپ کے اندر سے اکاؤنٹ اور ذاتی ڈیٹا ختم کریں (اردو)
                    </h3>
                    <p>
                      آپ نیچے دیے گئے فارم سے اپنا HSP delivery پروفائل اور لوکل سیشن مستقل طور پر ختم کر سکتے ہیں۔ دکانداروں کے حساب کتاب کی قانونی رسیدیں زیادہ سے زیادہ 90 دن تک محفوظ رہ سکتی ہیں۔
                    </p>
                  </div>
                )}

                {signedInUserEmail ? (
                  <div className="p-3.5 rounded-xl bg-[#040d21] border border-[#d4af37]/35 space-y-3">
                    <p className="text-xs font-bold text-white">
                      Signed-in Account:{' '}
                      <span className="font-mono text-yellow-300">{signedInUserEmail}</span>
                    </p>
                    <div>
                      <label className="block text-xs font-bold text-[#fde68a] mb-1.5">
                        Type <span className="text-yellow-300 font-mono">DELETE</span> to permanently remove your profile and sign out:
                      </label>
                      <input
                        type="text"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        placeholder="Type DELETE"
                        className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl bg-[#081734] border border-[#d4af37]/40 text-white focus:outline-none focus:border-yellow-400"
                      />
                    </div>
                    {deleteError && <p className="text-xs font-bold text-yellow-300">{deleteError}</p>}
                    {deleteFeedback && (
                      <p className="text-xs font-bold text-yellow-200">{deleteFeedback}</p>
                    )}
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={handleConfirmAccountDeletion}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-xs font-extrabold disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {deletingAccount ? 'Deleting Account Data...' : 'Permanently Delete My Account'}
                    </button>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#040d21] border border-[#d4af37]/25 space-y-1.5">
                    <p className="font-bold text-white">
                      Not signed in with Google on this device.
                    </p>
                    <p className="text-[#fde68a]/90">
                      Sign in first to delete your profile instantly in-app, or email{' '}
                      <span className="text-yellow-300 font-bold">{resolvedSupportEmail}</span> / WhatsApp{' '}
                      <span className="font-mono text-yellow-300">{whatsappNumber}</span> to request deletion within 48 hours.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#d4af37]/25 bg-[#040d21] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#fde68a] font-semibold">
            WhatsApp Support / واٹس ایپ سپورٹ:{' '}
            <span className="font-mono text-yellow-300 font-bold">{whatsappNumber}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 font-extrabold text-xs hover:brightness-105 transition-all cursor-pointer"
          >
            {lang === 'ur' ? 'سمجھ آ گیا' : 'Got It'}
          </button>
        </div>
      </div>
    </div>
  );
}
