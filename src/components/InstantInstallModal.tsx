import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getPublicAppDownloadUrl, HSP_QR_LOGO_SVG_DATA_URI } from '../utils/appDownload';
import { BrandedHSPQRCode } from './BrandedHSPQRCode';

interface InstantInstallModalProps {
  onContinueToApp: (afterInstall?: boolean) => void;
}

export const InstantInstallModal: React.FC<InstantInstallModalProps> = ({
  onContinueToApp,
}) => {
  const {
    installModalOpen,
    installModalSource,
    closeInstallModal,
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    platform,
    isInAppBrowser,
    isIOSSafari,
    installStatus,
    install,
  } = usePWAInstall();

  const [copiedLink, setCopiedLink] = useState(false);

  if (!installModalOpen) {
    return null;
  }

  const downloadUrl = getPublicAppDownloadUrl();

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(downloadUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleNativeInstall = async () => {
    const accepted = await install();
    if (accepted) {
      closeInstallModal();
      onContinueToApp(true);
    }
  };

  const handleDismissToApp = () => {
    closeInstallModal();
    onContinueToApp(false);
  };

  const deviceSummary = isIOS
    ? isIOSSafari
      ? 'iPhone & iPad · Safari Home Screen Install'
      : 'iPhone & iPad · Open in Safari to Install'
    : isAndroid
      ? isInAppBrowser
        ? 'Android · Open in Chrome to Install'
        : 'Android · Direct Home Screen Install'
      : 'Android & iOS · Direct App Install';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hsp-instant-install-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B0B11] border-t sm:border border-zinc-800 shadow-2xl text-white overflow-hidden">
        {/* Mobile Sheet Grab Handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        {/* Modal Header */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-6 pb-4 border-b border-zinc-800/80 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={HSP_QR_LOGO_SVG_DATA_URI}
              alt="HSP delivery logo"
              className="w-12 h-12 rounded-2xl shrink-0 shadow-md"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-amber-400">
                {installModalSource === 'qr'
                  ? 'QR Code Verified · Official App'
                  : 'Official App Installer'}
              </p>
              <h2
                id="hsp-instant-install-title"
                className="text-lg sm:text-xl font-display font-bold text-white leading-tight truncate"
              >
                Install HSP delivery
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">{deviceSummary}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismissToApp}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors shrink-0"
            aria-label="Close install screen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Instructional Body */}
        <div className="px-5 sm:px-6 py-5 overflow-y-auto space-y-5 flex-1">
          {isInstalled ? (
            <div className="space-y-2 text-center py-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h3 className="text-base font-bold text-white">
                HSP delivery is already installed
              </h3>
              <p className="text-sm text-zinc-400">
                You are running the installed app. Tap below to pick your role or start ordering.
              </p>
            </div>
          ) : (
            <>
              {/* Quick Highlights (unboxed clean typography) */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                <span>Fast local ordering</span>
                <span aria-hidden="true">·</span>
                <span>Live GPS tracking</span>
                <span aria-hidden="true">·</span>
                <span>Works offline</span>
                <span aria-hidden="true">·</span>
                <span>No app store required</span>
              </div>

              {/* CASE 1: Native 1-Tap Install Ready (Android Chrome/Edge/Samsung or Desktop Chromium) */}
              {isInstallable && (
                <div className="rounded-2xl bg-zinc-900/80 border border-amber-500/30 p-4 space-y-2">
                  <p className="text-sm font-semibold text-white">
                    Ready for 1-Tap Installation
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Tap <strong className="text-amber-300">Install HSP delivery Now</strong> below
                    to place the HSP delivery app icon directly on your Home Screen. It takes under
                    5 seconds and stays automatically updated.
                  </p>
                </div>
              )}

              {/* CASE 2: Opened Inside an In-App Browser (WhatsApp, Facebook, Instagram, Camera WebView) */}
              {!isInstallable && isInAppBrowser && (
                <div className="rounded-2xl bg-zinc-900/90 border border-amber-500/35 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ExternalLink className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-amber-300">
                        Open in {isIOS ? 'Safari' : 'Chrome'} to Install Directly
                      </p>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        In-app browsers (WhatsApp, Facebook, Instagram, or camera viewers) block
                        direct app installation.
                      </p>
                    </div>
                  </div>
                  <ol className="space-y-2.5 text-xs text-zinc-200 pt-1">
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span className="pt-0.5">
                        {isIOS
                          ? 'Tap the Safari compass icon (bottom right) or the ⋯ menu and select Open in Safari.'
                          : 'Tap the ⋮ menu in the top-right corner and select Open in Chrome.'}
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span className="pt-0.5">
                        {isIOS
                          ? 'In Safari, tap Share and choose Add to Home Screen.'
                          : 'In Chrome, tap Install HSP delivery Now for 1-tap Home Screen install.'}
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* CASE 3: iPhone / iPad Safari */}
              {!isInstallable && !isInAppBrowser && isIOS && isIOSSafari && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-amber-300">
                    Install on iPhone / iPad in 3 quick taps
                  </p>
                  <ol className="divide-y divide-zinc-800/90 rounded-2xl bg-zinc-900/70 border border-zinc-800 overflow-hidden">
                    <li className="p-3.5 flex items-center gap-3.5 min-h-[56px]">
                      <span className="w-7 h-7 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div className="flex-1 text-xs text-zinc-200 leading-relaxed">
                        Tap the <strong className="text-white">Share</strong> button at the bottom
                        of Safari.
                      </div>
                      <Share className="w-5 h-5 text-amber-400 shrink-0" />
                    </li>
                    <li className="p-3.5 flex items-center gap-3.5 min-h-[56px]">
                      <span className="w-7 h-7 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="flex-1 text-xs text-zinc-200 leading-relaxed">
                        Scroll down and tap{' '}
                        <strong className="text-white">Add to Home Screen</strong>.
                      </div>
                      <PlusSquare className="w-5 h-5 text-amber-400 shrink-0" />
                    </li>
                    <li className="p-3.5 flex items-center gap-3.5 min-h-[56px]">
                      <span className="w-7 h-7 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div className="flex-1 text-xs text-zinc-200 leading-relaxed">
                        Tap <strong className="text-white">Add</strong> in the top right —{' '}
                        <strong className="text-amber-300">HSP delivery</strong> appears on your
                        Home Screen.
                      </div>
                      <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" />
                    </li>
                  </ol>
                </div>
              )}

              {/* CASE 4: iPhone / iPad Non-Safari (Chrome / Firefox / Edge on iOS) */}
              {!isInstallable && !isInAppBrowser && isIOS && !isIOSSafari && (
                <div className="rounded-2xl bg-zinc-900/80 border border-amber-500/30 p-4 space-y-3">
                  <p className="text-sm font-semibold text-amber-300">
                    Open in Safari to Install on iPhone / iPad
                  </p>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Apple only allows Home Screen app installation from Safari. Copy the link below,
                    open it in Safari, then tap <strong className="text-white">Share</strong> →{' '}
                    <strong className="text-white">Add to Home Screen</strong>.
                  </p>
                </div>
              )}

              {/* CASE 5: Android / Desktop fallback when native prompt hasn't fired or was dismissed */}
              {!isInstallable && !isInAppBrowser && !isIOS && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-amber-300">
                    {installStatus === 'dismissed'
                      ? 'Install anytime from your browser menu'
                      : isAndroid
                        ? 'Install on Android in 3 quick taps'
                        : 'Install on Desktop or Scan on Your Phone'}
                  </p>
                  <ol className="divide-y divide-zinc-800/90 rounded-2xl bg-zinc-900/70 border border-zinc-800 overflow-hidden">
                    <li className="p-3.5 flex items-center gap-3.5 min-h-[52px]">
                      <span className="w-7 h-7 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div className="flex-1 text-xs text-zinc-200 leading-relaxed">
                        Tap the browser menu (<strong className="text-white">⋮</strong>) in the
                        top-right corner of Chrome or Edge.
                      </div>
                      <MoreVertical className="w-4 h-4 text-amber-400 shrink-0" />
                    </li>
                    <li className="p-3.5 flex items-center gap-3.5 min-h-[52px]">
                      <span className="w-7 h-7 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="flex-1 text-xs text-zinc-200 leading-relaxed">
                        Select <strong className="text-white">Install app</strong> or{' '}
                        <strong className="text-white">Add to Home screen</strong>.
                      </div>
                      <Download className="w-4 h-4 text-amber-400 shrink-0" />
                    </li>
                    <li className="p-3.5 flex items-center gap-3.5 min-h-[52px]">
                      <span className="w-7 h-7 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div className="flex-1 text-xs text-zinc-200 leading-relaxed">
                        Tap <strong className="text-white">Install</strong> — open{' '}
                        <strong className="text-amber-300">HSP delivery</strong> from your Home
                        Screen.
                      </div>
                      <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                    </li>
                  </ol>
                </div>
              )}

              {/* Desktop Companion QR so desktop users can scan directly onto their phone */}
              {platform === 'desktop' && (
                <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-4 flex items-center gap-4">
                  <div className="p-1.5 rounded-xl bg-white border border-amber-400 shrink-0">
                    <BrandedHSPQRCode value={downloadUrl} size={108} />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-bold text-white">Scan with Android or iPhone</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Point your phone camera at this HSP delivery QR code to open the direct mobile
                      installer right away.
                    </p>
                  </div>
                </div>
              )}

              {/* Direct Public Download Link Copy Row */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400">
                  Direct public install link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={downloadUrl}
                    aria-label="Direct public install link"
                    className="flex-1 min-w-0 h-11 px-3 text-xs font-mono-tabular rounded-xl bg-zinc-900 border border-zinc-800 text-amber-200 truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="min-h-[44px] px-3.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-100 text-xs font-semibold hover:border-amber-400/60 inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    {copiedLink ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4 text-amber-400" />
                    )}
                    {copiedLink ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Bottom Thumb-Zone Action Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-zinc-800/80 bg-[#0B0B11] space-y-2.5 shrink-0 pb-safe">
          {isInstalled ? (
            <button
              type="button"
              onClick={handleDismissToApp}
              className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4 stroke-[2.5]" />
              Continue to HSP delivery
            </button>
          ) : isInstallable ? (
            <>
              <button
                type="button"
                disabled={installStatus === 'prompting'}
                onClick={handleNativeInstall}
                className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-70"
              >
                <Download className="w-4 h-4 stroke-[2.5]" />
                {installStatus === 'prompting'
                  ? 'Opening Installer...'
                  : 'Install HSP delivery Now'}
              </button>
              <button
                type="button"
                onClick={handleDismissToApp}
                className="w-full min-h-[44px] px-4 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-semibold hover:text-white hover:border-zinc-700 transition-colors"
              >
                Continue in Browser
              </button>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2.5">
              {(isInAppBrowser || (isIOS && !isIOSSafari)) && (
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex-1 min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
                >
                  {copiedLink ? (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  ) : (
                    <Copy className="w-4 h-4 stroke-[2.5]" />
                  )}
                  {copiedLink
                    ? 'Link Copied!'
                    : isIOS
                      ? 'Copy Link for Safari'
                      : 'Copy Link for Chrome'}
                </button>
              )}
              <button
                type="button"
                onClick={handleDismissToApp}
                className={`flex-1 min-h-[48px] px-5 rounded-xl text-sm font-bold transition-all inline-flex items-center justify-center gap-2 ${
                  isInAppBrowser || (isIOS && !isIOSSafari)
                    ? 'bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-amber-400/50'
                    : 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 font-extrabold hover:brightness-105'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                Continue to App
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
