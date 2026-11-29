import { AppSettings, DeliveryRates, LatLng, Restaurant } from '../types';

export const DEFAULT_DELIVERY_RATES: DeliveryRates = {
  customerBaseKm: 3,
  customerBaseFeePkr: 80,
  customerExtraPerKmPkr: 20,
  riderBaseKm: 3,
  riderBasePayPkr: 50,
  riderExtraPerKmPkr: 15,
};

function sanitizeKm(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0.5 || num > 50) return fallback;
  return Number(num.toFixed(1));
}

function sanitizePkr(val: unknown, fallback: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > max) return fallback;
  return Math.round(num);
}

/**
 * Resolves live Admin-configured delivery rates from AppSettings with safe defaults.
 */
export function resolveDeliveryRates(
  settings?: Partial<AppSettings | DeliveryRates> | null
): DeliveryRates {
  if (!settings) return DEFAULT_DELIVERY_RATES;
  return {
    customerBaseKm: sanitizeKm(settings.customerBaseKm, DEFAULT_DELIVERY_RATES.customerBaseKm),
    customerBaseFeePkr: sanitizePkr(
      settings.customerBaseFeePkr,
      DEFAULT_DELIVERY_RATES.customerBaseFeePkr,
      50000
    ),
    customerExtraPerKmPkr: sanitizePkr(
      settings.customerExtraPerKmPkr,
      DEFAULT_DELIVERY_RATES.customerExtraPerKmPkr,
      10000
    ),
    riderBaseKm: sanitizeKm(settings.riderBaseKm, DEFAULT_DELIVERY_RATES.riderBaseKm),
    riderBasePayPkr: sanitizePkr(
      settings.riderBasePayPkr,
      DEFAULT_DELIVERY_RATES.riderBasePayPkr,
      50000
    ),
    riderExtraPerKmPkr: sanitizePkr(
      settings.riderExtraPerKmPkr,
      DEFAULT_DELIVERY_RATES.riderExtraPerKmPkr,
      10000
    ),
  };
}

/**
 * Great-circle Haversine distance in kilometers between two GPS coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Estimates urban road distance (km) between a store/restaurant and customer drop-off pin.
 */
export function calculateRoadDistanceKm(origin: LatLng, destination: LatLng): number {
  const direct = haversineDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng);
  return Math.max(0.5, Number((direct * 1.2).toFixed(1)));
}

/**
 * Customer Delivery Charge Policy (PKR, Admin-configurable):
 * Default: Rs. 80 within 3 km + Rs. 20 per additional km.
 */
export function calculateCustomerDeliveryFeePkr(
  distanceKm: number,
  rates?: Partial<DeliveryRates> | null
): number {
  const r = resolveDeliveryRates(rates);
  const safeDist = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  if (safeDist <= r.customerBaseKm) return r.customerBaseFeePkr;
  return Math.round(r.customerBaseFeePkr + (safeDist - r.customerBaseKm) * r.customerExtraPerKmPkr);
}

export interface ResolvedRestaurantDeliveryPricing {
  freeDelivery: boolean;
  freeDeliveryMinOrderPkr: number;
  useCustomDeliveryRates: boolean;
  baseKm: number;
  baseFeePkr: number;
  extraPerKmPkr: number;
}

/**
 * Resolves effective customer delivery rate policy for an individual business.
 * Admin can grant Free Delivery or set Custom Delivery Rates per business.
 */
export function resolveRestaurantDeliveryPricing(
  restaurant?: Partial<Restaurant> | null,
  globalRates?: Partial<DeliveryRates> | null
): ResolvedRestaurantDeliveryPricing {
  const g = resolveDeliveryRates(globalRates);
  const freeDelivery = Boolean(restaurant?.freeDelivery);
  const freeDeliveryMinOrderPkr = sanitizePkr(restaurant?.freeDeliveryMinOrderPkr, 0, 50000);
  const useCustomDeliveryRates = Boolean(restaurant?.useCustomDeliveryRates);
  return {
    freeDelivery,
    freeDeliveryMinOrderPkr,
    useCustomDeliveryRates,
    baseKm: useCustomDeliveryRates
      ? sanitizeKm(restaurant?.customBaseKm, g.customerBaseKm)
      : g.customerBaseKm,
    baseFeePkr: useCustomDeliveryRates
      ? sanitizePkr(restaurant?.customBaseFeePkr, g.customerBaseFeePkr, 50000)
      : g.customerBaseFeePkr,
    extraPerKmPkr: useCustomDeliveryRates
      ? sanitizePkr(restaurant?.customExtraPerKmPkr, g.customerExtraPerKmPkr, 10000)
      : g.customerExtraPerKmPkr,
  };
}

