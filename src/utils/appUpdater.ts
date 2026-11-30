declare const __HSP_BUILD_ID__: string | undefined;

export const CURRENT_APP_BUILD_ID: string =
  typeof __HSP_BUILD_ID__ !== 'undefined' ? __HSP_BUILD_ID__ : 'dev';

const APPLIED_BUILD_STORAGE_KEY = 'hsp_last_applied_build_v1';
const APPLIED_AT_STORAGE_KEY = 'hsp_last_applied_at_v1';

export interface AppUpdateCheckResult {
  updateRequired: boolean;
  reason: 'none' | 'new-build' | 'waiting-sw';
  serverBuildId?: string;
  registration?: ServiceWorkerRegistration | null;
}

interface ServerVersionPayload {
  buildId?: string;
  builtAt?: string;
}

function wasRecentlyApplied(targetId: string): boolean {
  try {
    const lastId = window.sessionStorage.getItem(APPLIED_BUILD_STORAGE_KEY);
    const lastAt = Number(window.sessionStorage.getItem(APPLIED_AT_STORAGE_KEY) || '0');
    // Prevent any possible reload loop if CDN is still propagating the exact same build
    if (lastId === targetId && Date.now() - lastAt < 30_000) {
      return true;
    }
  } catch {
    // Ignore storage errors
  }
  return false;
}

function markApplied(targetId: string): void {
  try {
    window.sessionStorage.setItem(APPLIED_BUILD_STORAGE_KEY, targetId);
    window.sessionStorage.setItem(APPLIED_AT_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Fetches live /version.json directly from network (bypassing HTTP & SW caches)
 * with a strict timeout so slow connections never stall app startup.
 */
async function fetchServerVersion(timeoutMs: number): Promise<ServerVersionPayload | null> {
  if (typeof fetch === 'undefined') return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as ServerVersionPayload;
    if (data && typeof data.buildId === 'string' && data.buildId.trim()) {
      return data;
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Checks whether the registered Service Worker has a waiting or freshly-installing update.
 */
async function checkServiceWorkerUpdate(
  timeoutMs: number
): Promise<{ hasWaitingOrNew: boolean; registration: ServiceWorkerRegistration | null }> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { hasWaitingOrNew: false, registration: null };
  }

  try {
    const registration = (await navigator.serviceWorker.getRegistration()) || null;
    if (!registration) {
      return { hasWaitingOrNew: false, registration: null };
    }

    if (registration.waiting) {
      return { hasWaitingOrNew: true, registration };
    }

    const updateCheckPromise = (async () => {
      try {
        await registration.update();
      } catch {
        return false;
      }

      if (registration.waiting) {
        return true;
      }

      const installing = registration.installing;
      if (!installing) {
        return false;
      }

      // Wait briefly for the newly-discovered service worker to finish installing
      return await new Promise<boolean>((resolve) => {
        const onStateChange = () => {
          if (installing.state === 'installed') {
            installing.removeEventListener('statechange', onStateChange);
            resolve(Boolean(navigator.serviceWorker.controller));
          } else if (installing.state === 'redundant') {
            installing.removeEventListener('statechange', onStateChange);
            resolve(false);
          }
        };
        installing.addEventListener('statechange', onStateChange);
        if (installing.state === 'installed') {
          installing.removeEventListener('statechange', onStateChange);
          resolve(Boolean(navigator.serviceWorker.controller));
        }
      });
    })();

    const timeoutPromise = new Promise<boolean>((resolve) => {
      window.setTimeout(() => resolve(false), timeoutMs);
    });

    const hasWaitingOrNew = await Promise.race([updateCheckPromise, timeoutPromise]);
    return { hasWaitingOrNew, registration };
  } catch {
    return { hasWaitingOrNew: false, registration: null };
  }
}

/**
 * Checks both live /version.json and the Service Worker for any pending app update.
 * Never blocks when offline so installed PWAs still open reliably without internet.
 */
export async function checkForAppUpdate(options?: {
  timeoutMs?: number;
}): Promise<AppUpdateCheckResult> {
  if (typeof window === 'undefined' || !navigator.onLine) {
    return { updateRequired: false, reason: 'none' };
  }

  const timeoutMs = options?.timeoutMs ?? 2400;

  const [serverVersion, swResult] = await Promise.all([
    import.meta.env.PROD ? fetchServerVersion(timeoutMs) : Promise.resolve(null),
    checkServiceWorkerUpdate(timeoutMs),
  ]);

  const serverBuildId = serverVersion?.buildId;
  if (
    import.meta.env.PROD &&
    serverBuildId &&
    serverBuildId !== CURRENT_APP_BUILD_ID &&
    !wasRecentlyApplied(serverBuildId)
  ) {
    return {
      updateRequired: true,
      reason: 'new-build',
      serverBuildId,
      registration: swResult.registration,
    };
  }

  if (swResult.hasWaitingOrNew && !wasRecentlyApplied(`sw-${CURRENT_APP_BUILD_ID}`)) {
    return {
      updateRequired: true,
      reason: 'waiting-sw',
      serverBuildId: serverBuildId || `sw-${CURRENT_APP_BUILD_ID}`,
      registration: swResult.registration,
    };
  }

  return {
    updateRequired: false,
    reason: 'none',
    serverBuildId,
    registration: swResult.registration,
  };
}

/**
 * Activates any waiting Service Worker, purges stale cached bundles when a newer build
 * is confirmed, and reloads cleanly into the latest app version.
 */
export async function applyUpdateAndReload(result: AppUpdateCheckResult): Promise<void> {
  const applyKey = result.serverBuildId || `sw-${CURRENT_APP_BUILD_ID}`;
  markApplied(applyKey);

  try {
    const registration =
      result.registration ||
      ('serviceWorker' in navigator
        ? (await navigator.serviceWorker.getRegistration()) || null
        : null);

    // 1. Tell waiting or active SW to skip waiting & clear stale navigation cache
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: 'PURGE_AND_ACTIVATE' });
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else if (registration?.active) {
      registration.active.postMessage({ type: 'PURGE_AND_ACTIVATE' });
    }

    // 2. When /version.json confirmed a newer build, purge old Cache Storage entries
    //    so Android Chrome & iOS Safari cannot serve stale HTML/JS from disk cache.
    if (result.reason === 'new-build' && 'caches' in window) {
      const cacheNames = await window.caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => !name.includes('google-fonts') && !name.includes('gstatic-fonts'))
          .map((name) => window.caches.delete(name))
      );
    }

    // 3. Give the waiting worker a brief moment to take control before reloading
    if (registration?.waiting && 'serviceWorker' in navigator) {
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        const timer = window.setTimeout(done, 700);
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => {
            window.clearTimeout(timer);
            done();
          },
          { once: true }
        );
      });
    }
  } catch {
    // Proceed to reload even if cache/SW messaging throws
  }

  window.location.reload();
}
