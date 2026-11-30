import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface RelatedApplication {
  id?: string;
  platform: string;
  url?: string;
  version?: string;
}

declare global {
  interface Window {
    __hspDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
    __hspAppInstalled?: boolean;
  }
}

export type DevicePlatform = 'ios' | 'android' | 'desktop';
export type InstallStatus = 'idle' | 'prompting' | 'installed' | 'dismissed';
export type InstallModalSource = 'qr' | 'button' | 'handoff' | null;

export interface PWAInstallSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstallable: boolean;
  isInstalled: boolean;
  alreadyInstalledOnDevice: boolean;
  isWaitingForPrompt: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  platform: DevicePlatform;
  osName: string;
  osVersion: string;
  browserName: string;
  deviceLabel: string;
  isEmbeddedIframe: boolean;
  isInAppBrowser: boolean;
  isIOSSafari: boolean;
  installStatus: InstallStatus;
  installModalOpen: boolean;
  installModalSource: InstallModalSource;
}

function detectEnvironment(): Pick<
  PWAInstallSnapshot,
  | 'isInstalled'
  | 'isIOS'
  | 'isAndroid'
  | 'platform'
  | 'osName'
  | 'osVersion'
  | 'browserName'
  | 'deviceLabel'
  | 'isEmbeddedIframe'
  | 'isInAppBrowser'
  | 'isIOSSafari'
> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isInstalled: false,
      isIOS: false,
      isAndroid: false,
      platform: 'desktop',
      osName: 'Device',
      osVersion: '',
      browserName: 'Browser',
      deviceLabel: 'Web Browser',
      isEmbeddedIframe: false,
      isInAppBrowser: false,
      isIOSSafari: false,
    };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();

  const isEmbeddedIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  // An embedded preview iframe or browser fullscreen window is NOT an installed standalone PWA
  const isStandalone =
    !isEmbeddedIframe &&
    (Boolean(window.__hspAppInstalled) ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  // Detect iPhone, iPad, iPod, plus modern iPadOS reporting MacIntel with touch points
  const isIPad =
    /ipad/.test(uaLower) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIOS = /iphone|ipad|ipod/.test(uaLower) || isIPad;
  const isAndroid = !isIOS && /android/.test(uaLower);
  const platform: DevicePlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';

  // Parse OS Name & exact OS Version
  let osName = 'Desktop';
  let osVersion = '';

  if (isIOS) {
    osName = isIPad ? 'iPadOS' : 'iOS';
    const iosMatch = ua.match(/OS (\d+(?:[._]\d+){0,2})/i);
    if (iosMatch?.[1]) {
      osVersion = iosMatch[1].replace(/_/g, '.');
    }
  } else if (isAndroid) {
    osName = 'Android';
    const androidMatch = ua.match(/Android (\d+(?:\.\d+)?)/i);
    if (androidMatch?.[1]) {
      osVersion = androidMatch[1];
    }
  } else if (/windows nt/i.test(ua)) {
    osName = 'Windows';
    if (/windows nt 10\.0/i.test(ua)) osVersion = '10/11';
  } else if (/mac os x/i.test(ua)) {
    osName = 'macOS';
    const macMatch = ua.match(/Mac OS X (\d+[._]\d+)/i);
    if (macMatch?.[1]) osVersion = macMatch[1].replace(/_/g, '.');
  } else if (/cros/i.test(ua)) {
    osName = 'ChromeOS';
  } else if (/linux/i.test(ua)) {
    osName = 'Linux';
  }

  // Detect in-app camera/social webviews that block PWA install prompts
  const isInAppBrowser =
    /fban|fbav|fb_iab|instagram|whatsapp|micromessenger|line\/|snapchat|tiktok|musical_ly|twitter|linkedinapp|gsa\/|; wv\)/i.test(
      ua
    );

  // Identify specific browser name
  let browserName = 'Browser';
  if (isInAppBrowser) {
    if (/whatsapp/i.test(ua)) browserName = 'WhatsApp Browser';
    else if (/instagram/i.test(ua)) browserName = 'Instagram Browser';
    else if (/fban|fbav|fb_iab/i.test(ua)) browserName = 'Facebook Browser';
    else browserName = 'In-App Browser';
  } else if (/samsungbrowser/i.test(ua)) {
    browserName = 'Samsung Internet';
  } else if (/edg|edga|edgios/i.test(ua)) {
    browserName = 'Edge';
  } else if (/opr|opera|opios/i.test(ua)) {
    browserName = 'Opera';
  } else if (/firefox|fxios/i.test(ua)) {
    browserName = 'Firefox';
  } else if (/chrome|crios/i.test(ua)) {
    browserName = 'Chrome';
  } else if (/safari/i.test(ua)) {
    browserName = 'Safari';
  }

  // On iOS, only Safari supports native "Add to Home Screen" & Web Clip profiles cleanly
  const isIOSNonSafariBrowser =
    isIOS && (/crios|fxios|edgios|opios|duckduckgo|yabrowser/i.test(ua) || isInAppBrowser);
  const isIOSSafari = isIOS && !isIOSNonSafariBrowser && /safari/i.test(ua);

  const osSummary = osVersion ? `${osName} ${osVersion}` : osName;
  const devicePrefix = isIOS ? (isIPad ? 'iPad · ' : 'iPhone · ') : '';
  const contextSuffix = isEmbeddedIframe ? 'Embedded Frame' : browserName;
  const deviceLabel = `${devicePrefix}${osSummary} · ${contextSuffix}`;

  return {
    isInstalled: isStandalone,
    isIOS,
    isAndroid,
    platform,
    osName,
    osVersion,
    browserName,
    deviceLabel,
    isEmbeddedIframe,
    isInAppBrowser,
    isIOSSafari,
  };
}

