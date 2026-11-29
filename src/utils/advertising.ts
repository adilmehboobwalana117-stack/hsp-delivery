import {
  AdBillingStatus,
  AdCampaign,
  AdCampaignStatus,
  AdPlacement,
  AdvertisingConfig,
  AppSettings,
  MenuItem,
  Restaurant,
  SettlementHistoryRecord,
} from '../types';
import { FOOD_IMAGES } from '../data/pakistanData';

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

export function getSeedAdCampaigns(
  restaurants: Restaurant[],
  menuItems: MenuItem[]
): AdCampaign[] {
  const now = new Date();
  const startsAt = new Date(now.getTime() - 12 * 60 * 60 * 1000).toISOString();
  const endsAt = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString();
  const primaryStore = restaurants[0];
  const secondStore = restaurants[1] || primaryStore;
  const featuredItem =
    menuItems.find((m) => m.restaurantId === primaryStore?.id) || menuItems[0];

  if (!primaryStore) return [];

  const seeds: AdCampaign[] = [
    {
      id: 'ad-seed-banner-1',
      restaurantId: primaryStore.id,
      restaurantName: primaryStore.name,
      ownerId: primaryStore.ownerId || 'seed-owner-1',
      ownerEmail: primaryStore.ownerEmail,
      city: primaryStore.city,
      placement: 'banner',
      targetMenuItemId: featuredItem?.id,
      targetMenuItemName: featuredItem?.name,
      headline: `${primaryStore.name} — Fresh Evening Feast Deals`,
      tagline: 'Hot kitchen specials delivered in Hasilpur with express rider dispatch.',
      bannerImageUrl: primaryStore.coverImage || FOOD_IMAGES.heroFeast,
      ctaLabel: 'Explore Store',
      durationDays: 7,
      dailyRatePkr: 500,
      totalChargePkr: 3500,
      billingMethod: 'payout_deduction',
      billingStatus: 'deducted_from_payout',
      deductedInSettlementId: 'hist-seed-yesterday-1',
      status: 'active',
      startsAt,
      endsAt,
      approvedByEmail: 'adilmehboobwalana117@gmail.com',
      createdByAdmin: true,
      createdAt: startsAt,
      updatedAt: startsAt,
    },
    {
      id: 'ad-seed-top-store-1',
      restaurantId: primaryStore.id,
      restaurantName: primaryStore.name,
      ownerId: primaryStore.ownerId || 'seed-owner-1',
      ownerEmail: primaryStore.ownerEmail,
      city: primaryStore.city,
      placement: 'top_store',
      headline: `Featured Top Partner — ${primaryStore.name}`,
      tagline: 'Pinned at the top of Hasilpur local businesses.',
      bannerImageUrl: primaryStore.coverImage || FOOD_IMAGES.chickenKarahi,
      ctaLabel: 'View Menu',
      durationDays: 3,
      dailyRatePkr: 300,
      totalChargePkr: 900,
      billingMethod: 'payout_deduction',
      billingStatus: 'pending_deduction',
      status: 'active',
      startsAt,
      endsAt,
      approvedByEmail: 'adilmehboobwalana117@gmail.com',
      createdAt: startsAt,
      updatedAt: startsAt,
    },
  ];

  if (featuredItem && secondStore) {
    seeds.push({
      id: 'ad-seed-product-1',
      restaurantId: featuredItem.restaurantId,
      restaurantName:
        restaurants.find((r) => r.id === featuredItem.restaurantId)?.name || primaryStore.name,
      ownerId: featuredItem.ownerId || primaryStore.ownerId || 'seed-owner-1',
      ownerEmail: primaryStore.ownerEmail,
      city: primaryStore.city,
      placement: 'product_boost',
      targetMenuItemId: featuredItem.id,
      targetMenuItemName: featuredItem.name,
      headline: `Chef Spotlight: ${featuredItem.name}`,
      tagline: 'Freshly prepared best-seller — order now for instant delivery.',
      bannerImageUrl: featuredItem.imageUrl || FOOD_IMAGES.sindhiBiryani,
      ctaLabel: 'Order Item',
      durationDays: 5,
      dailyRatePkr: 200,
      totalChargePkr: 1000,
      billingMethod: 'direct_transfer',
      billingStatus: 'paid_direct',
      paymentAccountUsed: 'JAZZCASH',
      paymentRef: 'JC-88412093',
      status: 'active',
      startsAt,
      endsAt,
      approvedByEmail: 'adilmehboobwalana117@gmail.com',
      createdAt: startsAt,
      updatedAt: startsAt,
    });
  }

  return seeds;
}

