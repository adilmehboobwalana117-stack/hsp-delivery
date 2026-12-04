declare const __HSP_BUILD_ID__: string | undefined;
declare const __HSP_RELEASE_VERSION__: string | undefined;

export const CURRENT_APP_BUILD_ID: string =
  typeof __HSP_BUILD_ID__ !== 'undefined' ? __HSP_BUILD_ID__ : 'dev';

export const CURRENT_APP_RELEASE_VERSION: string =
  typeof __HSP_RELEASE_VERSION__ !== 'undefined' ? __HSP_RELEASE_VERSION__ : '2.5.0';

declare global {
  interface Window {
    __hspApplyingUpdate?: boolean;
  }
}

const APPLIED_BUILD_STORAGE_KEY = 'hsp_last_applied_build_v2';
const APPLIED_AT_STORAGE_KEY = 'hsp_last_applied_at_v2';
const CACHE_BUST_QUERY_PARAM = '_hsp_u';

export interface AppUpdateCheckResult {
  updateRequired: boolean;
  reason: 'none' | 'new-build' | 'waiting-sw' | 'manual-force';
  serverBuildId?: string;
  serverReleaseVersion?: string;
  registration?: ServiceWorkerRegistration | null;
}

interface ServerVersionPayload {
  releaseVersion?: string;
  buildId?: string;
  builtAt?: string;
}

/**
 * Strips the temporary cache-busting `_hsp_u` parameter after reload while preserving
 * all deep links (`?waOrder=`, `?waData=`, `?tab=`, hash, etc.).
 */
export function cleanUpdateQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(CACHE_BUST_QUERY_PARAM)) return;
    url.searchParams.delete(CACHE_BUST_QUERY_PARAM);
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history API restrictions
  }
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
 * Builds a cache-busted reload URL so Android WebAPKs and iOS Safari Home Screen PWAs
 * cannot satisfy the refresh from stale HTTP disk cache.
 */
export function buildCacheBustedReloadUrl(token: string): string {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set(CACHE_BUST_QUERY_PARAM, token);
    return url.toString();
  } catch {
    return window.location.href;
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
  const serverReleaseVersion = serverVersion?.releaseVersion;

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
      serverReleaseVersion,
      registration: swResult.registration,
    };
  }

  if (swResult.hasWaitingOrNew && !wasRecentlyApplied(`sw-${CURRENT_APP_BUILD_ID}`)) {
    return {
      updateRequired: true,
      reason: 'waiting-sw',
      serverBuildId: serverBuildId || `sw-${CURRENT_APP_BUILD_ID}`,
      serverReleaseVersion,
      registration: swResult.registration,
    };
  }

  return {
    updateRequired: false,
    reason: 'none',
    serverBuildId,
    serverReleaseVersion,
    registration: swResult.registration,
  };
}

/**
 * Activates any waiting Service Worker, purges stale cached bundles, unregisters any stuck
 * older Service Worker if a newer /version.json build was confirmed, and reloads cleanly
 * with a cache-busting navigation so installed Android & iOS PWAs load the newest release.
 */
export async function applyUpdateAndReload(result: AppUpdateCheckResult): Promise<void> {
  if (typeof window !== 'undefined') {
    window.__hspApplyingUpdate = true;
  }
  const applyKey = result.serverBuildId || `sw-${CURRENT_APP_BUILD_ID}-${Date.now()}`;
  markApplied(applyKey);

  try {
    let registration =
      result.registration ||
      ('serviceWorker' in navigator
        ? (await navigator.serviceWorker.getRegistration()) || null
        : null);

    // 1. Trigger a fresh SW check so any newly uploaded sw.js becomes waiting immediately
    if (registration && !registration.waiting) {
      try {
        await registration.update();
      } catch {
        // Ignore network/SW update check errors
      }
      registration = (await navigator.serviceWorker.getRegistration()) || registration;
    }

    // 2. Purge stale Cache Storage entries (keep fonts) so old HTML/JS cannot be served
    if (
      (result.reason === 'new-build' || result.reason === 'manual-force') &&
      'caches' in window
    ) {
      const cacheNames = await window.caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => !name.includes('google-fonts') && !name.includes('gstatic-fonts'))
          .map((name) => window.caches.delete(name))
      );
    }

    // 3. Activate waiting SW OR unregister stale SW that did not pick up the new release yet
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: 'PURGE_AND_ACTIVATE' });
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });

      if ('serviceWorker' in navigator) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          const timer = window.setTimeout(done, 900);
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
    } else if (
      (result.reason === 'new-build' || result.reason === 'manual-force') &&
      'serviceWorker' in navigator
    ) {
      // Unregister stale SW so the reload fetches fresh index.html + fresh sw.js from network
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    } else if (registration?.active) {
      registration.active.postMessage({ type: 'PURGE_AND_ACTIVATE' });
    }
  } catch {
    // Proceed to reload even if cache/SW messaging throws
  }

  const bustToken = String(result.serverBuildId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');
  window.location.replace(buildCacheBustedReloadUrl(bustToken));
}

/**
 * Forces an immediate cache clear, Service Worker refresh, and reload on the current device.
 */
export async function forceUpdateDeviceNow(): Promise<void> {
  await applyUpdateAndReload({
    updateRequired: true,
    reason: 'manual-force',
    serverBuildId: `manual-${Date.now()}`,
  });
}
