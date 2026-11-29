import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  Search,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  AdBillingMethod,
  AdCampaign,
  AdCampaignStatus,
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

interface AdminAdvertisingControlPanelProps {
  appSettings: AppSettings;
  campaigns: AdCampaign[];
  restaurants: Restaurant[];
  menuItems: MenuItem[];
  adminEmail?: string;
  onUpdateAppSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onCreateAdCampaign: (campaign: AdCampaign) => Promise<void>;
  onUpdateAdCampaign: (adId: string, patch: Partial<AdCampaign>) => Promise<void>;
  onDeleteAdCampaign: (adId: string) => Promise<void>;
}

export function AdminAdvertisingControlPanel({
  appSettings,
  campaigns,
  restaurants,
  menuItems,
  adminEmail = 'adilmehboobwalana117@gmail.com',
  onUpdateAppSettings,
  onCreateAdCampaign,
  onUpdateAdCampaign,
  onDeleteAdCampaign,
}: AdminAdvertisingControlPanelProps) {
  const resolved = useMemo(() => resolveAdvertisingConfig(appSettings), [appSettings]);

  // Pricing & Global Toggle State
  const [advertisingEnabled, setAdvertisingEnabled] = useState(resolved.advertisingEnabled);
  const [bannerRate, setBannerRate] = useState(String(resolved.adBannerDailyRatePkr));
  const [topStoreRate, setTopStoreRate] = useState(String(resolved.adTopStoreDailyRatePkr));
  const [productBoostRate, setProductBoostRate] = useState(
    String(resolved.adProductBoostDailyRatePkr)
  );
  const [maxBannerAds, setMaxBannerAds] = useState(String(resolved.maxActiveBannerAds));
  const [savingRates, setSavingRates] = useState(false);
  const [ratesSavedMsg, setRatesSavedMsg] = useState('');

  // Admin Payment Receiving Account Numbers State
  const [jazzCashName, setJazzCashName] = useState(resolved.adPaymentJazzCashName);
  const [jazzCashNumber, setJazzCashNumber] = useState(resolved.adPaymentJazzCashNumber);
  const [easyPaisaName, setEasyPaisaName] = useState(resolved.adPaymentEasyPaisaName);
  const [easyPaisaNumber, setEasyPaisaNumber] = useState(resolved.adPaymentEasyPaisaNumber);
  const [bankName, setBankName] = useState(resolved.adPaymentBankName);
  const [bankAccountTitle, setBankAccountTitle] = useState(resolved.adPaymentBankAccountTitle);
  const [bankAccountNumber, setBankAccountNumber] = useState(resolved.adPaymentBankAccountNumber);
  const [paymentInstructions, setPaymentInstructions] = useState(resolved.adPaymentInstructions);
  const [savingAccounts, setSavingAccounts] = useState(false);
  const [accountsSavedMsg, setAccountsSavedMsg] = useState('');

  // Campaign Queue Filters & Reject/Create State
  const [statusFilter, setStatusFilter] = useState<'ALL' | AdCampaignStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newStoreId, setNewStoreId] = useState(restaurants[0]?.id || '');
  const [newPlacement, setNewPlacement] = useState<AdPlacement>('banner');
  const [newItemId, setNewItemId] = useState('');
  const [newHeadline, setNewHeadline] = useState('');
  const [newTagline, setNewTagline] = useState('');
  const [newDays, setNewDays] = useState(7);
  const [newBillingMethod, setNewBillingMethod] = useState<AdBillingMethod>('payout_deduction');
  const [newCustomCharge, setNewCustomCharge] = useState('');
  const [creatingAd, setCreatingAd] = useState(false);

  useEffect(() => {
    setAdvertisingEnabled(resolved.advertisingEnabled);
    setBannerRate(String(resolved.adBannerDailyRatePkr));
    setTopStoreRate(String(resolved.adTopStoreDailyRatePkr));
    setProductBoostRate(String(resolved.adProductBoostDailyRatePkr));
    setMaxBannerAds(String(resolved.maxActiveBannerAds));
    setJazzCashName(resolved.adPaymentJazzCashName);
    setJazzCashNumber(resolved.adPaymentJazzCashNumber);
    setEasyPaisaName(resolved.adPaymentEasyPaisaName);
    setEasyPaisaNumber(resolved.adPaymentEasyPaisaNumber);
    setBankName(resolved.adPaymentBankName);
    setBankAccountTitle(resolved.adPaymentBankAccountTitle);
    setBankAccountNumber(resolved.adPaymentBankAccountNumber);
    setPaymentInstructions(resolved.adPaymentInstructions);
  }, [resolved]);

  const kpis = useMemo(() => {
    const pendingCount = campaigns.filter((c) => c.status === 'pending_approval').length;
    const activeCount = campaigns.filter((c) => c.status === 'active').length;
    const totalRevenue = campaigns
      .filter((c) => c.billingStatus === 'deducted_from_payout' || c.billingStatus === 'paid_direct')
      .reduce((s, c) => s + c.totalChargePkr, 0);
    const pendingDeductions = campaigns
      .filter(
        (c) =>
          c.billingMethod === 'payout_deduction' &&
          c.billingStatus === 'pending_deduction' &&
          (c.status === 'active' || c.status === 'paused' || c.status === 'completed')
      )
      .reduce((s, c) => s + c.totalChargePkr, 0);
    return { pendingCount, activeCount, totalRevenue, pendingDeductions };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...campaigns]
      .sort((a, b) => {
        if (a.status === 'pending_approval' && b.status !== 'pending_approval') return -1;
        if (b.status === 'pending_approval' && a.status !== 'pending_approval') return 1;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .filter((c) => {
        if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
        if (!q) return true;
        return (
          c.restaurantName.toLowerCase().includes(q) ||
          c.headline.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          (c.paymentRef || '').toLowerCase().includes(q)
        );
      });
  }, [campaigns, statusFilter, searchQuery]);

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRates(true);
    setRatesSavedMsg('');
    try {
      await onUpdateAppSettings({
        advertisingEnabled,
        adBannerDailyRatePkr: Math.max(0, Math.min(100000, Math.round(Number(bannerRate) || 0))),
        adTopStoreDailyRatePkr: Math.max(0, Math.min(100000, Math.round(Number(topStoreRate) || 0))),
        adProductBoostDailyRatePkr: Math.max(
          0,
          Math.min(100000, Math.round(Number(productBoostRate) || 0))
        ),
        maxActiveBannerAds: Math.max(1, Math.min(12, Math.round(Number(maxBannerAds) || 5))),
      });
      setRatesSavedMsg('Advertising rates & global toggle saved live.');
      window.setTimeout(() => setRatesSavedMsg(''), 3000);
    } finally {
      setSavingRates(false);
    }
  };

  const handleSavePaymentAccounts = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccounts(true);
    setAccountsSavedMsg('');
    try {
      await onUpdateAppSettings({
        adPaymentJazzCashName: jazzCashName.trim().slice(0, 100),
        adPaymentJazzCashNumber: jazzCashNumber.trim().slice(0, 40),
        adPaymentEasyPaisaName: easyPaisaName.trim().slice(0, 100),
        adPaymentEasyPaisaNumber: easyPaisaNumber.trim().slice(0, 40),
        adPaymentBankName: bankName.trim().slice(0, 100),
        adPaymentBankAccountTitle: bankAccountTitle.trim().slice(0, 120),
        adPaymentBankAccountNumber: bankAccountNumber.trim().slice(0, 80),
        adPaymentInstructions: paymentInstructions.trim().slice(0, 500),
      });
      setAccountsSavedMsg('Admin payment account numbers saved and published to Business Owners.');
      window.setTimeout(() => setAccountsSavedMsg(''), 3500);
    } finally {
      setSavingAccounts(false);
    }
  };

  const handleApproveCampaign = async (ad: AdCampaign) => {
    const now = new Date();
    const ends = new Date(now.getTime() + ad.durationDays * 24 * 60 * 60 * 1000);
    await onUpdateAdCampaign(ad.id, {
      status: 'active',
      startsAt: now.toISOString(),
      endsAt: ends.toISOString(),
      approvedByEmail: adminEmail,
      billingStatus:
        ad.billingMethod === 'direct_transfer' ? 'paid_direct' : 'pending_deduction',
      rejectionReason: undefined,
      updatedAt: now.toISOString(),
    });
  };

  const handleRejectCampaign = async (adId: string) => {
    const reason = rejectReason.trim() || 'Campaign declined by Admin.';
    await onUpdateAdCampaign(adId, {
      status: 'rejected',
      rejectionReason: reason.slice(0, 300),
      updatedAt: new Date().toISOString(),
    });
    setRejectingId(null);
    setRejectReason('');
  };

  const handleTogglePause = async (ad: AdCampaign) => {
    const nextStatus: AdCampaignStatus = ad.status === 'active' ? 'paused' : 'active';
    await onUpdateAdCampaign(ad.id, {
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAdminCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const store = restaurants.find((r) => r.id === newStoreId);
    if (!store || newHeadline.trim().length < 2) return;
    setCreatingAd(true);
    try {
      const autoPricing = calculateAdCampaignTotalPkr(newPlacement, newDays, resolved);
      const totalChargePkr =
        newCustomCharge.trim() !== ''
          ? Math.max(0, Math.round(Number(newCustomCharge) || 0))
          : autoPricing.totalChargePkr;
      const now = new Date();
      const ends = new Date(now.getTime() + autoPricing.durationDays * 24 * 60 * 60 * 1000);
      const matchedItem = menuItems.find((m) => m.id === newItemId);

      const campaign: AdCampaign = {
        id: `ad-admin-${Date.now()}`,
        restaurantId: store.id,
        restaurantName: store.name,
        ownerId: store.ownerId || 'admin-assigned',
        ownerEmail: store.ownerEmail,
        city: store.city,
        placement: newPlacement,
        targetMenuItemId: matchedItem?.id,
        targetMenuItemName: matchedItem?.name,
        headline: newHeadline.trim().slice(0, 120),
        tagline: newTagline.trim().slice(0, 240) || undefined,
        bannerImageUrl:
          (newPlacement === 'product_boost' ? matchedItem?.imageUrl : store.coverImage) ||
          store.coverImage,
        ctaLabel: newPlacement === 'product_boost' ? 'Order Now' : 'Visit Store',
        durationDays: autoPricing.durationDays,
        dailyRatePkr: autoPricing.dailyRatePkr,
        totalChargePkr,
        billingMethod: newBillingMethod,
        billingStatus:
          totalChargePkr === 0
            ? 'waived'
            : newBillingMethod === 'payout_deduction'
              ? 'pending_deduction'
              : 'paid_direct',
        status: 'active',
        startsAt: now.toISOString(),
        endsAt: ends.toISOString(),
        approvedByEmail: adminEmail,
        createdByAdmin: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      await onCreateAdCampaign(campaign);
      setNewHeadline('');
      setNewTagline('');
      setNewCustomCharge('');
      setShowCreateForm(false);
    } finally {
      setCreatingAd(false);
    }
  };

  const selectedStoreItems = menuItems.filter((m) => m.restaurantId === newStoreId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-extrabold text-white flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-yellow-400" />
            Advertising Control System
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Set daily advertising rates, configure Admin payment account numbers, approve store/product ads, and sync automatic payout deductions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="btn-shimmer inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {showCreateForm ? 'Close Campaign Creator' : 'Launch Sponsored Ad'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-amber-500/35">
          <p className="text-xs text-zinc-400">Pending Approvals</p>
          <p className="text-2xl font-mono-tabular font-bold text-amber-300 mt-1">
            {kpis.pendingCount}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Awaiting Admin review</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-zinc-800">
          <p className="text-xs text-zinc-400">Live Active Ads</p>
          <p className="text-2xl font-mono-tabular font-bold text-emerald-400 mt-1">
            {kpis.activeCount}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Running in marketplace</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-zinc-800">
          <p className="text-xs text-zinc-400">Queued Payout Deductions</p>
          <p className="text-2xl font-mono-tabular font-bold text-yellow-300 mt-1">
            {formatPkr(kpis.pendingDeductions)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Auto-deducts at EOD payout</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-zinc-800">
          <p className="text-xs text-zinc-400">Collected Ad Revenue</p>
          <p className="text-2xl font-mono-tabular font-bold text-white mt-1">
            {formatPkr(kpis.totalRevenue)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Settled & direct transfers</p>
        </div>
      </div>

      {/* Optional Admin Direct Create Sponsored Ad Form */}
      {showCreateForm && (
        <form
          onSubmit={handleAdminCreateCampaign}
          className="p-5 rounded-2xl bg-[#0E0E14] border border-amber-500/40 space-y-4"
        >
          <h3 className="text-sm font-display font-extrabold text-yellow-300">
            Create & Launch Sponsored Ad (Immediate Live)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">Business Store</label>
              <select
                value={newStoreId}
                onChange={(e) => {
                  setNewStoreId(e.target.value);
                  setNewItemId('');
                }}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white"
              >
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">Placement</label>
              <select
                value={newPlacement}
                onChange={(e) => setNewPlacement(e.target.value as AdPlacement)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white"
              >
                <option value="banner">In-App Advertising Banner ({formatPkr(resolved.adBannerDailyRatePkr)}/d)</option>
                <option value="top_store">Top Store Listing ({formatPkr(resolved.adTopStoreDailyRatePkr)}/d)</option>
                <option value="product_boost">Product Boost ({formatPkr(resolved.adProductBoostDailyRatePkr)}/d)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">Linked Product (Optional)</label>
              <select
                value={newItemId}
                onChange={(e) => setNewItemId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white"
              >
                <option value="">Entire Store</option>
                {selectedStoreItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {formatPkr(m.pricePkr)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-zinc-300 block">Ad Headline *</label>
              <input
                type="text"
                maxLength={120}
                value={newHeadline}
                onChange={(e) => setNewHeadline(e.target.value)}
                placeholder="e.g., Hasilpur Grand Weekend Biryani Special"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={newDays}
                onChange={(e) => setNewDays(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-mono-tabular text-white"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-zinc-300 block">Tagline</label>
              <input
                type="text"
                maxLength={240}
                value={newTagline}
                onChange={(e) => setNewTagline(e.target.value)}
                placeholder="Short subtitle for customers"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">
                Billing & Custom Charge (PKR)
              </label>
              <div className="flex gap-2">
                <select
                  value={newBillingMethod}
                  onChange={(e) => setNewBillingMethod(e.target.value as AdBillingMethod)}
                  className="flex-1 px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
                >
                  <option value="payout_deduction">Deduct Payout</option>
                  <option value="direct_transfer">Direct Paid</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={newCustomCharge}
                  onChange={(e) => setNewCustomCharge(e.target.value)}
                  placeholder={`Auto ${calculateAdCampaignTotalPkr(newPlacement, newDays, resolved).totalChargePkr}`}
                  className="w-28 px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-mono-tabular text-white"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingAd}
              className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50"
            >
              {creatingAd ? 'Launching...' : 'Publish Live Ad Now'}
            </button>
          </div>
        </form>
      )}

      {/* Two-Column Admin Controls: Pricing Rates + Payment Account Numbers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Module 1: Daily Rates & Master Switch */}
        <form
          onSubmit={handleSaveRates}
          className="p-5 rounded-2xl bg-[#0E0E14] border border-zinc-800 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-extrabold text-white">
                Advertising Pricing & Master Control
              </h3>
              <p className="text-xs text-zinc-400">
                Daily rates charged to business owners for each placement type.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold">
              <input
                type="checkbox"
                checked={advertisingEnabled}
                onChange={(e) => setAdvertisingEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
              <span className={advertisingEnabled ? 'text-emerald-400' : 'text-rose-400'}>
                {advertisingEnabled ? 'Ads Enabled' : 'Ads Paused'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">
                Advertising Banner Rate (PKR / day)
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={bannerRate}
                onChange={(e) => setBannerRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-sm font-mono-tabular text-yellow-300 font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">
                Top Store Listing Rate (PKR / day)
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={topStoreRate}
                onChange={(e) => setTopStoreRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-sm font-mono-tabular text-yellow-300 font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">
                Product Boost Rate (PKR / day)
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={productBoostRate}
                onChange={(e) => setProductBoostRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-sm font-mono-tabular text-yellow-300 font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300 block">
                Max Active Banner Slides (1–12)
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={maxBannerAds}
                onChange={(e) => setMaxBannerAds(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-sm font-mono-tabular text-white font-bold"
              />
            </div>
          </div>

          {ratesSavedMsg && (
            <p className="text-xs font-semibold text-emerald-400">{ratesSavedMsg}</p>
          )}

          <button
            type="submit"
            disabled={savingRates}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {savingRates ? 'Saving...' : 'Save Advertising Rates'}
          </button>
        </form>

        {/* Module 2: Admin Receiving Payment Account Numbers */}
        <form
          onSubmit={handleSavePaymentAccounts}
          className="p-5 rounded-2xl bg-[#0E0E14] border border-zinc-800 space-y-4"
        >
          <div>
            <h3 className="text-base font-display font-extrabold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-400" />
              Admin Payment Receiving Accounts
            </h3>
            <p className="text-xs text-zinc-400">
              Account numbers shown to Business Owners for direct advertising payments.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-300 block">JazzCash Title</label>
              <input
                type="text"
                maxLength={100}
                value={jazzCashName}
                onChange={(e) => setJazzCashName(e.target.value)}
                placeholder="Account Holder Name"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-300 block">JazzCash Number</label>
              <input
                type="text"
                maxLength={40}
                value={jazzCashNumber}
                onChange={(e) => setJazzCashNumber(e.target.value)}
                placeholder="0300-XXXXXXX"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-mono-tabular text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-300 block">EasyPaisa Title</label>
              <input
                type="text"
                maxLength={100}
                value={easyPaisaName}
                onChange={(e) => setEasyPaisaName(e.target.value)}
                placeholder="Account Holder Name"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-300 block">EasyPaisa Number</label>
              <input
                type="text"
                maxLength={40}
                value={easyPaisaNumber}
                onChange={(e) => setEasyPaisaNumber(e.target.value)}
                placeholder="0345-XXXXXXX"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-mono-tabular text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-300 block">Bank Name</label>
              <input
                type="text"
                maxLength={100}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g., Meezan Bank / HBL"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-300 block">Bank Account Title</label>
              <input
                type="text"
                maxLength={120}
                value={bankAccountTitle}
                onChange={(e) => setBankAccountTitle(e.target.value)}
                placeholder="Account Title"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-bold text-zinc-300 block">
                Bank Account Number / IBAN
              </label>
              <input
                type="text"
                maxLength={80}
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="PK00 XXXX 0000 0000 0000 0000"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-mono-tabular text-emerald-300 font-bold"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-bold text-zinc-300 block">
                Payment Instructions for Business Owners
              </label>
              <input
                type="text"
                maxLength={500}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-zinc-200"
              />
            </div>
          </div>

          {accountsSavedMsg && (
            <p className="text-xs font-semibold text-emerald-400">{accountsSavedMsg}</p>
          )}

          <button
            type="submit"
            disabled={savingAccounts}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {savingAccounts ? 'Saving...' : 'Save Payment Accounts'}
          </button>
        </form>
      </div>

      {/* Module 3: Campaign Approval Queue & Live Manager */}
      <div className="p-5 rounded-2xl bg-[#0E0E14] border border-zinc-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-display font-extrabold text-white">
              Campaign Moderation & Billing Queue ({filteredCampaigns.length})
            </h3>
            <p className="text-xs text-zinc-400">
              Approve pending ads to publish them live. Payout-deduction ads automatically deduct from the business owner’s End-of-Day payout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search store, headline, TID..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white w-48"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800 overflow-x-auto">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'pending_approval', label: `Pending (${kpis.pendingCount})` },
                  { id: 'active', label: 'Live' },
                  { id: 'paused', label: 'Paused' },
                  { id: 'rejected', label: 'Rejected' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-amber-400 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredCampaigns.length === 0 ? (
          <p className="text-xs text-zinc-400 py-6 text-center">
            No advertising campaigns match the selected filter.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800">
            {filteredCampaigns.map((ad) => {
              const remaining = getRemainingDaysForCampaign(ad);
              return (
                <div key={ad.id} className="py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-20 h-14 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0">
                      {ad.bannerImageUrl ? (
                        <img
                          src={ad.bannerImageUrl}
                          alt={ad.headline}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-600">
                          <Megaphone className="w-5 h-5" />
                        </div>
                      )}
                    </div>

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
                        <span className="text-zinc-200 font-semibold">{ad.restaurantName}</span> ({ad.city})
                        {ad.targetMenuItemName && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                            Product: <span className="text-zinc-200">{ad.targetMenuItemName}</span>
                          </>
                        )}
                        <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                        <span className="font-mono-tabular text-yellow-300 font-bold">
                          {formatPkr(ad.totalChargePkr)}
                        </span>{' '}
                        ({ad.durationDays}d × {formatPkr(ad.dailyRatePkr)}/d)
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                        <span className="inline-flex items-center gap-1 text-zinc-300">
                          {ad.billingMethod === 'payout_deduction' ? (
                            <Wallet className="w-3 h-3 text-amber-400" />
                          ) : (
                            <CreditCard className="w-3 h-3 text-emerald-400" />
                          )}
                          {getAdBillingStatusLabel(ad.billingStatus)}
                        </span>
                        {ad.paymentAccountUsed && (
                          <>
                            <span aria-hidden="true" className="text-zinc-600">·</span>
                            <span className="font-mono-tabular text-emerald-300">
                              {ad.paymentAccountUsed} TID: {ad.paymentRef || '—'}
                            </span>
                          </>
                        )}
                        {ad.status === 'active' && (
                          <>
                            <span aria-hidden="true" className="text-zinc-600">·</span>
                            <span className="font-mono-tabular text-emerald-400">
                              {remaining}d left
                            </span>
                          </>
                        )}
                      </div>

                      {ad.rejectionReason && (
                        <p className="text-[11px] text-rose-300">Rejection: {ad.rejectionReason}</p>
                      )}
                    </div>
                  </div>

                  {/* Admin Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {ad.status === 'pending_approval' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApproveCampaign(ad)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-extrabold hover:brightness-105"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve & Go Live
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(ad.id);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-rose-500/40 text-rose-300 text-xs font-bold hover:bg-rose-500/15"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    )}

                    {(ad.status === 'active' || ad.status === 'paused') && (
                      <button
                        type="button"
                        onClick={() => handleTogglePause(ad)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400"
                      >
                        {ad.status === 'active' ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 text-amber-300" />
                            Pause
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-emerald-400" />
                            Resume
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteAdCampaign(ad.id)}
                      aria-label={`Delete campaign ${ad.headline}`}
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-rose-400 hover:border-rose-500/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Inline Reject Reason Input */}
                  {rejectingId === ad.id && (
                    <div className="w-full xl:w-auto flex items-center gap-2 pt-2 xl:pt-0">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason for rejecting ad..."
                        className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-rose-500/40 text-xs text-white w-56"
                      />
                      <button
                        type="button"
                        onClick={() => handleRejectCampaign(ad.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 text-zinc-400 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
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
