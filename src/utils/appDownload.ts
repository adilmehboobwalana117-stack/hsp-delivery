/**
 * Public App Download URL & Branded HSP delivery QR Emblem Utilities
 *
 * Ensures QR codes and share links NEVER point to private developer preview URLs
 * (such as `ais-dev-*` or `localhost`) that require developer login on customer phones.
 */

export const PUBLIC_SHARED_APP_ORIGIN =
  'https://ais-pre-jjyvyo7m4unbdm4dz4upjq-756142993760.asia-southeast1.run.app';

/**
 * Returns true if the current browser location is a private developer preview
 * or local dev server that external phones cannot open directly.
 */
export function isPrivatePreviewHost(): boolean {
  if (typeof window === 'undefined' || !window.location?.hostname) {
    return false;
  }
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.startsWith('ais-dev-') ||
    host.endsWith('.local')
  );
}

/**
 * Resolves the canonical public origin for QR codes and shareable app links.
 * - On private dev hosts (`ais-dev-*`, `localhost`), resolves to the public Shared App URL.
 * - On the public Shared App URL or any deployed custom domain (e.g. `addeliverypk.com`),
 *   uses `window.location.origin`.
 */
export function getPublicAppOrigin(): string {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return PUBLIC_SHARED_APP_ORIGIN;
  }
  if (isPrivatePreviewHost()) {
    return PUBLIC_SHARED_APP_ORIGIN;
  }
  return window.location.origin.replace(/\/+$/, '');
}

/**
 * Canonical public 1-click install URL encoded inside every HSP delivery QR code,
 * PNG card, print poster, and share link. Scanning opens the 1-Click Installer
 * immediately on Android, iPhone/iPad, and Desktop.
 */
export function getPublicAppDownloadUrl(): string {
  return `${getPublicAppOrigin()}/?install=1`;
}

/**
 * Direct top-level auto-install handoff URL used when breaking out of
 * embedded frames (like AI Studio share wrappers) or in-app webviews.
 */
export function getDirectAutoInstallUrl(): string {
  return `${getPublicAppOrigin()}/?install=1`;
}

/**
 * Official HSP delivery emblem uploaded by the brand owner (Multani archway in Royal Blue,
 * Turquoise & Heritage Gold on crisp ivory). Served both in full resolution and as the
 * optimized 192px app icon for QR badges, headers, and install modals.
 */
export const HSP_APP_ICON_URL = '/assets/aistudio/1795374818957_53dbc34d.png';
export const HSP_QR_LOGO_SVG_DATA_URI = '/pwa-192x192.png';

