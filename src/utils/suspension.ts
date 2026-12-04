export interface SuspendableRecord {
  suspendedUntil?: string;
  suspendedAt?: string;
  suspensionReason?: string;
  suspendedByEmail?: string;
}

export interface SuspensionPreset {
  id: string;
  label: string;
  amount: number;
  unit: 'hours' | 'days';
}

export const SUSPENSION_PRESETS: SuspensionPreset[] = [
  { id: '6h', label: '6 Hours', amount: 6, unit: 'hours' },
  { id: '12h', label: '12 Hours', amount: 12, unit: 'hours' },
  { id: '24h', label: '24 Hours', amount: 24, unit: 'hours' },
  { id: '3d', label: '3 Days', amount: 3, unit: 'days' },
  { id: '7d', label: '7 Days', amount: 7, unit: 'days' },
  { id: '14d', label: '14 Days', amount: 14, unit: 'days' },
  { id: '30d', label: '30 Days', amount: 30, unit: 'days' },
];

export const RIDER_SUSPENSION_REASONS: string[] = [
  'Repeated late deliveries or missed dispatch acceptance',
  'Unsettled COD cash collection balance at HSP Office',
  'Customer complaint or conduct policy violation',
  'Missing delivery verification photo proof',
  'Temporary safety or CNIC/vehicle document re-verification',
];

export const BUSINESS_SUSPENSION_REASONS: string[] = [
  'Repeated order rejections or post-acceptance cancellations',
  'Unresolved customer food/item quality complaints',
  'Pending payout reconciliation or policy compliance review',
  'Inaccurate menu pricing or prolonged unresponsiveness',
  'Temporary store CNIC / verification document review',
];

export function getSuspensionExpiryMs(suspendedUntil?: string | null): number | null {
  if (!suspendedUntil || typeof suspendedUntil !== 'string') return null;
  const parsed = Date.parse(suspendedUntil);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isAccountSuspended(
  record?: SuspendableRecord | null,
  nowMs: number = Date.now()
): boolean {
  const expiryMs = getSuspensionExpiryMs(record?.suspendedUntil);
  return expiryMs !== null && expiryMs > nowMs;
}

export function getSuspensionRemainingMs(
  suspendedUntil?: string | null,
  nowMs: number = Date.now()
): number {
  const expiryMs = getSuspensionExpiryMs(suspendedUntil);
  if (expiryMs === null) return 0;
  return Math.max(0, expiryMs - nowMs);
}

export function formatSuspensionRemaining(
  suspendedUntil?: string | null,
  nowMs: number = Date.now(),
  includeSeconds = false
): string {
  const remainingMs = getSuspensionRemainingMs(suspendedUntil, nowMs);
  if (remainingMs <= 0) return 'Expired';

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return includeSeconds
      ? `${days}d ${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
      : `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return includeSeconds
      ? `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
      : `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return includeSeconds
      ? `${minutes}m ${String(seconds).padStart(2, '0')}s`
      : `${minutes}m`;
  }
  return `${Math.max(1, seconds)}s`;
}

export function formatSuspensionUntilDate(suspendedUntil?: string | null): string {
  const expiryMs = getSuspensionExpiryMs(suspendedUntil);
  if (expiryMs === null) return '';
  try {
    return new Date(expiryMs).toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return new Date(expiryMs).toISOString();
  }
}

export function computeSuspendedUntilIso(
  amount: number,
  unit: 'hours' | 'days',
  baseMs: number = Date.now()
): string {
  const cleanAmount = Math.max(1, Math.round(Number(amount) || 1));
  const maxHours = 365 * 24;
  const totalHours = Math.min(maxHours, unit === 'days' ? cleanAmount * 24 : cleanAmount);
  return new Date(baseMs + totalHours * 3600 * 1000).toISOString();
}
