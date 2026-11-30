import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type DevicePlatform = 'ios' | 'android' | 'desktop';
export type InstallStatus = 'idle' | 'prompting' | 'installed' | 'dismissed';

export interface PWAInstallSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  platform: DevicePlatform;
  isInAppBrowser: boolean;
  isIOSSafari: boolean;
  installStatus: InstallStatus;
  installModalOpen: boolean;
  installModalSource: 'qr' | 'button' | null;
}

function detectEnvironment(): Pick<
  PWAInstallSnapshot,
  'isInstalled' | 'isIOS' | 'isAndroid' | 'platform' | 'isInAppBrowser' | 'isIOSSafari'
> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isInstalled: false,
      isIOS: false,
      isAndroid: false,
      platform: 'desktop',
      isInAppBrowser: false,
      isIOSSafari: false,
    };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();

  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  // Detect iPhone, iPad, iPod, plus modern iPadOS reporting MacIntel with touch points
  const isIOS =
    /iphone|ipad|ipod/.test(uaLower) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const isAndroid = !isIOS && /android/.test(uaLower);
  const platform: DevicePlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';

  // Detect in-app camera/social webviews that block PWA install prompts
  const isInAppBrowser =
    /fban|fbav|fb_iab|instagram|whatsapp|micromessenger|line\/|snapchat|tiktok|musical_ly|twitter|linkedinapp|gsa\/|; wv\)/i.test(
      ua
    );

  // On iOS, only Safari supports native "Add to Home Screen" PWA installation
  const isIOSNonSafariBrowser =
    isIOS && (/crios|fxios|edgios|opios|duckduckgo|yabrowser/i.test(ua) || isInAppBrowser);
  const isIOSSafari = isIOS && !isIOSNonSafariBrowser && /safari/i.test(ua);

  return {
    isInstalled: isStandalone,
    isIOS,
    isAndroid,
    platform,
    isInAppBrowser,
    isIOSSafari,
  };
}

let state: PWAInstallSnapshot = {
  deferredPrompt: null,
  isInstallable: false,
  installStatus: 'idle',
  installModalOpen: false,
  installModalSource: null,
  ...detectEnvironment(),
};

const listeners = new Set<() => void>();
let initialized = false;

function emit() {
  listeners.forEach((listener) => listener());
}

function updateState(patch: Partial<PWAInstallSnapshot>) {
  state = { ...state, ...patch };
  emit();
}

/**
 * Call once at app bootstrap (`src/main.tsx`) so `beforeinstallprompt` is captured
 * immediately on page load before React components mount.
 */
export function initGlobalPWAInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const env = detectEnvironment();
  updateState({
    ...env,
    installStatus: env.isInstalled ? 'installed' : state.installStatus,
  });

  const handleBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    const promptEvent = event as BeforeInstallPromptEvent;
    updateState({
      deferredPrompt: promptEvent,
      isInstallable: true,
    });
  };

  const handleAppInstalled = () => {
    updateState({
      deferredPrompt: null,
      isInstallable: false,
      isInstalled: true,
      installStatus: 'installed',
    });
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);

  // Listen for display-mode changes when user installs via browser UI
  try {
    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        updateState({
          isInstalled: true,
          isInstallable: false,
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

export function openGlobalInstallModal(source: 'qr' | 'button' = 'button'): void {
  initGlobalPWAInstallListener();
  updateState({
    installModalOpen: true,
    installModalSource: source,
  });
}

export function closeGlobalInstallModal(): void {
  updateState({
    installModalOpen: false,
  });
}

export async function triggerGlobalPWAInstall(): Promise<boolean> {
  const promptEvent = state.deferredPrompt;
  if (!promptEvent) {
    return false;
  }

  updateState({ installStatus: 'prompting' });
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      updateState({
        deferredPrompt: null,
        isInstallable: false,
        isInstalled: true,
        installStatus: 'installed',
      });
      return true;
    }
    // Deferred prompt can only be used once per event firing
    updateState({
      deferredPrompt: null,
      isInstallable: false,
      installStatus: 'dismissed',
    });
    return false;
  } catch {
    updateState({
      installStatus: 'idle',
    });
    return false;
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