let state: PWAInstallSnapshot = {
  deferredPrompt: null,
  isInstallable: false,
  alreadyInstalledOnDevice: false,
  isWaitingForPrompt: false,
  installStatus: 'idle',
  installModalOpen: false,
  installModalSource: null,
  ...detectEnvironment(),
};

const listeners = new Set<() => void>();
let initialized = false;
let waitingTimerId: number | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function updateState(patch: Partial<PWAInstallSnapshot>) {
  state = { ...state, ...patch };
  emit();
}

function clearWaitingTimer() {
  if (waitingTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(waitingTimerId);
    waitingTimerId = null;
  }
}

/**
 * Starts a short live-readiness window while top-level Chromium registers the
 * Service Worker and emits `beforeinstallprompt`. Cancels immediately once ready.
 */
export function startWaitingForInstallPrompt(durationMs = 3500): void {
  if (typeof window === 'undefined') return;
  if (
    state.isInstallable ||
    state.isInstalled ||
    state.alreadyInstalledOnDevice ||
    state.isEmbeddedIframe ||
    state.isIOS ||
    state.isInAppBrowser
  ) {
    return;
  }

  clearWaitingTimer();
  updateState({ isWaitingForPrompt: true });

  waitingTimerId = window.setTimeout(() => {
    waitingTimerId = null;
    if (state.isWaitingForPrompt) {
      updateState({ isWaitingForPrompt: false });
    }
  }, durationMs);
}

/**
 * Call once at app bootstrap (`src/main.tsx`). Hydrates any `beforeinstallprompt`
 * event already captured at 0ms by index.html <head> AND continues listening live.
 */
