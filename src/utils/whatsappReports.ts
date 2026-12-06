import { Order, Restaurant } from '../types';

export interface PakistanDateTimeParts {
  dateKey: string; // YYYY-MM-DD in Asia/Karachi
  hhmm: string; // HH:MM 24h in Asia/Karachi
  displayDateTime: string; // e.g., "06 Dec 2026, 11:05 PM PKT"
  displayDate: string; // e.g., "06 Dec 2026"
}

export function getPakistanNow(dateInput: Date = new Date()): PakistanDateTimeParts {
  const tz = 'Asia/Karachi';
  const ymdParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateInput);

  const year = ymdParts.find((p) => p.type === 'year')?.value || '2026';
  const month = ymdParts.find((p) => p.type === 'month')?.value || '01';
  const day = ymdParts.find((p) => p.type === 'day')?.value || '01';
  const dateKey = `${year}-${month}-${day}`;

  const time24Parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dateInput);
  const hour = time24Parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = time24Parts.find((p) => p.type === 'minute')?.value || '00';
  const hhmm = `${hour === '24' ? '00' : hour}:${minute}`;

  const displayDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dateInput);

  const displayTime = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(dateInput);

  return {
    dateKey,
    hhmm,
    displayDate,
    displayDateTime: `${displayDate}, ${displayTime} PKT`,
  };
}

export function getPakistanDateKeyFromIso(isoString?: string): string {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return getPakistanNow(dt).dateKey;
}

export function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function isStoreDeliveryTimeFinished(
  restaurant: Restaurant,
  nowDate: Date = new Date()
): boolean {
  const closeMinutes = parseTimeToMinutes(restaurant.deliveryCloseTime);
  if (closeMinutes === null) return false;
  const openMinutes = parseTimeToMinutes(restaurant.deliveryOpenTime);
  const pkt = getPakistanNow(nowDate);
  const currentMinutes = parseTimeToMinutes(pkt.hhmm);
  if (currentMinutes === null) return false;

  // Normal daytime/evening window (e.g. 09:00 to 23:00): finished once current >= close
  if (openMinutes === null || openMinutes < closeMinutes) {
    return currentMinutes >= closeMinutes;
  }
  // Overnight window (e.g. 18:00 to 02:00): finished once current >= close AND current < open
  return currentMinutes >= closeMinutes && currentMinutes < openMinutes;
}

export function normalizePakistanWhatsAppDigits(phone?: string): string {
  const raw = (phone || '').replace(/[^\d+]/g, '');
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0092')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length >= 10) return `92${digits.slice(1)}`;
  if (digits.startsWith('3') && digits.length === 10) return `92${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const digits = normalizePakistanWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  if (!digits) return `https://wa.me/?text=${encoded}`;
  return `https://wa.me/${digits}?text=${encoded}`;
}

export interface StoreDayClosingSummary {
  restaurant: Restaurant;
  dateKey: string;
  generatedAtDisplay: string;
  orders: Order[];
  totalOrdersCount: number;
  grossSubtotalPkr: number;
  commissionRatePercent: number;
  platformFeeCutPkr: number;
  adDeductionsPkr: number;
  netPayablePkr: number;
}

export function computeStoreDayClosingSummary(
  restaurant: Restaurant,
  allOrders: Order[],
  dateKey: string,
  defaultCommissionPercent: number,
  adDeductionsPkr = 0
): StoreDayClosingSummary {
  const rate = Math.max(0, Math.min(50, defaultCommissionPercent));

  const dayOrders = allOrders
    .filter((order) => {
      if (order.restaurantId !== restaurant.id) return false;
      if (order.status === 'cancelled') return false;
      const orderDateKey = getPakistanDateKeyFromIso(order.createdAt);
      return orderDateKey === dateKey;
    })
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const grossSubtotalPkr = dayOrders.reduce((sum, o) => sum + Math.max(0, o.subtotalPkr || 0), 0);
  const platformFeeCutPkr = Math.round((grossSubtotalPkr * rate) / 100);
  const safeAd = Math.max(0, Math.round(adDeductionsPkr));
  const netPayablePkr = Math.max(0, grossSubtotalPkr - platformFeeCutPkr - safeAd);

  return {
    restaurant,
    dateKey,
    generatedAtDisplay: getPakistanNow().displayDateTime,
    orders: dayOrders,
    totalOrdersCount: dayOrders.length,
    grossSubtotalPkr,
    commissionRatePercent: rate,
    platformFeeCutPkr,
    adDeductionsPkr: safeAd,
    netPayablePkr,
  };
}

