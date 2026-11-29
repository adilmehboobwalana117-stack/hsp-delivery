import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Gift,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { AppSettings, Restaurant } from '../types';
import { formatPkr } from '../data/pakistanData';
import {
  DEFAULT_DELIVERY_RATES,
  calculateCustomerDeliveryFeePkr,
  calculateRiderDeliveryEarningPkr,
  resolveDeliveryRates,
  resolveRestaurantDeliveryPricing,
} from '../utils/pricing';

interface AdminDeliveryRatesOffersPanelProps {
  isOwner: boolean;
  appSettings: AppSettings;
  restaurants: Restaurant[];
  onUpdateAppSettings: (next: Partial<AppSettings>) => Promise<void>;
  onUpdateBusinessDetails: (restaurantId: string, updates: Partial<Restaurant>) => Promise<void>;
}

interface BusinessRateDraft {
  freeDelivery: boolean;
  freeDeliveryMinOrderPkr: string;
  useCustomDeliveryRates: boolean;
  customBaseKm: string;
  customBaseFeePkr: string;
  customExtraPerKmPkr: string;
}

function parseSaveError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string; authInfo?: { email?: string | null } };
    if (parsed && typeof parsed.error === 'string') {
      detail = parsed.error;
      if (detail.toLowerCase().includes('permission') && parsed.authInfo?.email) {
        return `Firebase rejected the write for ${parsed.authInfo.email} (${detail}). Please refresh once and try again.`;
      }
    }
  } catch {
    // non-JSON error
  }
  const lower = detail.toLowerCase();
  if (lower.includes('quota') || lower.includes('resource-exhausted')) {
    return 'Firestore daily quota reached. Please try again later or upgrade your Firebase plan.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Network connection unavailable. Please check your internet and retry.';
  }
  if (detail && detail.length <= 180) {
    return `${fallback} (${detail})`;
  }
  return fallback;
}

const OFFER_PRESETS = [
  '1st Order FREE Delivery — Welcome to HSP delivery!',
  'Free Delivery Promo Active on All Orders Today!',
  'Order Rs. 500+ & Get FREE Express Delivery!',
];

