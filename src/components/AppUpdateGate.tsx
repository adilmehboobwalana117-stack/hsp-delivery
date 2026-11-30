import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  applyUpdateAndReload,
  checkForAppUpdate,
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
 * - When the user resumes the installed app from background (or reconnects online),
 *   re-checks automatically and updates immediately if a new build is live.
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
        const result = await checkForAppUpdate({ timeoutMs: 2400 });
        if (cancelled) return;
        if (result.updateRequired) {
          await triggerUpdate(result, true);
        } else {
          setStage('ready');
        }
      })();
    }

    // 2. Background-to-Foreground Resume & Reconnect Auto-Update Check
    const runForegroundCheck = () => {
      if (cancelled || applyingRef.current || !navigator.onLine) return;
      const now = Date.now();
      // Throttle rapid tab/app switches to at most once every 25 seconds
      if (now - lastCheckAtRef.current < 25_000) return;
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
        runForegroundCheck();
      }
    };

    const handleOnline = () => {
      // Force immediate check when connectivity returns on an installed device
      lastCheckAtRef.current = 0;
      runForegroundCheck();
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

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', runForegroundCheck);
    window.addEventListener('online', handleOnline);
    window.addEventListener('hsp-sw-update-ready', handleUpdateAvailableEvent);

    const intervalId = window.setInterval(runForegroundCheck, 60_000);

    return () => {
      cancelled = true;
      if (manualTimer) window.clearTimeout(manualTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', runForegroundCheck);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('hsp-sw-update-ready', handleUpdateAvailableEvent);
    };
  }, [shouldGateOnLaunch]);

  // Pre-open blocking gate: do NOT mount <App /> until update check passes or update finishes
  if (stage !== 'ready') {
    const isUpdating = stage === 'updating';
    return (
      <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#07070A] text-white px-6 text-center select-none">
        <img
          src={HSP_QR_LOGO_SVG_DATA_URI}
          alt="HSP delivery logo"
          className="w-20 h-20 rounded-2xl shadow-lg"
        />
        <h1 className="mt-5 text-2xl font-display font-extrabold tracking-tight text-white">
          HSP <span className="text-yellow-400">delivery</span>
        </h1>
        <p className="mt-2 text-sm font-semibold text-amber-300">
          {isUpdating
            ? 'Updating to the latest version...'
            : 'Checking for app updates...'}
        </p>
        <p className="mt-1 text-xs text-zinc-400 max-w-xs leading-relaxed">
          {isUpdating
            ? 'Installing the newest update before opening so everything stays fast and up to date.'
            : 'Verifying you have the latest version of HSP delivery.'}
        </p>

        <div className="mt-5 w-48 h-1.5 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
          <div
            className={`h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-500 ${
              isUpdating ? 'w-4/5 animate-pulse' : 'w-1/2 animate-pulse'
            }`}
          />
        </div>

        {showManualRetry && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-2 hover:brightness-105"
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
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#07070A]/95 backdrop-blur-md text-white px-6 text-center select-none no-print"
          role="alertdialog"
          aria-modal="true"
          aria-label="Updating HSP delivery"
        >
          <img
            src={HSP_QR_LOGO_SVG_DATA_URI}
            alt="HSP delivery logo"
            className="w-20 h-20 rounded-2xl shadow-lg"
          />
          <h2 className="mt-5 text-xl sm:text-2xl font-display font-extrabold text-white">
            Updating HSP <span className="text-yellow-400">delivery</span>
          </h2>
          <p className="mt-2 text-sm font-medium text-amber-300">
            New version found — installing update automatically...
          </p>
          <p className="mt-1 text-xs text-zinc-400 max-w-xs">
            The app will reopen automatically in a moment with the latest updates.
          </p>
          <div className="mt-5 w-48 h-1.5 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 animate-pulse" />
          </div>
          {showManualRetry && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-2 hover:brightness-105"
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