export type FreeDeliveryReason = 'store_free' | 'first_order_free' | 'global_free' | null;

/**
 * Calculates customer delivery charge for a specific business taking into account:
 * 1) Admin-granted Free Delivery for that business
 * 2) App-wide 1st Order Free Delivery promo (for new customers)
 * 3) App-wide Global Free Delivery promo
 * 4) Per-business custom delivery rates or global delivery rates
 */
export function calculateRestaurantDeliveryFeePkr(
  restaurant: Partial<Restaurant> | null | undefined,
  distanceKm: number,
  globalRates?: Partial<DeliveryRates> | null,
  orderSubtotalPkr?: number,
  promoContext?: {
    appSettings?: Partial<AppSettings> | null;
    isFirstOrder?: boolean;
  }
): {
  feePkr: number;
  standardFeePkr: number;
  isFreeApplied: boolean;
  freeReason: FreeDeliveryReason;
  freeOfferLabel: string | null;
  minOrderHint: { neededPkr: number; minOrderPkr: number; offerLabel: string } | null;
  pricing: ResolvedRestaurantDeliveryPricing;
} {
  const pricing = resolveRestaurantDeliveryPricing(restaurant, globalRates);
  const safeDist = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  const standardFeePkr =
    safeDist <= pricing.baseKm
      ? pricing.baseFeePkr
      : Math.round(pricing.baseFeePkr + (safeDist - pricing.baseKm) * pricing.extraPerKmPkr);

  const subtotal = typeof orderSubtotalPkr === 'number' && Number.isFinite(orderSubtotalPkr) ? orderSubtotalPkr : 0;
  const settings = promoContext?.appSettings;
  const isFirstOrder = Boolean(promoContext?.isFirstOrder);

  const firstOrderEnabled = Boolean(settings?.firstOrderFreeDeliveryEnabled) && isFirstOrder;
  const firstOrderMin = sanitizePkr(settings?.firstOrderFreeDeliveryMinOrderPkr, 0, 50000);
  const globalFreeEnabled = Boolean(settings?.globalFreeDeliveryEnabled);
  const globalFreeMin = sanitizePkr(settings?.globalFreeDeliveryMinOrderPkr, 0, 50000);

  let freeReason: FreeDeliveryReason = null;
  let freeOfferLabel: string | null = null;

  if (pricing.freeDelivery && (pricing.freeDeliveryMinOrderPkr <= 0 || subtotal >= pricing.freeDeliveryMinOrderPkr)) {
    freeReason = 'store_free';
    freeOfferLabel = 'Store Free Delivery';
  } else if (firstOrderEnabled && (firstOrderMin <= 0 || subtotal >= firstOrderMin)) {
    freeReason = 'first_order_free';
    freeOfferLabel = '1st Order Free Delivery';
  } else if (globalFreeEnabled && (globalFreeMin <= 0 || subtotal >= globalFreeMin)) {
    freeReason = 'global_free';
    freeOfferLabel = 'App Promo Free Delivery';
  }

  let minOrderHint: { neededPkr: number; minOrderPkr: number; offerLabel: string } | null = null;
  if (!freeReason) {
    const candidates: Array<{ minOrderPkr: number; offerLabel: string }> = [];
    if (pricing.freeDelivery && pricing.freeDeliveryMinOrderPkr > subtotal) {
      candidates.push({ minOrderPkr: pricing.freeDeliveryMinOrderPkr, offerLabel: 'Store Free Delivery' });
    }
    if (firstOrderEnabled && firstOrderMin > subtotal) {
      candidates.push({ minOrderPkr: firstOrderMin, offerLabel: '1st Order Free Delivery' });
    }
    if (globalFreeEnabled && globalFreeMin > subtotal) {
      candidates.push({ minOrderPkr: globalFreeMin, offerLabel: 'App Promo Free Delivery' });
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.minOrderPkr - b.minOrderPkr);
      minOrderHint = {
        neededPkr: candidates[0].minOrderPkr - subtotal,
        minOrderPkr: candidates[0].minOrderPkr,
        offerLabel: candidates[0].offerLabel,
      };
    }
  }

  const isFreeApplied = freeReason !== null;
  return {
    feePkr: isFreeApplied ? 0 : standardFeePkr,
    standardFeePkr,
    isFreeApplied,
    freeReason,
    freeOfferLabel,
    minOrderHint,
    pricing,
  };
}

