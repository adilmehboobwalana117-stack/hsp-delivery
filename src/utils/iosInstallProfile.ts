import { getPublicAppOrigin } from './appDownload';

/**
 * Builds an Android Chrome Intent URI that jumps directly out of WhatsApp,
 * Facebook, Instagram, or camera in-app browsers straight into Google Chrome.
 */
export function getAndroidChromeIntentUrl(targetUrl: string): string {
  try {
    const parsed = new URL(targetUrl);
    const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
    const scheme = parsed.protocol.replace(':', '') || 'https';
    return `intent://${hostAndPath}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(
      targetUrl
    )};end`;
  } catch {
    return targetUrl;
  }
}

/**
 * Builds an iOS Safari direct handoff URL (`x-safari-https://`) so users
 * trapped in iOS Chrome, WhatsApp, or Instagram can jump straight into Safari.
 */
export function getIOSSafariDirectUrl(targetUrl: string): string {
  if (/^https:\/\//i.test(targetUrl)) {
    return targetUrl.replace(/^https:\/\//i, 'x-safari-https://');
  }
  if (/^http:\/\//i.test(targetUrl)) {
    return targetUrl.replace(/^http:\/\//i, 'x-safari-http://');
  }
  return targetUrl;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fetchAppleTouchIconBase64(): Promise<string> {
  try {
    const res = await fetch('/apple-touch-icon.png', { cache: 'force-cache' });
    if (!res.ok) return '';
    const buffer = await res.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  } catch {
    return '';
  }
}

/**
 * Generates and downloads a standards-compliant Apple iOS Home Screen Web Clip
 * configuration profile (`HSP-delivery-iOS.mobileconfig`) with the app icon and
 * full-screen standalone launch mode.
 */
export async function downloadIOSWebClipProfile(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const appOrigin = getPublicAppOrigin();
  const iconBase64 = await fetchAppleTouchIconBase64();

  const iconSection = iconBase64
    ? `      <key>Icon</key>
      <data>
${iconBase64}
      </data>\n`
    : '';

  const mobileConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconSection}      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>HSP delivery</string>
      <key>PayloadDescription</key>
      <string>Adds HSP delivery app icon directly to your iPhone or iPad Home Screen.</string>
      <key>PayloadDisplayName</key>
      <string>HSP delivery Web Clip</string>
      <key>PayloadIdentifier</key>
      <string>com.addeliverypk.hspdelivery.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>7B6E8C21-4E9A-4D25-8E3B-9C45A1F68D02</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(`${appOrigin}/`)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Official HSP delivery Home Screen App for iPhone and iPad.</string>
  <key>PayloadDisplayName</key>
  <string>HSP delivery App</string>
  <key>PayloadIdentifier</key>
  <string>com.addeliverypk.hspdelivery.profile</string>
  <key>PayloadOrganization</key>
  <string>HSP delivery</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>3F2504E0-4F89-41D3-9A0C-0305E82C3301</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;

  try {
    const blob = new Blob([mobileConfigXml], {
      type: 'application/x-apple-aspen-config',
    });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = 'HSP-delivery-iOS.mobileconfig';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return true;
  } catch {
    return false;
  }
}
