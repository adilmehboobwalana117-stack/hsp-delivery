import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getDirectAutoInstallUrl } from '../utils/appDownload';
import { getAndroidChromeIntentUrl, getIOSSafariDirectUrl } from '../utils/iosInstallProfile';

interface PWAInstallButtonProps {
  onInstalledRolePrompt?: () => void;
  className?: string;
}

const BUTTON_BASE_CLASSES =
  'inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 active:scale-[0.98] shadow-[0_4px_18px_rgba(245,158,11,0.3)] transition-all whitespace-nowrap shrink-0 disabled:opacity-70';

/**
 * Smart Device-Aware Install App Button (shown inline beside the top search bar).
 *
 * - Top-level Android/Desktop Chromium (prompt ready): Fires native 1-tap OS install dialog immediately.
 * - Framed Share Link / Preview Iframe: Breaks out directly on tap #1 to the top-level installable origin (`/?install=1`).
 * - Android In-App Browser (WhatsApp/Facebook/Instagram): Launches straight into Google Chrome via Android Intent URI.
 * - iPhone/iPad outside Safari: Launches straight into Safari (`x-safari-https://`) on tap #1.
 * - iPhone/iPad inside Safari or Top-Level Fallback: Opens the streamlined device-aware installer sheet.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onInstalledRolePrompt,
  className = '',
}) => {
  const {
    isInstallable,
    isInstalled,
    isEmbeddedIframe,
    isAndroid,
    isIOS,
    isInAppBrowser,
    isIOSSafari,
    installStatus,
    install,
    openInstallModal,
  } = usePWAInstall();

  // Hide install button once running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  const directInstallUrl = getDirectAutoInstallUrl();
  const combinedClasses = `${BUTTON_BASE_CLASSES} ${className}`.trim();

  // 1. Inside an embedded frame (such as AI Studio's published share wrapper or preview):
  //    Browsers forbid beforeinstallprompt inside iframes — break out directly on first tap!
  if (isEmbeddedIframe) {
    const breakoutHref =
      isAndroid && isInAppBrowser
        ? getAndroidChromeIntentUrl(directInstallUrl)
        : isIOS && !isIOSSafari
          ? getIOSSafariDirectUrl(directInstallUrl)
          : directInstallUrl;

    return (
      <a
        href={breakoutHref}
        target="_blank"
        rel="noopener noreferrer"
        className={combinedClasses}
      >
        <Download className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
        <span>Install App</span>
      </a>
    );
  }

  // 2. Android In-App Browser (WhatsApp, Facebook, Instagram, Camera WebView):
  //    Hand off directly to Google Chrome on tap #1.
  if (isAndroid && isInAppBrowser) {
    return (
      <a href={getAndroidChromeIntentUrl(directInstallUrl)} className={combinedClasses}>
        <Download className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
        <span>Install App</span>
      </a>
    );
  }

  // 3. iPhone / iPad outside Safari (Chrome on iOS, WhatsApp, Instagram):
  //    Hand off directly to Safari on tap #1.
  if (isIOS && !isIOSSafari) {
    return (
      <a href={getIOSSafariDirectUrl(directInstallUrl)} className={combinedClasses}>
        <Download className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
        <span>Install App</span>
      </a>
    );
  }

  // 4. Top-level Android Chrome / Edge / Samsung / Desktop / iOS Safari:
  //    Fire native 1-tap installer immediately when ready, otherwise open device-aware sheet.
  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        onInstalledRolePrompt?.();
      }
      if (outcome !== 'unavailable') {
        return;
      }
    }
    openInstallModal('button');
  };

  return (
    <button
      type="button"
      disabled={installStatus === 'prompting'}
      onClick={handleClick}
      className={combinedClasses}
    >
      <Download className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
      <span>{installStatus === 'prompting' ? 'Installing...' : 'Install App'}</span>
    </button>
  );
};