export function initGlobalPWAInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const env = detectEnvironment();
  const earlyPrompt = window.__hspDeferredInstallPrompt || null;

  updateState({
    ...env,
    deferredPrompt: earlyPrompt,
    isInstallable: Boolean(earlyPrompt) && !env.isInstalled,
    installStatus: env.isInstalled ? 'installed' : state.installStatus,
  });

  // Check Chrome's Installed Related Apps API when available to detect if the PWA
  // is already installed on the user's phone while viewing the regular browser tab.
  if (!env.isEmbeddedIframe && !env.isInstalled) {
    const navWithRelated = navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<RelatedApplication[]>;
    };
    if (typeof navWithRelated.getInstalledRelatedApps === 'function') {
      navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            clearWaitingTimer();
            updateState({
              alreadyInstalledOnDevice: true,
              isWaitingForPrompt: false,
            });
          }
        })
        .catch(() => undefined);
    }
  }

  const handleBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    const promptEvent = event as BeforeInstallPromptEvent;
    window.__hspDeferredInstallPrompt = promptEvent;
    clearWaitingTimer();
    updateState({
      deferredPrompt: promptEvent,
      isInstallable: true,
      isWaitingForPrompt: false,
      alreadyInstalledOnDevice: false,
    });
  };

  const handleEarlyCapturedSync = () => {
    const captured = window.__hspDeferredInstallPrompt || null;
    if (captured) {
      clearWaitingTimer();
      updateState({
        deferredPrompt: captured,
        isInstallable: true,
        isWaitingForPrompt: false,
        alreadyInstalledOnDevice: false,
      });
    }
  };

  const handleAppInstalled = () => {
    window.__hspDeferredInstallPrompt = null;
    window.__hspAppInstalled = true;
    clearWaitingTimer();
    updateState({
      deferredPrompt: null,
      isInstallable: false,
      isInstalled: true,
      alreadyInstalledOnDevice: true,
      isWaitingForPrompt: false,
      installStatus: 'installed',
    });
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('hsp-beforeinstallprompt-captured', handleEarlyCapturedSync);
  window.addEventListener('appinstalled', handleAppInstalled);

  // Listen for display-mode changes when user installs via browser UI (top-level window only)
  if (!env.isEmbeddedIframe) {
    try {
      const standaloneMedia = window.matchMedia('(display-mode: standalone)');
      const handleDisplayModeChange = (e: MediaQueryListEvent) => {
        if (e.matches) {
          clearWaitingTimer();
          updateState({
            isInstalled: true,
            alreadyInstalledOnDevice: true,
            isInstallable: false,
            isWaitingForPrompt: false,
            deferredPrompt: null,
            installStatus: 'installed',
          });
        }
      };
      standaloneMedia.addEventListener?.('change', handleDisplayModeChange);
    } catch {
      // Ignore on older browsers
    }
  }
}

export function openGlobalInstallModal(source: 'qr' | 'button' | 'handoff' = 'button'): void {
  initGlobalPWAInstallListener();
  updateState({
    installModalOpen: true,
    installModalSource: source,
  });

  if ((source === 'handoff' || source === 'qr') && !state.isInstallable) {
    startWaitingForInstallPrompt(3500);
  }
}

export function closeGlobalInstallModal(): void {
  clearWaitingTimer();
  updateState({
    installModalOpen: false,
    isWaitingForPrompt: false,
  });
}

export async function triggerGlobalPWAInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const promptEvent = state.deferredPrompt || window.__hspDeferredInstallPrompt || null;
  if (!promptEvent) {
    return 'unavailable';
  }

  updateState({ installStatus: 'prompting' });
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      window.__hspDeferredInstallPrompt = null;
      window.__hspAppInstalled = true;
      clearWaitingTimer();
      updateState({
        deferredPrompt: null,
        isInstallable: false,
        isInstalled: true,
        alreadyInstalledOnDevice: true,
        isWaitingForPrompt: false,
        installStatus: 'installed',
      });
      return 'accepted';
    }
    window.__hspDeferredInstallPrompt = null;
    updateState({
      deferredPrompt: null,
      isInstallable: false,
      installStatus: 'dismissed',
    });
    return 'dismissed';
  } catch {
    updateState({
      installStatus: 'idle',
    });
    return 'unavailable';
  }
}

export function usePWAInstall() {
  const [snapshot, setSnapshot] = useState<PWAInstallSnapshot>(() => {
    initGlobalPWAInstallListener();
    return state;
  });

  useEffect(() => {
    initGlobalPWAInstallListener();
    const sync = () => setSnapshot(state);
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return {
    ...snapshot,
    install: triggerGlobalPWAInstall,
    openInstallModal: openGlobalInstallModal,
    closeInstallModal: closeGlobalInstallModal,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
