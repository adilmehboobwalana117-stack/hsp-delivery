import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getDirectAutoInstallUrl, HSP_QR_LOGO_SVG_DATA_URI } from '../utils/appDownload';
import {
  downloadIOSWebClipProfile,
  getAndroidChromeIntentUrl,
  getIOSSafariDirectUrl,
} from '../utils/iosInstallProfile';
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
    alreadyInstalledOnDevice,
    isWaitingForPrompt,
    isIOS,
    isAndroid,
    platform,
    deviceLabel,
    isEmbeddedIframe,
    isInAppBrowser,
    isIOSSafari,
    installStatus,
    install,
  } = usePWAInstall();

  const [copiedLink, setCopiedLink] = useState(false);
  const [iosProfileDownloading, setIosProfileDownloading] = useState(false);
  const [iosProfileDownloaded, setIosProfileDownloaded] = useState(false);

  if (!installModalOpen) {
    return null;
  }

  const directInstallUrl = getDirectAutoInstallUrl();
  const chromeIntentUrl = getAndroidChromeIntentUrl(directInstallUrl);
  const safariDirectUrl = getIOSSafariDirectUrl(directInstallUrl);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(directInstallUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleNativeInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted') {
      closeInstallModal();
      onContinueToApp(true);
    }
  };

  const handleIOSOneTapProfile = async () => {
    setIosProfileDownloading(true);
    try {
      const ok = await downloadIOSWebClipProfile();
      if (ok) {
        setIosProfileDownloaded(true);
      }
    } finally {
      setIosProfileDownloading(false);
    }
  };

  const handleDismissToApp = () => {
    closeInstallModal();
    onContinueToApp(false);
  };

  const showPreparingState =
    !isInstalled &&
    !isInstallable &&
    !alreadyInstalledOnDevice &&
    !isEmbeddedIframe &&
    !isInAppBrowser &&
    !isIOS &&
    isWaitingForPrompt;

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

        {/* Modal Header with Automatic Device & OS Detection */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-6 pb-4 border-b border-zinc-800/80 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#F9F9F6] border-2 border-[#E2B743] p-0.5 shrink-0 shadow-md overflow-hidden">
              <img
                src={HSP_QR_LOGO_SVG_DATA_URI}
                alt="HSP delivery logo"
                className="w-full h-full rounded-[13px] object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-amber-400">
                {installModalSource === 'qr'
                  ? '1-Click QR Download · Official App'
                  : installModalSource === 'handoff'
                    ? '1-Click Device Installer'
                    : 'Official App Installer'}
              </p>
              <h2
                id="hsp-instant-install-title"
                className="text-lg sm:text-xl font-display font-bold text-white leading-tight truncate"
              >
                Install HSP delivery
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 truncate">
                Detected: {deviceLabel}
              </p>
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
              {/* Clean unboxed highlights */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                <span>Fast local ordering</span>
                <span aria-hidden="true">·</span>
                <span>Live GPS tracking</span>
                <span aria-hidden="true">·</span>
                <span>Auto-updates</span>
                <span aria-hidden="true">·</span>
                <span>Works offline</span>
              </div>

              {/* CASE 1: Native 1-Tap Install Ready (Android Chrome/Edge/Samsung or Desktop Chromium) */}
              {isInstallable && (
                <div className="rounded-2xl bg-zinc-900/80 border border-amber-500/35 p-4 space-y-2">
                  <p className="text-sm font-semibold text-amber-300">
                    Ready for 1-Tap Direct Install
                  </p>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Tap <strong className="text-white">Install HSP delivery Now</strong> below to
                    install the app directly onto your {deviceLabel} Home Screen.
                  </p>
                </div>
              )}

              {/* CASE 1B: Top-level Chromium live readiness check (waiting briefly for beforeinstallprompt) */}
              {showPreparingState && (
                <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 flex items-center gap-3.5">
                  <Loader2 className="w-5 h-5 text-amber-400 animate-spin shrink-0" />
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-semibold text-white">
                      Preparing 1-tap installer...
                    </p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Connecting to your {deviceLabel} installer so you can install in one tap.
                    </p>
                  </div>
                </div>
              )}

              {/* CASE 1C: Already installed on this phone (detected via Chrome Installed Related Apps) */}
              {!isInstallable && !showPreparingState && alreadyInstalledOnDevice && (
                <div className="rounded-2xl bg-zinc-900/85 border border-emerald-500/35 p-4 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-emerald-300">
                        Already Installed on Your Device
                      </p>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        HSP delivery is already installed on your phone. Open the{' '}
                        <strong className="text-white">HSP delivery</strong> icon from your Home
                        Screen or App Drawer, or continue right here in your browser.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* CASE 2: Embedded Frame Fallback */}
              {!isInstallable && isEmbeddedIframe && (
                <div className="rounded-2xl bg-zinc-900/90 border border-amber-500/35 p-4 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ExternalLink className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-amber-300">
                        Open Direct App Link for 1-Tap Install
                      </p>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        Tap <strong className="text-white">Launch Direct Installer</strong> below to
                        open HSP delivery outside the preview frame and trigger 1-tap device
                        installation.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* CASE 3: Android In-App Browser (WhatsApp, Facebook, Instagram, Camera WebView) */}
              {!isInstallable && !isEmbeddedIframe && isAndroid && isInAppBrowser && (
                <div className="rounded-2xl bg-zinc-900/90 border border-amber-500/35 p-4 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ExternalLink className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-amber-300">
                        Open in Google Chrome for 1-Tap Android Install
                      </p>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        In-app browsers block direct installation. Tap{' '}
                        <strong className="text-white">Open in Chrome to Install</strong> below so
                        Android can install HSP delivery directly onto your Home Screen.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* CASE 4: iPhone / iPad OUTSIDE Safari (WhatsApp, Instagram, Chrome on iOS) */}
              {!isInstallable && !isEmbeddedIframe && isIOS && !isIOSSafari && (
                <div className="rounded-2xl bg-zinc-900/90 border border-amber-500/35 p-4 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ExternalLink className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-amber-300">
                        Open Directly in Safari to Install on iPhone / iPad
                      </p>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        Apple requires Safari to install apps to your Home Screen. Tap{' '}
                        <strong className="text-white">Open Directly in Safari</strong> below (or
                        copy the link into Safari) for one-tap installation.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* CASE 5: iPhone / iPad IN Safari — 1-Tap iOS Profile + Built-in Share Guide */}
              {!isInstallable && !isEmbeddedIframe && isIOS && isIOSSafari && (
                <div className="space-y-3.5">
                  <div className="rounded-2xl bg-zinc-900/85 border border-amber-500/35 p-4 space-y-2">
                    <p className="text-sm font-semibold text-amber-300">
                      1-Tap iPhone / iPad Installer
                    </p>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      Tap <strong className="text-white">Install on iPhone / iPad</strong> below to
                      download the official HSP delivery Home Screen profile, then tap{' '}
                      <strong className="text-white">Allow</strong> →{' '}
                      <strong className="text-white">Settings</strong> →{' '}
                      <strong className="text-white">Profile Downloaded</strong> →{' '}
                      <strong className="text-white">Install</strong>.
                    </p>
                    {iosProfileDownloaded && (
                      <p className="text-xs font-semibold text-emerald-400 pt-1">
                        Profile ready — tap Allow above, then open Settings → Profile Downloaded to
                        finish installing HSP delivery.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-zinc-400">
                      Or add directly from Safari toolbar (3 taps)
                    </p>
                    <ol className="divide-y divide-zinc-800/90 rounded-2xl bg-zinc-900/70 border border-zinc-800 overflow-hidden">
                      <li className="p-3 flex items-center gap-3 min-h-[48px]">
                        <span className="w-6 h-6 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                          1
                        </span>
                        <span className="flex-1 text-xs text-zinc-200">
                          Tap <strong className="text-white">Share</strong> in Safari&apos;s bottom
                          bar.
                        </span>
                        <Share className="w-4 h-4 text-amber-400 shrink-0" />
                      </li>
                      <li className="p-3 flex items-center gap-3 min-h-[48px]">
                        <span className="w-6 h-6 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                          2
                        </span>
                        <span className="flex-1 text-xs text-zinc-200">
                          Tap <strong className="text-white">Add to Home Screen</strong>.
                        </span>
                        <PlusSquare className="w-4 h-4 text-amber-400 shrink-0" />
                      </li>
                      <li className="p-3 flex items-center gap-3 min-h-[48px]">
                        <span className="w-6 h-6 rounded-full bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                          3
                        </span>
                        <span className="flex-1 text-xs text-zinc-200">
                          Tap <strong className="text-white">Add</strong> —{' '}
                          <strong className="text-amber-300">HSP delivery</strong> installs right to
                          your Home Screen.
                        </span>
                        <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                      </li>
                    </ol>
                  </div>
                </div>
              )}

              {/* CASE 6: Android / Desktop fallback when native prompt wasn't offered (e.g. already installed or previously dismissed) */}
              {!isInstallable &&
                !showPreparingState &&
                !alreadyInstalledOnDevice &&
                !isEmbeddedIframe &&
                !isInAppBrowser &&
                !isIOS && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-amber-300">
                      {installStatus === 'dismissed'
                        ? 'Install anytime from your browser menu'
                        : isAndroid
                          ? 'If already installed, open from Home Screen — or install via Chrome menu'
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
                          <strong className="text-amber-300">HSP delivery</strong> directly from
                          your Home Screen.
                        </div>
                        <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                      </li>
                    </ol>
                  </div>
                )}

              {/* Desktop / Preview Companion QR for instant mobile camera scanning */}
              {(platform === 'desktop' || isEmbeddedIframe) && (
                <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-4 flex items-center gap-4">
                  <div className="p-1.5 rounded-xl bg-white border border-amber-400 shrink-0">
                    <BrandedHSPQRCode value={directInstallUrl} size={108} />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-bold text-white">Scan with Android or iPhone</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Point your phone camera at this HSP delivery QR code to open and install
                      directly on your phone.
                    </p>
                  </div>
                </div>
              )}

              {/* Direct Public Download Link Copy Row */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400">
                  Direct top-level install link (share directly for 1-tap install)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={directInstallUrl}
                    aria-label="Direct top-level install link"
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
          ) : showPreparingState ? (
            <>
              <button
                type="button"
                disabled
                className="w-full min-h-[48px] px-5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-300 text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Loader2 className="w-4 h-4 animate-spin" />
                Preparing 1-Tap Installer...
              </button>
              <button
                type="button"
                onClick={handleDismissToApp}
                className="w-full min-h-[44px] px-4 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-semibold hover:text-white hover:border-zinc-700 transition-colors"
              >
                Continue in Browser
              </button>
            </>
          ) : isEmbeddedIframe ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={directInstallUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4 stroke-[2.5]" />
                Launch Direct Installer
              </a>
              <button
                type="button"
                onClick={handleDismissToApp}
                className="sm:w-auto min-h-[48px] px-5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-sm font-bold hover:border-amber-400/50 transition-colors"
              >
                Close
              </button>
            </div>
          ) : isAndroid && isInAppBrowser ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={chromeIntentUrl}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4 stroke-[2.5]" />
                Open in Chrome to Install
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="sm:w-auto min-h-[48px] px-5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-sm font-bold hover:border-amber-400/50 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {copiedLink ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-amber-400" />
                )}
                {copiedLink ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          ) : isIOS && !isIOSSafari ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={safariDirectUrl}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4 stroke-[2.5]" />
                Open Directly in Safari
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="sm:w-auto min-h-[48px] px-5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-sm font-bold hover:border-amber-400/50 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {copiedLink ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-amber-400" />
                )}
                {copiedLink ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          ) : isIOS && isIOSSafari ? (
            <>
              <button
                type="button"
                disabled={iosProfileDownloading}
                onClick={handleIOSOneTapProfile}
                className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-70"
              >
                <Download className="w-4 h-4 stroke-[2.5]" />
                {iosProfileDownloading
                  ? 'Preparing iOS Installer...'
                  : iosProfileDownloaded
                    ? 'Download iOS Profile Again'
                    : 'Install on iPhone / iPad (1-Tap)'}
              </button>
              <button
                type="button"
                onClick={handleDismissToApp}
                className="w-full min-h-[44px] px-4 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-semibold hover:text-white hover:border-zinc-700 transition-colors"
              >
                Continue in Safari
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleDismissToApp}
              className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              Continue to App
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
