import {
  AdBillingStatus,
  AdCampaign,
  AdCampaignStatus,
  AdPlacement,
  AdvertisingConfig,
  AppSettings,
} from '../types';

export const DEFAULT_ADVERTISING_CONFIG: AdvertisingConfig = {
  advertisingEnabled: true,
  adBannerDailyRatePkr: 500,
  adTopStoreDailyRatePkr: 300,
  adProductBoostDailyRatePkr: 200,
  maxActiveBannerAds: 5,
  adPaymentJazzCashName: 'HSP delivery Official',
  adPaymentJazzCashNumber: '0300-7741209',
  adPaymentEasyPaisaName: 'HSP delivery Official',
  adPaymentEasyPaisaNumber: '0345-7741209',
  adPaymentBankName: 'Meezan Bank (Hasilpur Branch)',
  adPaymentBankAccountTitle: 'HSP delivery Enterprises',
  adPaymentBankAccountNumber: 'PK42 MEZN 0002 1801 0458 9210',
  adPaymentInstructions:
    'Transfer exact campaign amount to any official HSP delivery account below and submit your Transaction ID (TID) for fast Admin verification, or choose Deduct from Payout Balance.',
};

export function resolveAdvertisingConfig(settings?: Partial<AppSettings> | null): AdvertisingConfig {
  const safeNum = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.round(Math.min(max, Math.max(min, n)));
  };

  return {
    advertisingEnabled: settings?.advertisingEnabled !== false,
    adBannerDailyRatePkr: safeNum(
      settings?.adBannerDailyRatePkr,
      DEFAULT_ADVERTISING_CONFIG.adBannerDailyRatePkr,
      0,
      100000
    ),
    adTopStoreDailyRatePkr: safeNum(
      settings?.adTopStoreDailyRatePkr,
      DEFAULT_ADVERTISING_CONFIG.adTopStoreDailyRatePkr,
      0,
      100000
    ),
    adProductBoostDailyRatePkr: safeNum(
      settings?.adProductBoostDailyRatePkr,
      DEFAULT_ADVERTISING_CONFIG.adProductBoostDailyRatePkr,
      0,
      100000
    ),
    maxActiveBannerAds: safeNum(
      settings?.maxActiveBannerAds,
      DEFAULT_ADVERTISING_CONFIG.maxActiveBannerAds,
      1,
      12
    ),
    adPaymentJazzCashName:
      settings?.adPaymentJazzCashName?.trim() ?? DEFAULT_ADVERTISING_CONFIG.adPaymentJazzCashName,
    adPaymentJazzCashNumber:
      settings?.adPaymentJazzCashNumber?.trim() ?? DEFAULT_ADVERTISING_CONFIG.adPaymentJazzCashNumber,
    adPaymentEasyPaisaName:
      settings?.adPaymentEasyPaisaName?.trim() ?? DEFAULT_ADVERTISING_CONFIG.adPaymentEasyPaisaName,
    adPaymentEasyPaisaNumber:
      settings?.adPaymentEasyPaisaNumber?.trim() ?? DEFAULT_ADVERTISING_CONFIG.adPaymentEasyPaisaNumber,
    adPaymentBankName:
      settings?.adPaymentBankName?.trim() ?? DEFAULT_ADVERTISING_CONFIG.adPaymentBankName,
    adPaymentBankAccountTitle:
      settings?.adPaymentBankAccountTitle?.trim() ??
      DEFAULT_ADVERTISING_CONFIG.adPaymentBankAccountTitle,
    adPaymentBankAccountNumber:
      settings?.adPaymentBankAccountNumber?.trim() ??
      DEFAULT_ADVERTISING_CONFIG.adPaymentBankAccountNumber,
    adPaymentInstructions:
      settings?.adPaymentInstructions?.trim() || DEFAULT_ADVERTISING_CONFIG.adPaymentInstructions,
  };
}

export function getDailyRateForPlacement(
  placement: AdPlacement,
  config: AdvertisingConfig
): number {
  if (placement === 'banner') return config.adBannerDailyRatePkr;
  if (placement === 'top_store') return config.adTopStoreDailyRatePkr;
  return config.adProductBoostDailyRatePkr;
}

export function calculateAdCampaignTotalPkr(
  placement: AdPlacement,
  durationDays: number,
  config: AdvertisingConfig
): { dailyRatePkr: number; durationDays: number; totalChargePkr: number } {
  const safeDays = Math.min(30, Math.max(1, Math.round(Number(durationDays) || 1)));
  const dailyRatePkr = getDailyRateForPlacement(placement, config);
  return {
    dailyRatePkr,
    durationDays: safeDays,
    totalChargePkr: Math.max(0, Math.round(dailyRatePkr * safeDays)),
  };
}

export function isAdCampaignCurrentlyLive(ad: AdCampaign, nowMs: number = Date.now()): boolean {
  if (ad.status !== 'active') return false;
  if (ad.startsAt) {
    const start = Date.parse(ad.startsAt);
    if (!Number.isNaN(start) && nowMs < start - 60000) return false;
  }
  if (ad.endsAt) {
    const end = Date.parse(ad.endsAt);
    if (!Number.isNaN(end) && nowMs > end) return false;
  }
  return true;
}

export function getRemainingDaysForCampaign(ad: AdCampaign, nowMs: number = Date.now()): number {
  if (!ad.endsAt) return ad.durationDays;
  const end = Date.parse(ad.endsAt);
  if (Number.isNaN(end)) return ad.durationDays;
  const diffDays = Math.ceil((end - nowMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Returns approved/active/completed payout-deduction ad campaigns that have not yet been deducted
 * in an End-of-Day business payout settlement.
 */
export function getPendingPayoutDeductionAdsForStore(
  ads: AdCampaign[],
  restaurantId: string
): AdCampaign[] {
  return ads.filter(
    (ad) =>
      ad.restaurantId === restaurantId &&
      ad.billingMethod === 'payout_deduction' &&
      ad.billingStatus === 'pending_deduction' &&
      (ad.status === 'active' || ad.status === 'paused' || ad.status === 'completed') &&
      ad.totalChargePkr > 0
  );
}

export function getAdPlacementLabel(placement: AdPlacement): string {
  switch (placement) {
    case 'banner':
      return 'In-App Advertising Banner';
    case 'top_store':
      return 'Top Store Listing';
    case 'product_boost':
      return 'Product Boost';
  }
}

export function getAdStatusLabel(status: AdCampaignStatus): string {
  switch (status) {
    case 'pending_approval':
      return 'Pending Approval';
    case 'active':
      return 'Live';
    case 'paused':
      return 'Paused';
    case 'rejected':
      return 'Rejected';
    case 'completed':
      return 'Completed';
  }
}

export function getAdBillingStatusLabel(status: AdBillingStatus): string {
  switch (status) {
    case 'pending_deduction':
      return 'Queued for EOD Payout Deduction';
    case 'deducted_from_payout':
      return 'Deducted from Payout';
    case 'pending_verification':
      return 'Awaiting Transfer Verification';
    case 'paid_direct':
      return 'Paid via Direct Transfer';
    case 'waived':
      return 'Complimentary / Waived';
  }
}
