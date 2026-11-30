import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { PrintManagerProvider } from './context/PrintManagerContext';
import { initGlobalPWAInstallListener } from './hooks/usePWAInstall';
import './index.css';

// Capture `beforeinstallprompt` & `appinstalled` immediately before React mounts
initGlobalPWAInstallListener();

// Register Service Worker so PWA installability works in both production and preview
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let hasTriggeredUpdate = false;
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController && !hasTriggeredUpdate) return;
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        hasTriggeredUpdate = true;
        void updateSW(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkForUpdate = () => {
          registration.update().catch(() => undefined);
        };
        window.setInterval(checkForUpdate, 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkForUpdate();
          }
        });
        window.addEventListener('focus', checkForUpdate);
        window.addEventListener('online', checkForUpdate);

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
  } else {
    registerSW({ immediate: true });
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
    <PrintManagerProvider>
      <App />
    </PrintManagerProvider>
  </StrictMode>
);
