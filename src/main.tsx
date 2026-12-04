import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AppUpdateGate } from './components/AppUpdateGate';
import { PrintManagerProvider } from './context/PrintManagerContext';
import { initGlobalPWAInstallListener } from './hooks/usePWAInstall';
import { buildCacheBustedReloadUrl, cleanUpdateQueryParam } from './utils/appUpdater';
import './index.css';

// Strip any temporary cache-busting update token while keeping deep links intact
cleanUpdateQueryParam();

// Capture `beforeinstallprompt` & `appinstalled` immediately before React mounts
initGlobalPWAInstallListener();

// Register Service Worker so PWA installability and mandatory auto-updates work across Android & iOS
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let hasTriggeredUpdate = false;
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (window.__hspApplyingUpdate) return;
      if (!hadController && !hasTriggeredUpdate) return;
      if (refreshing) return;
      refreshing = true;
      window.location.replace(buildCacheBustedReloadUrl(`sw-${Date.now()}`));
    });

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        hasTriggeredUpdate = true;
        window.dispatchEvent(new CustomEvent('hsp-sw-update-ready'));
        void updateSW(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;

        // Immediately check for updates on every SW registration & when resuming on mobile
        const checkRegUpdate = () => {
          if (navigator.onLine) {
            registration.update().catch(() => undefined);
          }
        };
        checkRegUpdate();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkRegUpdate();
        });
        window.addEventListener('pageshow', checkRegUpdate);

        // Register Periodic Background Sync when browser supports it
        const regWithPeriodic = registration as ServiceWorkerRegistration & {
          periodicSync?: {
            register: (tag: string, options: { minInterval: number }) => Promise<void>;
          };
        };
        if (regWithPeriodic.periodicSync && 'permissions' in navigator) {
          navigator.permissions
            .query({ name: 'periodic-background-sync' as PermissionName })
            .then((status) => {
              if (status.state === 'granted') {
                return regWithPeriodic.periodicSync?.register('hsp-delivery-sync', {
                  minInterval: 12 * 60 * 60 * 1000,
                });
              }
              return undefined;
            })
            .catch(() => undefined);
        }
      },
    });
  }
}

// Tier 1 Google Maps Platform Quota Defense (Demo Key)
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origError = console.error;
console.error = (...args: unknown[]) => {
  origError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppUpdateGate>
      <PrintManagerProvider>
        <App />
      </PrintManagerProvider>
    </AppUpdateGate>
  </StrictMode>
);
