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
 * Canonical public URL encoded inside every HSP delivery QR code and share link.
 * Opening this link triggers the Instant Install Screen on Android and iOS.
 */
export function getPublicAppDownloadUrl(): string {
  return `${getPublicAppOrigin()}/?download=1`;
}

/**
 * Direct top-level auto-install handoff URL used when breaking out of
 * embedded frames (like AI Studio share wrappers) or in-app webviews.
 */
export function getDirectAutoInstallUrl(): string {
  return `${getPublicAppOrigin()}/?install=1`;
}

/**
 * Self-contained black-and-gold HSP delivery logo badge rendered cleanly inside
 * the center of Level-H QR codes (on screen, in print posters, and in PNG exports).
 * Uses only inline SVG primitives so it works 100% offline and renders crisply on canvas.
 */
const HSP_QR_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <defs>
    <linearGradient id="hspGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#FACC15"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
    <linearGradient id="hspDark" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#18150E"/>
      <stop offset="100%" stop-color="#07070A"/>
    </linearGradient>
  </defs>
  <!-- Crisp white outer halo separating logo cleanly from QR modules -->
  <rect x="0" y="0" width="160" height="160" rx="34" fill="#FFFFFF"/>
  <!-- Deep obsidian badge plate with gold trim -->
  <rect x="8" y="8" width="144" height="144" rx="28" fill="url(#hspDark)" stroke="url(#hspGold)" stroke-width="6"/>
  <rect x="16" y="16" width="128" height="128" rx="21" fill="none" stroke="#FACC15" stroke-width="1.5" opacity="0.45"/>
  <!-- Express delivery lightning emblem -->
  <path d="M84 25 L66 51 L80 51 L73 72 L96 44 L82 44 Z" fill="url(#hspGold)"/>
  <!-- Brand Name: HSP -->
  <text x="80" y="106" text-anchor="middle" font-family="Arial Black, Poppins, Helvetica, sans-serif" font-weight="900" font-size="38" letter-spacing="1.5" fill="url(#hspGold)">HSP</text>
  <!-- High-contrast gold banner: DELIVERY -->
  <rect x="26" y="114" width="108" height="24" rx="12" fill="url(#hspGold)"/>
  <text x="80" y="131" text-anchor="middle" font-family="Arial, Poppins, Helvetica, sans-serif" font-weight="800" font-size="13.5" letter-spacing="2" fill="#07070A">DELIVERY</text>
</svg>`;

export const HSP_QR_LOGO_SVG_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  HSP_QR_LOGO_SVG
)}`;