export function getSeedSettlementHistory(restaurants: Restaurant[]): SettlementHistoryRecord[] {
  const primary = restaurants[0];
  if (!primary) return [];

  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const fmtDate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fmtMonth = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

  return [
    {
      id: 'hist-seed-yesterday-1',
      payoutId: `bp-${primary.id}-${fmtMonth(yesterday)}`,
      restaurantId: primary.id,
      restaurantName: primary.name,
      ownerId: primary.ownerId,
      ownerEmail: primary.ownerEmail,
      city: primary.city,
      businessLoginId: primary.businessLoginId,
      reportDate: fmtDate(yesterday),
      dateRangeLabel: fmtDate(yesterday),
      deliveredOrderCount: 3,
      grossSubtotalPkr: 6400,
      commissionPercent: 10,
      commissionPkr: 640,
      adChargesDeductedPkr: 500,
      netPayablePkr: 5260,
      payoutMethod: 'JAZZCASH',
      paymentRef: 'JC-EOD-99214',
      status: 'paid',
      settledAt: yesterday.toISOString(),
      settledByEmail: 'adilmehboobwalana117@gmail.com',
      orders: [
        {
          orderId: 'seed-ord-y1',
          orderCode: 'HSP-4811',
          createdAt: yesterday.toISOString(),
          customerName: 'Bilal Ahmed',
          itemSubtotalPkr: 2400,
          feePkr: 240,
          netPayoutPkr: 2160,
        },
        {
          orderId: 'seed-ord-y2',
          orderCode: 'HSP-4819',
          createdAt: yesterday.toISOString(),
          customerName: 'Usman Tariq',
          itemSubtotalPkr: 1850,
          feePkr: 185,
          netPayoutPkr: 1665,
        },
        {
          orderId: 'seed-ord-y3',
          orderCode: 'HSP-4826',
          createdAt: yesterday.toISOString(),
          customerName: 'Ayesha Khan',
          itemSubtotalPkr: 2150,
          feePkr: 215,
          netPayoutPkr: 1935,
        },
      ],
      adDeductions: [
        {
          adId: 'ad-seed-banner-1',
          title: `${primary.name} — Banner Promotion (Day 1)`,
          placement: 'banner',
          durationDays: 1,
          chargePkr: 500,
        },
      ],
      createdAt: yesterday.toISOString(),
    },
    {
      id: 'hist-seed-2days-1',
      payoutId: `bp-${primary.id}-${fmtMonth(twoDaysAgo)}`,
      restaurantId: primary.id,
      restaurantName: primary.name,
      ownerId: primary.ownerId,
      ownerEmail: primary.ownerEmail,
      city: primary.city,
      businessLoginId: primary.businessLoginId,
      reportDate: fmtDate(twoDaysAgo),
      dateRangeLabel: fmtDate(twoDaysAgo),
      deliveredOrderCount: 2,
      grossSubtotalPkr: 3800,
      commissionPercent: 10,
      commissionPkr: 380,
      adChargesDeductedPkr: 0,
      netPayablePkr: 3420,
      payoutMethod: 'BANK',
      paymentRef: 'BNK-EOD-77102',
      status: 'paid',
      settledAt: twoDaysAgo.toISOString(),
      settledByEmail: 'adilmehboobwalana117@gmail.com',
      orders: [
        {
          orderId: 'seed-ord-2d1',
          orderCode: 'HSP-4702',
          createdAt: twoDaysAgo.toISOString(),
          customerName: 'Hamza Raza',
          itemSubtotalPkr: 1900,
          feePkr: 190,
          netPayoutPkr: 1710,
        },
        {
          orderId: 'seed-ord-2d2',
          orderCode: 'HSP-4715',
          createdAt: twoDaysAgo.toISOString(),
          customerName: 'Sadia Noor',
          itemSubtotalPkr: 1900,
          feePkr: 190,
          netPayoutPkr: 1710,
        },
      ],
      adDeductions: [],
      createdAt: twoDaysAgo.toISOString(),
    },
  ];
}