/**
 * Returns true when an order has Rs. 0 customer delivery fee due to an Admin/Store/Promo Free Delivery offer.
 */
export function isFreeDeliveryOrder(
  order?: { deliveryFeePkr?: number | null } | null
): boolean {
  return Boolean(
    order &&
      typeof order.deliveryFeePkr === 'number' &&
      Number.isFinite(order.deliveryFeePkr) &&
      order.deliveryFeePkr <= 0
  );
}

/**
 * Rider Delivery Wallet Earning Policy (PKR, Admin-configurable):
 * Default: Rs. 50 within 3 km + Rs. 15 per additional km.
 * Applies unconditionally to every delivery — even when Admin offers Free Delivery (Rs. 0 to customer).
 */
export function calculateRiderDeliveryEarningPkr(
  distanceKm: number,
  rates?: Partial<DeliveryRates> | null
): number {
  const r = resolveDeliveryRates(rates);
  const safeDist = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  if (safeDist <= r.riderBaseKm) return r.riderBasePayPkr;
  return Math.round(r.riderBasePayPkr + (safeDist - r.riderBaseKm) * r.riderExtraPerKmPkr);
}

/**
 * Guarantees a rider always receives their full delivery pay in their Rider Wallet,
 * even when an order has Rs. 0 customer delivery fee from an Admin/Store/Promo Free Delivery offer.
 * Preserves any positive Admin-customized `riderEarningPkr`, and falls back to the full distance-based
 * rider rate whenever `riderEarningPkr` is missing or 0.
 */
export function resolveGuaranteedRiderDeliveryPayPkr(
  order: {
    riderEarningPkr?: number | null;
    distanceKm?: number | null;
    restaurantLat?: number;
    restaurantLng?: number;
    deliveryLat?: number;
    deliveryLng?: number;
  },
  rates?: Partial<AppSettings | DeliveryRates> | null
): number {
  const resolvedDistKm =
    typeof order.distanceKm === 'number' && Number.isFinite(order.distanceKm) && order.distanceKm > 0
      ? Number(order.distanceKm.toFixed(1))
      : typeof order.restaurantLat === 'number' &&
          typeof order.restaurantLng === 'number' &&
          typeof order.deliveryLat === 'number' &&
          typeof order.deliveryLng === 'number'
        ? calculateRoadDistanceKm(
            { lat: order.restaurantLat, lng: order.restaurantLng },
            { lat: order.deliveryLat, lng: order.deliveryLng }
          )
        : 3;

  if (
    typeof order.riderEarningPkr === 'number' &&
    Number.isFinite(order.riderEarningPkr) &&
    order.riderEarningPkr > 0
  ) {
    return Math.round(order.riderEarningPkr);
  }
  return calculateRiderDeliveryEarningPkr(resolvedDistKm, rates);
}

export function formatCustomerRateSummary(rates?: Partial<DeliveryRates> | null): string {
  const r = resolveDeliveryRates(rates);
  return `Rs. ${r.customerBaseFeePkr} within ${r.customerBaseKm} km (+Rs. ${r.customerExtraPerKmPkr}/km)`;
}

export function formatRiderRateSummary(rates?: Partial<DeliveryRates> | null): string {
  const r = resolveDeliveryRates(rates);
  return `Rs. ${r.riderBasePayPkr} up to ${r.riderBaseKm} km + Rs. ${r.riderExtraPerKmPkr}/km beyond ${r.riderBaseKm} km`;
}