export function AdminDeliveryRatesOffersPanel({
  isOwner,
  appSettings,
  restaurants,
  onUpdateAppSettings,
  onUpdateBusinessDetails,
}: AdminDeliveryRatesOffersPanelProps) {
  const liveRates = useMemo(() => resolveDeliveryRates(appSettings), [appSettings]);

  // 1. App-Wide Promotional Delivery Offers state
  const [firstOrderFree, setFirstOrderFree] = useState(
    Boolean(appSettings.firstOrderFreeDeliveryEnabled)
  );
  const [firstOrderMinInput, setFirstOrderMinInput] = useState(
    String(appSettings.firstOrderFreeDeliveryMinOrderPkr ?? 0)
  );
  const [globalFree, setGlobalFree] = useState(Boolean(appSettings.globalFreeDeliveryEnabled));
  const [globalMinInput, setGlobalMinInput] = useState(
    String(appSettings.globalFreeDeliveryMinOrderPkr ?? 0)
  );
  const [offerBannerText, setOfferBannerText] = useState(
    appSettings.deliveryOfferBannerText || ''
  );
  const [savingOffers, setSavingOffers] = useState(false);
  const [offersNotice, setOffersNotice] = useState('');
  const [offersError, setOffersError] = useState('');

  // 2. Global Delivery Rates state
  const [custBaseKm, setCustBaseKm] = useState(String(liveRates.customerBaseKm));
  const [custBaseFee, setCustBaseFee] = useState(String(liveRates.customerBaseFeePkr));
  const [custExtraKm, setCustExtraKm] = useState(String(liveRates.customerExtraPerKmPkr));
  const [riderBaseKm, setRiderBaseKm] = useState(String(liveRates.riderBaseKm));
  const [riderBasePay, setRiderBasePay] = useState(String(liveRates.riderBasePayPkr));
  const [riderExtraKm, setRiderExtraKm] = useState(String(liveRates.riderExtraPerKmPkr));
  const [savingRates, setSavingRates] = useState(false);
  const [ratesNotice, setRatesNotice] = useState('');
  const [ratesError, setRatesError] = useState('');

  // 3. Per-Business Delivery Controls state
  const [bizSearch, setBizSearch] = useState('');
  const [bizFilter, setBizFilter] = useState<'all' | 'free' | 'custom'>('all');
  const [bizDrafts, setBizDrafts] = useState<Record<string, BusinessRateDraft>>({});
  const [savingBizId, setSavingBizId] = useState<string | null>(null);
  const [savedBizId, setSavedBizId] = useState<string | null>(null);
  const [bizRateError, setBizRateError] = useState('');

  useEffect(() => {
    setFirstOrderFree(Boolean(appSettings.firstOrderFreeDeliveryEnabled));
    setFirstOrderMinInput(String(appSettings.firstOrderFreeDeliveryMinOrderPkr ?? 0));
    setGlobalFree(Boolean(appSettings.globalFreeDeliveryEnabled));
    setGlobalMinInput(String(appSettings.globalFreeDeliveryMinOrderPkr ?? 0));
    setOfferBannerText(appSettings.deliveryOfferBannerText || '');
  }, [
    appSettings.firstOrderFreeDeliveryEnabled,
    appSettings.firstOrderFreeDeliveryMinOrderPkr,
    appSettings.globalFreeDeliveryEnabled,
    appSettings.globalFreeDeliveryMinOrderPkr,
    appSettings.deliveryOfferBannerText,
  ]);

  useEffect(() => {
    setCustBaseKm(String(liveRates.customerBaseKm));
    setCustBaseFee(String(liveRates.customerBaseFeePkr));
    setCustExtraKm(String(liveRates.customerExtraPerKmPkr));
    setRiderBaseKm(String(liveRates.riderBaseKm));
    setRiderBasePay(String(liveRates.riderBasePayPkr));
    setRiderExtraKm(String(liveRates.riderExtraPerKmPkr));
  }, [liveRates]);

  const draftGlobalRates = useMemo(
    () =>
      resolveDeliveryRates({
        customerBaseKm: Number(custBaseKm),
        customerBaseFeePkr: Number(custBaseFee),
        customerExtraPerKmPkr: Number(custExtraKm),
        riderBaseKm: Number(riderBaseKm),
        riderBasePayPkr: Number(riderBasePay),
        riderExtraPerKmPkr: Number(riderExtraKm),
      }),
    [custBaseKm, custBaseFee, custExtraKm, riderBaseKm, riderBasePay, riderExtraKm]
  );

  const getBizDraft = (biz: Restaurant): BusinessRateDraft => {
    const existing = bizDrafts[biz.id];
    if (existing) return existing;
    const resolved = resolveRestaurantDeliveryPricing(biz, liveRates);
    return {
      freeDelivery: resolved.freeDelivery,
      freeDeliveryMinOrderPkr: String(resolved.freeDeliveryMinOrderPkr),
      useCustomDeliveryRates: resolved.useCustomDeliveryRates,
      customBaseKm: String(biz.customBaseKm ?? liveRates.customerBaseKm),
      customBaseFeePkr: String(biz.customBaseFeePkr ?? liveRates.customerBaseFeePkr),
      customExtraPerKmPkr: String(biz.customExtraPerKmPkr ?? liveRates.customerExtraPerKmPkr),
    };
  };

  const patchBizDraft = (biz: Restaurant, patch: Partial<BusinessRateDraft>) => {
    setBizDrafts((prev) => ({
      ...prev,
      [biz.id]: {
        ...getBizDraft(biz),
        ...patch,
      },
    }));
  };

  const handleSaveOffers = async (e: React.FormEvent) => {
    e.preventDefault();
    setOffersError('');
    setOffersNotice('');
    const firstMin = Math.max(0, Math.min(50000, Math.round(Number(firstOrderMinInput) || 0)));
    const globMin = Math.max(0, Math.min(50000, Math.round(Number(globalMinInput) || 0)));
    setSavingOffers(true);
    try {
      await onUpdateAppSettings({
        firstOrderFreeDeliveryEnabled: firstOrderFree,
        firstOrderFreeDeliveryMinOrderPkr: firstMin,
        globalFreeDeliveryEnabled: globalFree,
        globalFreeDeliveryMinOrderPkr: globMin,
        deliveryOfferBannerText: offerBannerText.trim().slice(0, 200),
      });
      setOffersNotice('Promotional delivery offers saved & live for customers!');
      window.setTimeout(() => setOffersNotice(''), 4000);
    } catch (err) {
      setOffersError(parseSaveError(err, 'Could not save promotional delivery offers.'));
    } finally {
      setSavingOffers(false);
    }
  };

  const handleSaveGlobalRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setRatesError('');
    setRatesNotice('');
    const cbKm = Number(custBaseKm);
    const cbFee = Number(custBaseFee);
    const cExtra = Number(custExtraKm);
    const rbKm = Number(riderBaseKm);
    const rbPay = Number(riderBasePay);
    const rExtra = Number(riderExtraKm);
    if (
      !Number.isFinite(cbKm) || cbKm < 0.5 || cbKm > 50 ||
      !Number.isFinite(rbKm) || rbKm < 0.5 || rbKm > 50
    ) {
      setRatesError('Base distance must be between 0.5 km and 50 km.');
      return;
    }
    if (
      !Number.isFinite(cbFee) || cbFee < 0 || cbFee > 50000 ||
      !Number.isFinite(cExtra) || cExtra < 0 || cExtra > 10000 ||
      !Number.isFinite(rbPay) || rbPay < 0 || rbPay > 50000 ||
      !Number.isFinite(rExtra) || rExtra < 0 || rExtra > 10000
    ) {
      setRatesError('Please enter valid non-negative PKR amounts.');
      return;
    }
    setSavingRates(true);
    try {
      await onUpdateAppSettings({
        customerBaseKm: Number(cbKm.toFixed(1)),
        customerBaseFeePkr: Math.round(cbFee),
        customerExtraPerKmPkr: Math.round(cExtra),
        riderBaseKm: Number(rbKm.toFixed(1)),
        riderBasePayPkr: Math.round(rbPay),
        riderExtraPerKmPkr: Math.round(rExtra),
      });
      setRatesNotice('Global customer & rider delivery rates saved live.');
      window.setTimeout(() => setRatesNotice(''), 3800);
    } catch (err) {
      setRatesError(parseSaveError(err, 'Could not save global delivery rates.'));
    } finally {
      setSavingRates(false);
    }
  };

  const handleResetGlobalRates = async () => {
    setRatesError('');
    setSavingRates(true);
    try {
      await onUpdateAppSettings({ ...DEFAULT_DELIVERY_RATES });
      setRatesNotice('Default global rates restored.');
      window.setTimeout(() => setRatesNotice(''), 3500);
    } catch (err) {
      setRatesError(parseSaveError(err, 'Could not reset global delivery rates.'));
    } finally {
      setSavingRates(false);
    }
  };

  const handleQuickToggleBizFreeDelivery = async (biz: Restaurant, nextFree: boolean) => {
    setBizRateError('');
    patchBizDraft(biz, { freeDelivery: nextFree });
    setSavingBizId(biz.id);
    try {
      const draft = getBizDraft(biz);
      await onUpdateBusinessDetails(biz.id, {
        freeDelivery: nextFree,
        freeDeliveryMinOrderPkr: Math.max(
          0,
          Math.min(50000, Math.round(Number(draft.freeDeliveryMinOrderPkr) || 0))
        ),
      });
      setSavedBizId(biz.id);
      window.setTimeout(() => setSavedBizId((curr) => (curr === biz.id ? null : curr)), 2800);
    } catch (err) {
      setBizRateError(parseSaveError(err, `Could not update ${biz.name} free delivery setting.`));
    } finally {
      setSavingBizId(null);
    }
  };

  const handleSaveBizDeliveryControl = async (biz: Restaurant) => {
    setBizRateError('');
    const draft = getBizDraft(biz);
    const minOrd = Math.max(0, Math.min(50000, Math.round(Number(draft.freeDeliveryMinOrderPkr) || 0)));
    const baseKm = Number(draft.customBaseKm);
    const baseFee = Number(draft.customBaseFeePkr);
    const extraKm = Number(draft.customExtraPerKmPkr);

    if (
      draft.useCustomDeliveryRates &&
      (!Number.isFinite(baseKm) || baseKm < 0.5 || baseKm > 50 ||
        !Number.isFinite(baseFee) || baseFee < 0 || baseFee > 50000 ||
        !Number.isFinite(extraKm) || extraKm < 0 || extraKm > 10000)
    ) {
      setBizRateError(`Invalid custom delivery rate for ${biz.name}. Base km must be 0.5–50.`);
      return;
    }

    setSavingBizId(biz.id);
    try {
      await onUpdateBusinessDetails(biz.id, {
        freeDelivery: draft.freeDelivery,
        freeDeliveryMinOrderPkr: minOrd,
        useCustomDeliveryRates: draft.useCustomDeliveryRates,
        customBaseKm: Number((Number.isFinite(baseKm) ? baseKm : liveRates.customerBaseKm).toFixed(1)),
        customBaseFeePkr: Math.round(Number.isFinite(baseFee) ? baseFee : liveRates.customerBaseFeePkr),
        customExtraPerKmPkr: Math.round(Number.isFinite(extraKm) ? extraKm : liveRates.customerExtraPerKmPkr),
      });
      setSavedBizId(biz.id);
      window.setTimeout(() => setSavedBizId((curr) => (curr === biz.id ? null : curr)), 2800);
    } catch (err) {
      setBizRateError(parseSaveError(err, `Could not save delivery rate for ${biz.name}.`));
    } finally {
      setSavingBizId(null);
    }
  };

  const handleResetBizToGlobal = async (biz: Restaurant) => {
    setBizRateError('');
    setSavingBizId(biz.id);
    try {
      patchBizDraft(biz, {
        freeDelivery: false,
        freeDeliveryMinOrderPkr: '0',
        useCustomDeliveryRates: false,
        customBaseKm: String(liveRates.customerBaseKm),
        customBaseFeePkr: String(liveRates.customerBaseFeePkr),
        customExtraPerKmPkr: String(liveRates.customerExtraPerKmPkr),
      });
      await onUpdateBusinessDetails(biz.id, {
        freeDelivery: false,
        freeDeliveryMinOrderPkr: 0,
        useCustomDeliveryRates: false,
        customBaseKm: liveRates.customerBaseKm,
        customBaseFeePkr: liveRates.customerBaseFeePkr,
        customExtraPerKmPkr: liveRates.customerExtraPerKmPkr,
      });
      setSavedBizId(biz.id);
      window.setTimeout(() => setSavedBizId((curr) => (curr === biz.id ? null : curr)), 2800);
    } catch (err) {
      setBizRateError(parseSaveError(err, `Could not reset ${biz.name} to global rates.`));
    } finally {
      setSavingBizId(null);
    }
  };

  const freeCount = restaurants.filter((r) => Boolean(r.freeDelivery)).length;
  const customCount = restaurants.filter((r) => Boolean(r.useCustomDeliveryRates)).length;

  const filteredRestaurants = useMemo(() => {
    const q = bizSearch.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (bizFilter === 'free' && !r.freeDelivery) return false;
      if (bizFilter === 'custom' && !r.useCustomDeliveryRates) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        (r.businessType || '').toLowerCase().includes(q)
      );
    });
  }, [restaurants, bizSearch, bizFilter]);

  return (
    <section className="space-y-6">
      {/* Top Unified Header */}
      <div className="p-5 sm:p-6 bg-gradient-to-r from-[#141006] via-[#101018] to-[#0B1612] border border-amber-500/35 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shrink-0 shadow-md">
            <Truck className="w-5 h-5 stroke-[2.3]" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-yellow-400">
              HSP Admin Office · Unified Delivery Command
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-white">
              Delivery Rates &amp; Promotional Offers
            </h2>
            <p className="text-xs font-semibold text-zinc-400 mt-0.5">
              Control 1st-order free delivery, app-wide free delivery promos, global customer/rider rates, and individual business delivery fees from one place.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular font-extrabold">
          <span
            className={`px-3 py-1.5 rounded-xl border ${
              firstOrderFree
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-400'
            }`}
          >
            1st Order Free: {firstOrderFree ? 'ON' : 'OFF'}
          </span>
          <span
            className={`px-3 py-1.5 rounded-xl border ${
              globalFree
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-400'
            }`}
          >
            All-App Promo: {globalFree ? 'ON' : 'OFF'}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-yellow-300">
            {freeCount} Free · {customCount} Custom Stores
          </span>
        </div>
      </div>

      {/* PANEL 1: APP-WIDE PROMOTIONAL DELIVERY OFFERS (1ST ORDER FREE & APP PROMO) */}
      <form
        onSubmit={handleSaveOffers}
        className="p-5 sm:p-6 bg-[#0E0E14] border border-emerald-500/35 rounded-2xl space-y-5 shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                Customer Promotional Offers (App Promotion)
              </h3>
              <p className="text-xs font-semibold text-zinc-400">
                Boost new customer sign-ups with 1st Order Free Delivery or launch an app-wide Free Delivery campaign. Riders ALWAYS receive their full delivery amount in their Rider Wallet (paid by HSP Admin).
              </p>
            </div>
          </div>
          {offersNotice && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-extrabold text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {offersNotice}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 1st Order Free Delivery Card */}
          <div
            className={`p-4 rounded-2xl border transition-all space-y-3 ${
              firstOrderFree
                ? 'bg-emerald-950/35 border-emerald-400/50'
                : 'bg-zinc-950/85 border-zinc-800'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  1st Order Free Delivery
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Automatically gives every new customer Rs. 0 delivery fee on their very first order.
                </p>
              </div>
              <button
                type="button"
                disabled={!isOwner}
                onClick={() => setFirstOrderFree((v) => !v)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all shrink-0 ${
                  firstOrderFree
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-emerald-400'
                }`}
              >
                {firstOrderFree ? 'ACTIVE · ON' : 'OFF'}
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                Optional Minimum Order Subtotal (PKR — leave 0 for any order)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                step={50}
                disabled={!isOwner}
                value={firstOrderMinInput}
                onChange={(e) => setFirstOrderMinInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {/* App-Wide Free Delivery Campaign Card */}
          <div
            className={`p-4 rounded-2xl border transition-all space-y-3 ${
              globalFree
                ? 'bg-amber-950/30 border-amber-400/50'
                : 'bg-zinc-950/85 border-zinc-800'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-yellow-400" />
                  App-Wide Free Delivery Campaign
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Give FREE delivery to all customers across every store (great for Eid, launch week, or minimum-spend offers).
                </p>
              </div>
              <button
                type="button"
                disabled={!isOwner}
                onClick={() => setGlobalFree((v) => !v)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all shrink-0 ${
                  globalFree
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-amber-400'
                }`}
              >
                {globalFree ? 'ACTIVE · ON' : 'OFF'}
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                Optional Minimum Order Subtotal (PKR — 0 = all orders free)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                step={50}
                disabled={!isOwner}
                value={globalMinInput}
                onChange={(e) => setGlobalMinInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
        </div>

        {/* Custom Promo Banner Text */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-zinc-300">
            Customer Promotional Banner Text (shown on Customer Home when an offer is active)
          </label>
          <input
            type="text"
            maxLength={200}
            disabled={!isOwner}
            value={offerBannerText}
            onChange={(e) => setOfferBannerText(e.target.value)}
            placeholder="e.g. 1st Order FREE Delivery — Welcome to HSP delivery!"
            className="w-full px-3.5 py-2.5 text-sm font-semibold bg-zinc-950 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
          />
          <div className="flex flex-wrap gap-2">
            {OFFER_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={!isOwner}
                onClick={() => setOfferBannerText(preset)}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:border-emerald-400/50 hover:text-emerald-300"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        {offersError && (
          <p className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {offersError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingOffers || !isOwner}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center gap-2 shadow-md shadow-emerald-500/20"
          >
            <Save className="w-4 h-4" />
            {savingOffers ? 'Saving Delivery Offers...' : 'Save Promotional Delivery Offers'}
          </button>
        </div>
      </form>

      {/* PANEL 2: PER-BUSINESS FREE DELIVERY & CUSTOM DELIVERY RATE CONTROL */}
      <div className="p-5 sm:p-6 bg-[#0E0E14] border border-amber-500/35 rounded-2xl space-y-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 text-yellow-400 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                Per-Business Free Delivery &amp; Custom Rate Control
              </h3>
              <p className="text-xs font-semibold text-zinc-400">
                Give Free Delivery to any individual store or set a custom delivery charge per business (overrides global rate for that store).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bizSearch}
                onChange={(e) => setBizSearch(e.target.value)}
                placeholder="Search business..."
                className="pl-8 pr-3 py-2 text-xs font-semibold bg-zinc-950 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400 w-48"
              />
            </div>
            <div className="inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-0.5 text-[11px] font-bold">
              {(
                [
                  { id: 'all', label: `All (${restaurants.length})` },
                  { id: 'free', label: `Free (${freeCount})` },
                  { id: 'custom', label: `Custom (${customCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBizFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                    bizFilter === tab.id
                      ? 'bg-amber-500 text-zinc-950 font-extrabold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {bizRateError && (
          <p className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {bizRateError}
          </p>
        )}

        <div className="space-y-3">
          {filteredRestaurants.length === 0 ? (
            <p className="text-xs font-semibold text-zinc-500 text-center py-6">
              No businesses match this filter.
            </p>
          ) : (
            filteredRestaurants.map((biz) => {
              const draft = getBizDraft(biz);
              const isSaving = savingBizId === biz.id;
              const isJustSaved = savedBizId === biz.id;
              const effectiveBaseFee = draft.useCustomDeliveryRates
                ? Math.max(0, Math.round(Number(draft.customBaseFeePkr) || 0))
                : liveRates.customerBaseFeePkr;
              const effectiveBaseKm = draft.useCustomDeliveryRates
                ? Math.max(0.5, Number(draft.customBaseKm) || liveRates.customerBaseKm)
                : liveRates.customerBaseKm;
              const effectiveExtra = draft.useCustomDeliveryRates
                ? Math.max(0, Math.round(Number(draft.customExtraPerKmPkr) || 0))
                : liveRates.customerExtraPerKmPkr;

              return (
                <div
                  key={biz.id}
                  className={`p-4 rounded-2xl border transition-all space-y-3.5 ${
                    draft.freeDelivery
                      ? 'bg-emerald-950/20 border-emerald-500/40'
                      : draft.useCustomDeliveryRates
                        ? 'bg-amber-950/20 border-amber-500/40'
                        : 'bg-zinc-950/85 border-zinc-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-extrabold text-white truncate">{biz.name}</p>
                        {draft.freeDelivery && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-extrabold text-emerald-300 uppercase">
                            Free Delivery
                          </span>
                        )}
                        {draft.useCustomDeliveryRates && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[10px] font-extrabold text-yellow-300 uppercase">
                            Custom Rate
                          </span>
                        )}
                        {!draft.freeDelivery && !draft.useCustomDeliveryRates && (
                          <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-bold text-zinc-400 uppercase">
                            Global Rate
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {biz.businessType || 'Restaurant'} · {biz.city} · Current:{' '}
                        <span className="font-mono-tabular text-zinc-200 font-bold">
                          {draft.freeDelivery
                            ? Number(draft.freeDeliveryMinOrderPkr) > 0
                              ? `FREE on Rs. ${Number(draft.freeDeliveryMinOrderPkr)}+`
                              : 'FREE on all orders'
                            : `Rs. ${effectiveBaseFee} / ${effectiveBaseKm} km (+Rs. ${effectiveExtra}/km)`}
                        </span>
                        {draft.freeDelivery && (
                          <span className="ml-2 text-emerald-400 font-bold">
                            · Rider still gets full wallet pay
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!isOwner || isSaving}
                        onClick={() => handleQuickToggleBizFreeDelivery(biz, !draft.freeDelivery)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                          draft.freeDelivery
                            ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                            : 'bg-zinc-900 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/15'
                        }`}
                      >
                        {draft.freeDelivery ? 'Free Delivery: ON' : 'Give Free Delivery'}
                      </button>
                      <button
                        type="button"
                        disabled={!isOwner || isSaving}
                        onClick={() =>
                          patchBizDraft(biz, {
                            useCustomDeliveryRates: !draft.useCustomDeliveryRates,
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                          draft.useCustomDeliveryRates
                            ? 'bg-amber-500 text-zinc-950 border-yellow-300'
                            : 'bg-zinc-900 text-yellow-300 border-amber-500/40 hover:bg-amber-500/15'
                        }`}
                      >
                        {draft.useCustomDeliveryRates ? 'Custom Rate: ON' : 'Set Custom Rate'}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Controls when Free Delivery or Custom Rate is active */}
                  {(draft.freeDelivery || draft.useCustomDeliveryRates) && (
                    <div className="pt-3 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                      {draft.freeDelivery && (
                        <div>
                          <label className="block text-[10px] font-bold text-emerald-300 mb-1">
                            Free Delivery Min Order (PKR, 0 = all)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            step={50}
                            disabled={!isOwner}
                            value={draft.freeDeliveryMinOrderPkr}
                            onChange={(e) =>
                              patchBizDraft(biz, { freeDeliveryMinOrderPkr: e.target.value })
                            }
                            className="w-full px-2.5 py-2 text-xs font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-lg border border-emerald-500/40 focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                      )}

                      {draft.useCustomDeliveryRates && (
                        <>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-400 mb-1">
                              Base Distance (km)
                            </label>
                            <input
                              type="number"
                              step="0.5"
                              min="0.5"
                              max="50"
                              disabled={!isOwner}
                              value={draft.customBaseKm}
                              onChange={(e) =>
                                patchBizDraft(biz, { customBaseKm: e.target.value })
                              }
                              className="w-full px-2.5 py-2 text-xs font-mono-tabular font-bold bg-zinc-900 text-white rounded-lg border border-zinc-700 focus:outline-none focus:border-amber-400"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-400 mb-1">
                              Base Fee (PKR)
                            </label>
                            <input
                              type="number"
                              step="5"
                              min="0"
                              max="50000"
                              disabled={!isOwner}
                              value={draft.customBaseFeePkr}
                              onChange={(e) =>
                                patchBizDraft(biz, { customBaseFeePkr: e.target.value })
                              }
                              className="w-full px-2.5 py-2 text-xs font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-lg border border-amber-500/40 focus:outline-none focus:border-amber-400"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-400 mb-1">
                              Extra / km (PKR)
                            </label>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              max="10000"
                              disabled={!isOwner}
                              value={draft.customExtraPerKmPkr}
                              onChange={(e) =>
                                patchBizDraft(biz, { customExtraPerKmPkr: e.target.value })
                              }
                              className="w-full px-2.5 py-2 text-xs font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-lg border border-amber-500/40 focus:outline-none focus:border-amber-400"
                            />
                          </div>
                        </>
                      )}

                      <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1 lg:justify-end">
                        <button
                          type="button"
                          disabled={!isOwner || isSaving}
                          onClick={() => handleSaveBizDeliveryControl(biz)}
                          className="flex-1 lg:flex-none px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {isSaving ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          disabled={!isOwner || isSaving}
                          onClick={() => handleResetBizToGlobal(biz)}
                          title="Reset to global rate"
                          className="p-2 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {isJustSaved && (
                    <p className="text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Saved live for {biz.name}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* PANEL 3: GLOBAL CUSTOMER & RIDER DELIVERY RATES */}
      <form
        onSubmit={handleSaveGlobalRates}
        className="p-5 sm:p-6 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-5 shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 text-yellow-400 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                Global Delivery Rates (Default Customers &amp; Riders)
              </h3>
              <p className="text-xs font-semibold text-zinc-400">
                Applies to all stores without a custom override, WhatsApp custom orders, and all rider wallet payouts.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {ratesNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {ratesNotice}
              </span>
            )}
            <button
              type="button"
              disabled={savingRates || !isOwner}
              onClick={handleResetGlobalRates}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300 hover:border-amber-400 hover:text-yellow-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Customer Delivery Charges Card */}
          <div className="p-5 rounded-2xl bg-zinc-950/90 border border-amber-500/30 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-yellow-400">
                  Global Customer Delivery Charges
                </p>
                <p className="text-xs font-semibold text-zinc-400 mt-0.5">
                  Default fee for stores without Free Delivery or Custom Rate
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-[11px] font-mono-tabular font-extrabold text-yellow-300">
                Rs. {draftGlobalRates.customerBaseFeePkr} / {draftGlobalRates.customerBaseKm} km
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                  Base Distance (km)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="50"
                  required
                  value={custBaseKm}
                  onChange={(e) => setCustBaseKm(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                  Base Fee (PKR)
                </label>
                <input
                  type="number"
                  step="5"
                  min="0"
                  max="50000"
                  required
                  value={custBaseFee}
                  onChange={(e) => setCustBaseFee(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-amber-500/40 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                  Extra Per km (PKR)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="10000"
                  required
                  value={custExtraKm}
                  onChange={(e) => setCustExtraKm(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-amber-500/40 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {/* Rider Delivery Pay Card */}
          <div className="p-5 rounded-2xl bg-zinc-950/90 border border-emerald-500/30 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Rider Wallet Delivery Pay
                </p>
                <p className="text-xs font-semibold text-zinc-400 mt-0.5">
                  Credited to rider wallet per delivery (+ 100% customer tips)
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-mono-tabular font-extrabold text-emerald-300">
                Rs. {draftGlobalRates.riderBasePayPkr} / {draftGlobalRates.riderBaseKm} km
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                  Base Distance (km)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="50"
                  required
                  value={riderBaseKm}
                  onChange={(e) => setRiderBaseKm(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                  Base Rider Pay (PKR)
                </label>
                <input
                  type="number"
                  step="5"
                  min="0"
                  max="50000"
                  required
                  value={riderBasePay}
                  onChange={(e) => setRiderBasePay(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-xl border border-emerald-500/40 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                  Extra Per km (PKR)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="10000"
                  required
                  value={riderExtraKm}
                  onChange={(e) => setRiderExtraKm(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-xl border border-emerald-500/40 focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live Distance Rate Comparison Preview Table */}
        <div className="rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-extrabold text-white">
              Live Global Rate Preview by Distance
            </span>
            <span className="text-[11px] font-semibold text-zinc-400">
              Preview updates automatically before saving
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-900/70 text-[11px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Distance</th>
                  <th className="py-2.5 px-4 font-bold text-right">Customer Delivery Fee</th>
                  <th className="py-2.5 px-4 font-bold text-right">Rider Wallet Pay</th>
                  <th className="py-2.5 px-4 font-bold text-right">Platform Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 font-mono-tabular">
                {[1, 3, 5, 8, 12].map((km) => {
                  const cFee = calculateCustomerDeliveryFeePkr(km, draftGlobalRates);
                  const rPay = calculateRiderDeliveryEarningPkr(km, draftGlobalRates);
                  const margin = cFee - rPay;
                  return (
                    <tr key={km} className="hover:bg-zinc-900/40">
                      <td className="py-2.5 px-4 font-bold text-white">{km} km</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-yellow-300">
                        {formatPkr(cFee)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-emerald-400">
                        {formatPkr(rPay)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-extrabold ${
                          margin >= 0 ? 'text-zinc-200' : 'text-rose-400'
                        }`}
                      >
                        {margin >= 0 ? `+${formatPkr(margin)}` : formatPkr(margin)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {ratesError && (
          <p className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
            {ratesError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingRates || !isOwner}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center gap-2 shadow-md shadow-amber-500/20"
          >
            <Save className="w-4 h-4" />
            {savingRates ? 'Saving Global Rates...' : 'Save Global Customer & Rider Rates'}
          </button>
        </div>
      </form>
    </section>
  );
}
