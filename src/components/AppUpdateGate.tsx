import React, { useEffect, useRef } from 'react';
import {
  applyUpdateAndReload,
  checkForAppUpdate,
  cleanUpdateQueryParam,
  type AppUpdateCheckResult,
} from '../utils/appUpdater';

interface AppUpdateGateProps {
  children: React.ReactNode;
}

/**
 * Silent Background Auto-Updater for Installed Devices (Android & iOS PWAs).
 *
 * - Always renders <App /> immediately on launch with NO blocking splash wall or update dialog.
 * - Silently checks /version.json and the Service Worker on launch. If a newer release exists
 *   right at launch, clears stale caches, activates the new SW, and reloads once automatically
 *   (guarded by sessionStorage loop protection in appUpdater.ts).
 * - If a newer release arrives while the user is actively using the app, downloads it quietly
 *   in the background without interrupting checkout or order handling, then applies & reloads
 *   automatically the next time the app returns from background or launches.
 */
export const AppUpdateGate: React.FC<AppUpdateGateProps> = ({ children }) => {
  const lastCheckAtRef = useRef<number>(0);
  const applyingRef = useRef<boolean>(false);
  const pendingUpdateRef = useRef<AppUpdateCheckResult | null>(null);
  const launchWindowOpenRef = useRef<boolean>(true);

  useEffect(() => {
    cleanUpdateQueryParam();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !import.meta.env.PROD) return;

    let cancelled = false;
    const launchTimer = window.setTimeout(() => {
      launchWindowOpenRef.current = false;
    }, 5_000);

    const applySilently = async (result: AppUpdateCheckResult) => {
      if (applyingRef.current || cancelled) return;
      applyingRef.current = true;
      pendingUpdateRef.current = null;
      await applyUpdateAndReload(result);
    };

    const runSilentCheck = (opts?: { forceReloadIfNew?: boolean; bypassThrottle?: boolean }) => {
      if (cancelled || applyingRef.current || !navigator.onLine) return;
      const now = Date.now();
      if (!opts?.bypassThrottle && now - lastCheckAtRef.current < 15_000) return;
      lastCheckAtRef.current = now;

      void (async () => {
        const result = await checkForAppUpdate({ timeoutMs: 2800 });
        if (cancelled || applyingRef.current) return;
        if (!result.updateRequired) return;

        // Reload silently ONLY on launch window or background-to-foreground resume
        if (opts?.forceReloadIfNew || launchWindowOpenRef.current) {
          await applySilently(result);
        } else {
          // Mid-session: keep pending silently so active work is never interrupted
          pendingUpdateRef.current = result;
        }
      })();
    };

    // 1. Silent launch check (reloads once automatically if newer build is live)
    runSilentCheck({ forceReloadIfNew: true, bypassThrottle: true });

    // 2. Apply pending update silently when returning from background or opening from bfcache
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (pendingUpdateRef.current) {
          void applySilently(pendingUpdateRef.current);
          return;
        }
        runSilentCheck({ forceReloadIfNew: true });
      }
    };

    const handlePageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted && pendingUpdateRef.current) {
        void applySilently(pendingUpdateRef.current);
        return;
      }
      if (ev.persisted) {
        runSilentCheck({ forceReloadIfNew: true, bypassThrottle: true });
      }
    };

    const handleOnline = () => {
      if (pendingUpdateRef.current) return;
      runSilentCheck({ forceReloadIfNew: false, bypassThrottle: true });
    };

    const handleUpdateAvailableEvent = () => {
      if (cancelled || applyingRef.current) return;
      const next: AppUpdateCheckResult = { updateRequired: true, reason: 'waiting-sw' };
      if (launchWindowOpenRef.current) {
        void applySilently(next);
      } else {
        pendingUpdateRef.current = next;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('online', handleOnline);
    window.addEventListener('hsp-sw-update-ready', handleUpdateAvailableEvent);

    // Quiet background polling (never interrupts active session)
    const intervalId = window.setInterval(
      () => runSilentCheck({ forceReloadIfNew: false }),
      60_000
    );

    return () => {
      cancelled = true;
      window.clearTimeout(launchTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('hsp-sw-update-ready', handleUpdateAvailableEvent);
    };
  }, []);

  return <>{children}</>;
};
