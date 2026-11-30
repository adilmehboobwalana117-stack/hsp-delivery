import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ImagePlus,
  Megaphone,
  PauseCircle,
  Send,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  AdBillingMethod,
  AdCampaign,
  AdPlacement,
  AppSettings,
  MenuItem,
  Restaurant,
} from '../types';
import { formatPkr } from '../data/pakistanData';
import {
  calculateAdCampaignTotalPkr,
  getAdBillingStatusLabel,
  getAdPlacementLabel,
  getAdStatusLabel,
  getRemainingDaysForCampaign,
  resolveAdvertisingConfig,
} from '../utils/advertising';
import { uploadMenuImage } from '../utils/storageUpload';

interface BusinessAdvertisingPanelProps {
  restaurant: Restaurant;
  menuItems: MenuItem[];
  campaigns: AdCampaign[];
  appSettings?: AppSettings;
  pendingPayoutBalancePkr: number;
  onCreateCampaign: (campaign: AdCampaign) => Promise<void>;
  onCancelPendingCampaign: (adId: string) => Promise<void>;
}

const DURATION_PRESETS = [1, 3, 7, 14, 30];

export function BusinessAdvertisingPanel({
  restaurant,
  menuItems,
  campaigns,
  appSettings,
  pendingPayoutBalancePkr,
  onCreateCampaign,
  onCancelPendingCampaign,
}: BusinessAdvertisingPanelProps) {
  const config = useMemo(() => resolveAdvertisingConfig(appSettings), [appSettings]);
  const storeItems = useMemo(
    () => menuItems.filter((m) => m.restaurantId === restaurant.id),
    [menuItems, restaurant.id]
  );

  const [placement, setPlacement] = useState<AdPlacement>('banner');
  const [targetMenuItemId, setTargetMenuItemId] = useState<string>(storeItems[0]?.id || '');
  const [headline, setHeadline] = useState(`${restaurant.name} — Special Featured Offer`);
  const [tagline, setTagline] = useState('Fast express delivery in Hasilpur — order fresh today.');
  const [ctaLabel, setCtaLabel] = useState('Visit Store');
  const [durationDays, setDurationDays] = useState<number>(3);
  const [billingMethod, setBillingMethod] = useState<AdBillingMethod>('payout_deduction');
  const [paymentAccountUsed, setPaymentAccountUsed] = useState<'JAZZCASH' | 'EASYPAISA' | 'BANK'>(
    'JAZZCASH'
  );
  const [paymentRef, setPaymentRef] = useState('');
  const [customBannerImage, setCustomBannerImage] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const pricing = useMemo(
    () => calculateAdCampaignTotalPkr(placement, durationDays, config),
    [placement, durationDays, config]
  );

  const selectedItem = storeItems.find((i) => i.id === targetMenuItemId);
  const effectivePreviewImage =
    customBannerImage ||
    (placement === 'product_boost' ? selectedItem?.imageUrl : undefined) ||
    restaurant.coverImage;

  const storeCampaigns = useMemo(
    () =>
      campaigns
        .filter((c) => c.restaurantId === restaurant.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [campaigns, restaurant.id]
  );

  const handleCopyAccount = (key: string, value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const downloadUrl = await uploadMenuImage(file, restaurant.id, 'banner');
      setCustomBannerImage(downloadUrl);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not upload banner image to Firebase Storage.',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!config.advertisingEnabled) {
      setFeedback({ type: 'error', text: 'In-app advertising is currently paused by Admin.' });
      return;
    }
    if (headline.trim().length < 3) {
      setFeedback({ type: 'error', text: 'Please enter an advertising headline (min 3 characters).' });
      return;
    }
    if (placement === 'product_boost' && !selectedItem) {
      setFeedback({ type: 'error', text: 'Please select a product/item to boost.' });
      return;
    }
    if (billingMethod === 'direct_transfer' && paymentRef.trim().length < 4) {
      setFeedback({
        type: 'error',
        text: 'Please transfer the fee to an official Admin account and enter the Transaction Reference (TID).',
      });
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const newCampaign: AdCampaign = {
        id: `ad-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        ownerId: restaurant.ownerId || 'owner',
        ownerEmail: restaurant.ownerEmail,
        city: restaurant.city,
        placement,
        targetMenuItemId:
          placement === 'product_boost' || (placement === 'banner' && selectedItem)
            ? selectedItem?.id
            : undefined,
        targetMenuItemName:
          placement === 'product_boost' || (placement === 'banner' && selectedItem)
            ? selectedItem?.name
            : undefined,
        headline: headline.trim().slice(0, 120),
        tagline: tagline.trim().slice(0, 240) || undefined,
        bannerImageUrl: effectivePreviewImage?.slice(0, 118000) || undefined,
        ctaLabel: ctaLabel.trim().slice(0, 40) || (placement === 'product_boost' ? 'Order Now' : 'Visit Store'),
        durationDays: pricing.durationDays,
        dailyRatePkr: pricing.dailyRatePkr,
        totalChargePkr: pricing.totalChargePkr,
        billingMethod,
        billingStatus:
          billingMethod === 'payout_deduction' ? 'pending_deduction' : 'pending_verification',
        paymentAccountUsed: billingMethod === 'direct_transfer' ? paymentAccountUsed : undefined,
        paymentRef: billingMethod === 'direct_transfer' ? paymentRef.trim().slice(0, 80) : undefined,
        status: 'pending_approval',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await onCreateCampaign(newCampaign);
      setPaymentRef('');
      setCustomBannerImage('');
      setFeedback({
        type: 'success',
        text:
          billingMethod === 'payout_deduction'
            ? `Campaign submitted for Admin approval (${formatPkr(pricing.totalChargePkr)} will be deducted from your payout balance once approved).`
            : `Campaign submitted for Admin approval with payment reference ${newCampaign.paymentRef}.`,
      });
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        text: 'Could not submit ad campaign. Please make sure you are signed in with Google.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Global Paused Notice */}
      {!config.advertisingEnabled && (
        <div className="p-4 rounded-xl bg-amber-500/12 border border-amber-500/40 text-xs font-semibold text-amber-200">
          In-app advertising submissions are currently paused by the HSP delivery Admin.
        </div>
      )}

      {/* Published Daily Rates Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(
          [
            {
              key: 'banner' as AdPlacement,
              title: 'In-App Advertising Banner',
              desc: 'Featured full-width hero carousel at top of Customer Marketplace.',
              rate: config.adBannerDailyRatePkr,
              Icon: Megaphone,
            },
            {
              key: 'top_store' as AdPlacement,
              title: 'Top Store Listing',
              desc: 'Pin your business at the very top of customer store results.',
              rate: config.adTopStoreDailyRatePkr,
              Icon: Store,
            },
            {
              key: 'product_boost' as AdPlacement,
              title: 'Product Boost',
              desc: 'Highlight a signature item in Featured Deals & top of menu.',
              rate: config.adProductBoostDailyRatePkr,
              Icon: Tag,
            },
          ] as const
        ).map(({ key, title, desc, rate, Icon }) => {
          const active = placement === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setPlacement(key)}
              className={`p-4 rounded-2xl border text-left transition-all ${
                active
                  ? 'bg-amber-500/12 border-amber-400 shadow-sm'
                  : 'bg-[#0E0E14] border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-display font-bold text-white">
                  <Icon className={`w-4 h-4 ${active ? 'text-yellow-400' : 'text-zinc-400'}`} />
                  {title}
                </span>
                <span className="font-mono-tabular text-xs font-bold text-yellow-300">
                  {formatPkr(rate)}/day
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{desc}</p>
            </button>
          );
        })}
      </div>

      {/* Main Split: Campaign Builder + Live Preview & Billing */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0E0E14] border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-display font-extrabold text-white">
                Create Promotion Campaign
              </h3>
              <p className="text-xs text-zinc-400">
                Requires Admin approval before appearing live to customers.
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-yellow-300 font-bold">
              {getAdPlacementLabel(placement)}
            </span>
          </div>

          {/* Product Selector (for Product Boost or optional Banner link) */}
          {(placement === 'product_boost' || placement === 'banner') && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-300 block">
                {placement === 'product_boost'
                  ? 'Select Product / Dish to Promote *'
                  : 'Optional Linked Product (for quick-order CTA)'}
              </label>
              <select
                value={targetMenuItemId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setTargetMenuItemId(nextId);
                  const found = storeItems.find((m) => m.id === nextId);
                  if (found && placement === 'product_boost') {
                    setHeadline(`Try ${found.name} at ${restaurant.name}`);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white focus:outline-none focus:border-amber-400"
              >
                {placement === 'banner' && <option value="">Link directly to entire store</option>}
                {storeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — {formatPkr(item.pricePkr)} ({item.category})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Headline & Tagline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-zinc-300 block">
                Promotional Headline *
              </label>
              <input
                type="text"
                maxLength={120}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g., Flat 15% Off Family Karahi Feast Tonight"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-zinc-300 block">
                Short Promo Tagline
              </label>
              <input
                type="text"
                maxLength={240}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Short offer description shown on your banner or sponsored card"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-medium text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-300 block">Button Label</label>
              <input
                type="text"
                maxLength={40}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Visit Store / Order Now"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-300 block">
                Custom Banner Photo (Optional)
              </label>
              <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-dashed border-zinc-700 hover:border-amber-400 text-xs font-bold text-zinc-300 cursor-pointer">
                <ImagePlus className="w-4 h-4 text-yellow-400" />
                <span>{customBannerImage ? 'Change Photo' : 'Upload Ad Graphic'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBannerUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Duration Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-300">Campaign Duration (Days)</label>
              <span className="text-xs font-mono-tabular text-zinc-400">
                {pricing.durationDays} day{pricing.durationDays === 1 ? '' : 's'} ×{' '}
                {formatPkr(pricing.dailyRatePkr)}/day
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {DURATION_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDurationDays(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-bold border transition-colors ${
                    durationDays === d
                      ? 'bg-amber-500 text-zinc-950 border-amber-400'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  {d}d
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={30}
                value={durationDays}
                onChange={(e) =>
                  setDurationDays(Math.min(30, Math.max(1, Number(e.target.value) || 1)))
                }
                aria-label="Custom duration in days"
                className="w-20 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-mono-tabular text-white text-center"
              />
            </div>
          </div>

          {/* Billing Method Selection */}
          <div className="space-y-3 pt-2 border-t border-zinc-800">
            <label className="text-xs font-bold text-zinc-200 block">
              How would you like to pay {formatPkr(pricing.totalChargePkr)}?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setBillingMethod('payout_deduction')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  billingMethod === 'payout_deduction'
                    ? 'bg-amber-500/12 border-amber-400'
                    : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Wallet className="w-4 h-4 text-yellow-400" />
                  Deduct from Payout Balance
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">
                  Automatically deducted in your End-of-Day settlement report. Current balance:{' '}
                  <span className="font-mono-tabular text-emerald-400 font-semibold">
                    {formatPkr(pendingPayoutBalancePkr)}
                  </span>
                </p>
              </button>

              <button
                type="button"
                onClick={() => setBillingMethod('direct_transfer')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  billingMethod === 'direct_transfer'
                    ? 'bg-amber-500/12 border-amber-400'
                    : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                  Transfer to Admin Account
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">
                  Send via JazzCash, EasyPaisa, or Bank Transfer and enter your Transaction ID.
                </p>
              </button>
            </div>

            {/* Admin Official Payment Accounts Box (for Direct Transfer) */}
            {billingMethod === 'direct_transfer' && (
              <div className="p-4 rounded-xl bg-zinc-900/90 border border-emerald-500/35 space-y-3">
                <p className="text-xs font-bold text-emerald-300">
                  Official HSP delivery Admin Payment Accounts
                </p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  {config.adPaymentInstructions}
                </p>

                <div className="grid grid-cols-1 gap-2">
                  {[
                    {
                      id: 'JAZZCASH' as const,
                      label: 'JazzCash',
                      title: config.adPaymentJazzCashName,
                      number: config.adPaymentJazzCashNumber,
                    },
                    {
                      id: 'EASYPAISA' as const,
                      label: 'EasyPaisa',
                      title: config.adPaymentEasyPaisaName,
                      number: config.adPaymentEasyPaisaNumber,
                    },
                    {
                      id: 'BANK' as const,
                      label: config.adPaymentBankName || 'Bank Account',
                      title: config.adPaymentBankAccountTitle,
                      number: config.adPaymentBankAccountNumber,
                    },
                  ]
                    .filter((acct) => acct.number.trim().length > 0)
                    .map((acct) => (
                      <div
                        key={acct.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0B0B10] border border-zinc-800"
                      >
                        <div className="text-xs">
                          <span className="font-bold text-yellow-300">{acct.label}</span>
                          {acct.title && (
                            <span className="text-zinc-400"> · {acct.title}</span>
                          )}
                          <p className="font-mono-tabular text-white font-bold mt-0.5">
                            {acct.number}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyAccount(acct.id, acct.number)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-zinc-200 hover:border-amber-400"
                        >
                          {copiedKey === acct.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-300 block">
                      Account You Paid Into
                    </label>
                    <select
                      value={paymentAccountUsed}
                      onChange={(e) =>
                        setPaymentAccountUsed(e.target.value as 'JAZZCASH' | 'EASYPAISA' | 'BANK')
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0B10] border border-zinc-700 text-xs font-semibold text-white"
                    >
                      <option value="JAZZCASH">JazzCash</option>
                      <option value="EASYPAISA">EasyPaisa</option>
                      <option value="BANK">Bank Transfer</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-300 block">
                      Transaction ID / Reference *
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="e.g., TID-90248120"
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0B10] border border-zinc-700 text-xs font-mono-tabular text-white placeholder:text-zinc-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold border ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/12 border-rose-500/40 text-rose-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              <p className="text-[11px] text-zinc-400">Total Campaign Charge</p>
              <p className="text-xl font-mono-tabular font-bold text-yellow-300">
                {formatPkr(pricing.totalChargePkr)}
              </p>
            </div>
            <button
              type="submit"
              disabled={submitting || !config.advertisingEnabled}
              className="btn-shimmer inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit Campaign for Approval'}
            </button>
          </div>
        </div>

        {/* Live Preview Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-2xl bg-[#0E0E14] border border-zinc-800 space-y-3">
            <h4 className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
              Live Customer Preview
            </h4>

            <div className="relative rounded-xl overflow-hidden border border-amber-500/35 min-h-[180px] flex items-end bg-zinc-900">
              {effectivePreviewImage && (
                <img
                  src={effectivePreviewImage}
                  alt={headline}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#07070A]/95 via-[#07070A]/55 to-transparent" />
              <div className="relative z-10 p-4 space-y-1.5 w-full">
                <p className="text-[11px] font-semibold text-amber-300">
                  Sponsored · {restaurant.name} · {getAdPlacementLabel(placement)}
                </p>
                <p className="text-base font-display font-extrabold text-white leading-snug">
                  {headline || 'Your Promotional Headline'}
                </p>
                {tagline && <p className="text-xs text-zinc-300 line-clamp-2">{tagline}</p>}
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[11px] font-mono-tabular text-zinc-400">
                    {pricing.durationDays}d campaign · {restaurant.city}
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-amber-400 text-zinc-950 text-[11px] font-extrabold">
                    {ctaLabel || 'Visit Store'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Placement Rate</span>
                <span className="font-mono-tabular text-zinc-200">
                  {formatPkr(pricing.dailyRatePkr)} / day
                </span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Duration</span>
                <span className="font-mono-tabular text-zinc-200">{pricing.durationDays} days</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Billing Method</span>
                <span className="text-zinc-200 font-semibold">
                  {billingMethod === 'payout_deduction' ? 'Payout Balance Deduction' : 'Direct Transfer'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-800 font-bold text-white">
                <span>Total Charge</span>
                <span className="font-mono-tabular text-yellow-300">
                  {formatPkr(pricing.totalChargePkr)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* My Campaigns Ledger */}
      <div className="p-5 rounded-2xl bg-[#0E0E14] border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-display font-extrabold text-white">
              My Advertising Campaigns ({storeCampaigns.length})
            </h3>
            <p className="text-xs text-zinc-400">
              Track approval status, live days remaining, and payout deductions.
            </p>
          </div>
        </div>

        {storeCampaigns.length === 0 ? (
          <p className="text-xs text-zinc-400 py-4">
            You have not submitted any advertising campaigns yet. Create your first banner or top-listing promotion above.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800">
            {storeCampaigns.map((ad) => {
              const remainingDays = getRemainingDaysForCampaign(ad);
              return (
                <div
                  key={ad.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-white">{ad.headline}</span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="text-yellow-300 font-semibold">
                        {getAdPlacementLabel(ad.placement)}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          ad.status === 'active'
                            ? 'text-emerald-400'
                            : ad.status === 'pending_approval'
                              ? 'text-amber-300'
                              : ad.status === 'paused'
                                ? 'text-zinc-300'
                                : 'text-rose-400'
                        }`}
                      >
                        {ad.status === 'active' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {ad.status === 'pending_approval' && <Clock className="w-3.5 h-3.5" />}
                        {ad.status === 'paused' && <PauseCircle className="w-3.5 h-3.5" />}
                        {ad.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                        {getAdStatusLabel(ad.status)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      <span className="font-mono-tabular text-zinc-200 font-semibold">
                        {formatPkr(ad.totalChargePkr)}
                      </span>{' '}
                      ({ad.durationDays}d × {formatPkr(ad.dailyRatePkr)}/day)
                      <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                      {getAdBillingStatusLabel(ad.billingStatus)}
                      {ad.status === 'active' && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                          <span className="font-mono-tabular text-emerald-300">
                            {remainingDays}d remaining
                          </span>
                        </>
                      )}
                    </p>
                    {ad.rejectionReason && (
                      <p className="text-xs text-rose-300">Reason: {ad.rejectionReason}</p>
                    )}
                  </div>

                  {ad.status === 'pending_approval' && (
                    <button
                      type="button"
                      onClick={() => onCancelPendingCampaign(ad.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-rose-500/40 text-xs font-bold text-rose-300 hover:bg-rose-500/15 self-start sm:self-center whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Withdraw Request
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