export function buildStoreDayClosingWhatsAppMessage(
  summary: StoreDayClosingSummary,
  hspOfficialWhatsapp: string
): string {
  const {
    restaurant,
    orders,
    totalOrdersCount,
    grossSubtotalPkr,
    commissionRatePercent,
    platformFeeCutPkr,
    adDeductionsPkr,
    netPayablePkr,
    generatedAtDisplay,
    dateKey,
  } = summary;

  const orderLines =
    orders.length > 0
      ? orders.map((order, idx) => {
          const itemAmount = Math.max(0, order.subtotalPkr || 0);
          const fee = Math.round((itemAmount * commissionRatePercent) / 100);
          const net = Math.max(0, itemAmount - fee);
          const statusTag = order.status === 'delivered' ? 'Delivered' : order.status.replace(/_/g, ' ');
          const payLabel =
            order.paymentMethod === 'COD'
              ? 'COD'
              : order.paymentMethod === 'WALLET'
                ? 'Wallet'
                : order.paymentMethod;
          return `${idx + 1}. Order #${order.orderCode} | Rs. ${itemAmount.toLocaleString()} | ${payLabel} | Fee: Rs. ${fee.toLocaleString()} | Net: Rs. ${net.toLocaleString()} (${statusTag})`;
        })
      : ['No orders recorded today.'];

  const payoutAccountLabel =
    restaurant.payoutAccountMethod === 'BANK'
      ? restaurant.payoutBankName || 'Bank Account'
      : restaurant.payoutAccountMethod || 'Registered Bank';

  const lines = [
    `*HSP DELIVERY — OFFICIAL DAY CLOSING REPORT*`,
    `From: HSP Official Desk (${hspOfficialWhatsapp})`,
    `Store: *${restaurant.name}*`,
    `Report Date: ${dateKey}`,
    `Generated: ${generatedAtDisplay}`,
    `Delivery Close Time: ${restaurant.deliveryCloseTime || 'End of Day'}`,
    `--------------------------------`,
    `*TOTAL ORDERS:* ${totalOrdersCount}`,
    ``,
    `*ORDER-WISE PAYMENT BREAKDOWN:*`,
    ...orderLines,
    `--------------------------------`,
    `Gross Order Sales: Rs. ${grossSubtotalPkr.toLocaleString()}`,
    `Total Platform Fee Cut (${commissionRatePercent}%): -Rs. ${platformFeeCutPkr.toLocaleString()}`,
    ...(adDeductionsPkr > 0 ? [`Banner / Ad Charges: -Rs. ${adDeductionsPkr.toLocaleString()}`] : []),
    `*FINAL DAY NET INCOME (PAYABLE): Rs. ${netPayablePkr.toLocaleString()}*`,
    `--------------------------------`,
    `Registered Payout Account: ${payoutAccountLabel} — ${restaurant.payoutAccountTitle || restaurant.name} (${restaurant.payoutAccountNumber || 'On file'})`,
    `Once HSP Office completes bank transfer, you will receive a payout confirmation message with date & time.`,
  ];

  return lines.join('\n');
}

export function buildSettlementPaidWhatsAppMessage(params: {
  restaurantName: string;
  amountPaidPkr: number;
  grossSalesPkr: number;
  platformFeePkr: number;
  adChargesPkr?: number;
  payoutMethod: string;
  payoutAccountTitle?: string;
  payoutAccountNumber?: string;
  referenceId?: string;
  settledAtIso?: string;
  hspOfficialWhatsapp: string;
}): string {
  const when = getPakistanNow(params.settledAtIso ? new Date(params.settledAtIso) : new Date()).displayDateTime;
  const lines = [
    `*HSP DELIVERY — DAY INCOME TRANSFERRED*`,
    `From: HSP Accounts Office (${params.hspOfficialWhatsapp})`,
    `Date & Time: ${when}`,
    `--------------------------------`,
    `Assalam-o-Alaikum *${params.restaurantName}*,`,
    ``,
    `Your day income of *Rs. ${params.amountPaidPkr.toLocaleString()}* has been sent to your registered bank / payout account.`,
    ``,
    `Payout Method: ${params.payoutMethod}`,
    ...(params.payoutAccountTitle ? [`Account Title: ${params.payoutAccountTitle}`] : []),
    ...(params.payoutAccountNumber ? [`Account / IBAN: ${params.payoutAccountNumber}`] : []),
    ...(params.referenceId ? [`Transaction Ref / TID: ${params.referenceId}`] : []),
    `--------------------------------`,
    `Gross Orders Settled: Rs. ${params.grossSalesPkr.toLocaleString()}`,
    `Platform Fee Cut: -Rs. ${params.platformFeePkr.toLocaleString()}`,
    ...(params.adChargesPkr && params.adChargesPkr > 0
      ? [`Ad Charges Deducted: -Rs. ${params.adChargesPkr.toLocaleString()}`]
      : []),
    `*Net Amount Transferred: Rs. ${params.amountPaidPkr.toLocaleString()}*`,
    `--------------------------------`,
    `Thank you for partnering with HSP Delivery.`,
  ];

  return lines.join('\n');
}
