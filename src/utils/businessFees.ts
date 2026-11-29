import { AppSettings, Order } from '../types';

export const DEFAULT_BUSINESS_FEE_PERCENT = 10;

export function sanitizeFeePercent(value: unknown, fallback = DEFAULT_BUSINESS_FEE_PERCENT): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Number(Math.min(50, Math.max(0, num)).toFixed(1));
}

export function resolveBusinessFeePercent(settings?: Partial<AppSettings>): number {
  if (settings && typeof settings.platformCommissionPercent === 'number') {
    return sanitizeFeePercent(settings.platformCommissionPercent);
  }
  return DEFAULT_BUSINESS_FEE_PERCENT;
}

export function getOrderItemSubtotalPkr(order: Order): number {
  const raw = typeof order.subtotalPkr === 'number' && order.subtotalPkr > 0
    ? order.subtotalPkr
    : order.totalPkr;
  return Math.max(0, Math.round(raw || 0));
}

export interface OrderFeeBreakdown {
  isEligible: boolean;
  itemSubtotalPkr: number;
  feePercent: number;
  feeDeductedPkr: number;
  netBusinessPayoutPkr: number;
}

/**
 * Calculates per-order platform fee deduction strictly for DELIVERED orders
 * based on percentage of order item subtotal (excluding delivery fee & rider tip).
 */
export function calculateOrderFeeBreakdown(
  order: Order,
  feePercent: number
): OrderFeeBreakdown {
  const safePercent = sanitizeFeePercent(feePercent, 0);
  const itemSubtotalPkr = getOrderItemSubtotalPkr(order);
  const isEligible = order.status === 'delivered';

  if (!isEligible) {
    return {
      isEligible: false,
      itemSubtotalPkr,
      feePercent: safePercent,
      feeDeductedPkr: 0,
      netBusinessPayoutPkr: 0,
    };
  }

  const feeDeductedPkr = Math.min(
    itemSubtotalPkr,
    Math.max(0, Math.round((itemSubtotalPkr * safePercent) / 100))
  );
  const netBusinessPayoutPkr = Math.max(0, itemSubtotalPkr - feeDeductedPkr);

  return {
    isEligible: true,
    itemSubtotalPkr,
    feePercent: safePercent,
    feeDeductedPkr,
    netBusinessPayoutPkr,
  };
}

export interface OrdersFeeSummary {
  deliveredCount: number;
  grossSubtotalPkr: number;
  autoFeeDeductedPkr: number;
  autoNetPayoutPkr: number;
  onlineSubtotalPkr: number;
  codSubtotalPkr: number;
  totalCustomerBillPkr: number;
}

/**
 * Aggregates per-order fee deductions across delivered orders so the End-of-Day
 * total always equals the exact sum of every itemized order row.
 */
export function calculateOrdersFeeSummary(
  orders: Order[],
  feePercent: number
): OrdersFeeSummary {
  let deliveredCount = 0;
  let grossSubtotalPkr = 0;
  let autoFeeDeductedPkr = 0;
  let autoNetPayoutPkr = 0;
  let onlineSubtotalPkr = 0;
  let codSubtotalPkr = 0;
  let totalCustomerBillPkr = 0;

  for (const ord of orders) {
    if (ord.status !== 'delivered') continue;
    const b = calculateOrderFeeBreakdown(ord, feePercent);
    deliveredCount += 1;
    grossSubtotalPkr += b.itemSubtotalPkr;
    autoFeeDeductedPkr += b.feeDeductedPkr;
    autoNetPayoutPkr += b.netBusinessPayoutPkr;
    totalCustomerBillPkr += Math.max(0, Math.round(ord.totalPkr || 0));
    if (ord.paymentMethod === 'COD') {
      codSubtotalPkr += b.itemSubtotalPkr;
    } else {
      onlineSubtotalPkr += b.itemSubtotalPkr;
    }
  }

  return {
    deliveredCount,
    grossSubtotalPkr,
    autoFeeDeductedPkr,
    autoNetPayoutPkr,
    onlineSubtotalPkr,
    codSubtotalPkr,
    totalCustomerBillPkr,
  };
}
