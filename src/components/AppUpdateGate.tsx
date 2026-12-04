import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  applyUpdateAndReload,
  checkForAppUpdate,
  cleanUpdateQueryParam,
  type AppUpdateCheckResult,
} from '../utils/appUpdater';
import { HSP_QR_LOGO_SVG_DATA_URI } from '../utils/appDownload';

type GateStage = 'checking' | 'updating' | 'ready';

interface AppUpdateGateProps {
  children: React.ReactNode;
}

/**
 * Mandatory Pre-Open Update Gate for Installed Devices (Android & iOS PWAs).
 *
 * - On startup (production + online), checks for a newer release BEFORE opening the app.
 * - If an update exists, locks the launch screen, installs the latest bundle, and reloads
 *   automatically so already-installed devices never run an outdated version.
 * - When the user resumes the installed app from background, wakes from iOS bfcache,
 *   or reconnects online, re-checks automatically and updates immediately.
 * - When offline, opens immediately using cached offline assets without blocking.
 */
export const AppUpdateGate: React.FC<AppUpdateGateProps> = ({ children }) => {
  const shouldGateOnLaunch =
    typeof window !== 'undefined' && import.meta.env.PROD && navigator.onLine;

  const [stage, setStage] = useState<GateStage>(shouldGateOnLaunch ? 'checking' : 'ready');
  const [resumeUpdating, setResumeUpdating] = useState(false);
  const [showManualRetry, setShowManualRetry] = useState(false);

  const lastCheckAtRef = useRef<number>(0);
  const applyingRef = useRef<boolean>(false);

  useEffect(() => {
    cleanUpdateQueryParam();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let manualTimer: number | undefined;

    const triggerUpdate = async (result: AppUpdateCheckResult, isStartup: boolean) => {
      if (applyingRef.current) return;
      applyingRef.current = true;

      if (isStartup) {
        setStage('updating');
      } else {
        setResumeUpdating(true);
      }

      manualTimer = window.setTimeout(() => {
        if (!cancelled) setShowManualRetry(true);
      }, 4500);

      await applyUpdateAndReload(result);
    };

    // 1. Pre-Open Startup Update Check (blocks opening until verified or updated)
    if (shouldGateOnLaunch) {
      lastCheckAtRef.current = Date.now();
      void (async () => {
        const result = await checkForAppUpdate({ timeoutMs: 2600 });
        if (cancelled) return;
        if (result.updateRequired) {
          await triggerUpdate(result, true);
        } else {
          setStage('ready');
        }
      })();
    }

    // 2. Background-to-Foreground Resume, iOS bfcache & Reconnect Auto-Update Check
    const runForegroundCheck = (bypassThrottle = false) => {
      if (cancelled || applyingRef.current || !navigator.onLine) return;
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (!bypassThrottle && now - lastCheckAtRef.current < 12_000) return;
      lastCheckAtRef.current = now;

      void (async () => {
        const result = await checkForAppUpdate({ timeoutMs: 2800 });
        if (cancelled || applyingRef.current) return;
        if (result.updateRequired) {
          await triggerUpdate(result, false);
        }
      })();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runForegroundCheck(false);
      }
    };

    const handlePageShow = (ev: PageTransitionEvent) => {
      // iOS Safari Home Screen PWAs frequently resume via bfcache (ev.persisted === true)
      runForegroundCheck(Boolean(ev.persisted));
    };

    const handleFocus = () => {
      runForegroundCheck(false);
    };

    const handleOnline = () => {
      // Force immediate check when connectivity returns on an installed device
      runForegroundCheck(true);
    };

    const handleUpdateAvailableEvent = () => {
      if (cancelled || applyingRef.current) return;
      void triggerUpdate(
        {
          updateRequired: true,
          reason: 'waiting-sw',
        },
        stage !== 'ready'
      );
    };

    const handleSwMessage = (ev: MessageEvent) => {
      const msgType = ev.data && typeof ev.data === 'object' ? (ev.data as { type?: string }).type : null;
      if (msgType === 'HSP_SW_ACTIVATED' && import.meta.env.PROD) {
        runForegroundCheck(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);
    window.addEventListener('hsp-sw-update-ready', handleUpdateAvailableEvent);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    const intervalId = window.setInterval(() => runForegroundCheck(false), 30_000);

    return () => {
      cancelled = true;
      if (manualTimer) window.clearTimeout(manualTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('hsp-sw-update-ready', handleUpdateAvailableEvent);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [shouldGateOnLaunch]);

  // Pre-open blocking gate: do NOT mount <App /> until update check passes or update finishes
  if (stage !== 'ready') {
    const isUpdating = stage === 'updating';
    return (
      <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#061229] text-white px-6 text-center select-none">
        <div className="p-1.5 rounded-2xl bg-[#F9F9F6] border-2 border-[#E2B743] shadow-[0_0_32px_rgba(0,168,204,0.3)]">
          <img
            src={HSP_QR_LOGO_SVG_DATA_URI}
            alt="HSP delivery logo"
            className="w-20 h-20 rounded-xl object-contain block"
          />
        </div>
        <h1 className="mt-5 text-2xl font-display font-extrabold tracking-tight text-white">
          HSP <span className="text-[#22D3EE]">delivery</span>
        </h1>
        <p className="mt-2 text-sm font-semibold text-[#F2CA52]">
          {isUpdating
            ? 'Updating to the latest version...'
            : 'Checking for app updates...'}
        </p>
        <p className="mt-1 text-xs text-sky-200/75 max-w-xs leading-relaxed">
          {isUpdating
            ? 'Installing the newest update before opening so everything stays fast and up to date.'
            : 'Verifying you have the latest version of HSP delivery.'}
        </p>

        <div className="mt-5 w-48 h-1.5 rounded-full bg-[#0A1A3A] border border-[#00A8CC]/35 overflow-hidden">
          <div
            className={`h-full rounded-full bg-gradient-to-r from-[#003893] via-[#00A8CC] to-[#F2CA52] transition-all duration-500 ${
              isUpdating ? 'w-4/5 animate-pulse' : 'w-1/2 animate-pulse'
            }`}
          />
        </div>

        {showManualRetry && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E2B743] to-[#F2CA52] text-[#061229] text-xs font-extrabold inline-flex items-center gap-2 hover:brightness-105"
          >
            <RefreshCw className="w-3.5 h-3.5 stroke-[2.5]" />
            Refresh &amp; Open Latest Version
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {children}

      {/* Full-screen mandatory update overlay when a new release arrives while app is open/resumed */}
      {resumeUpdating && (
        <div
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#061229]/95 backdrop-blur-md text-white px-6 text-center select-none no-print"
          role="alertdialog"
          aria-modal="true"
          aria-label="Updating HSP delivery"
        >
          <div className="p-1.5 rounded-2xl bg-[#F9F9F6] border-2 border-[#E2B743] shadow-[0_0_32px_rgba(0,168,204,0.3)]">
            <img
              src={HSP_QR_LOGO_SVG_DATA_URI}
              alt="HSP delivery logo"
              className="w-20 h-20 rounded-xl object-contain block"
            />
          </div>
          <h2 className="mt-5 text-xl sm:text-2xl font-display font-extrabold text-white">
            Updating HSP <span className="text-[#22D3EE]">delivery</span>
          </h2>
          <p className="mt-2 text-sm font-medium text-[#F2CA52]">
            New version found — installing update automatically...
          </p>
          <p className="mt-1 text-xs text-sky-200/75 max-w-xs">
            The app will reopen automatically in a moment with the latest updates.
          </p>
          <div className="mt-5 w-48 h-1.5 rounded-full bg-[#0A1A3A] border border-[#00A8CC]/35 overflow-hidden">
            <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#003893] via-[#00A8CC] to-[#F2CA52] animate-pulse" />
          </div>
          {showManualRetry && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E2B743] to-[#F2CA52] text-[#061229] text-xs font-extrabold inline-flex items-center gap-2 hover:brightness-105"
            >
              <RefreshCw className="w-3.5 h-3.5 stroke-[2.5]" />
              Tap to Reopen Updated App
            </button>
          )}
        </div>
      )}
    </>
  );
};
