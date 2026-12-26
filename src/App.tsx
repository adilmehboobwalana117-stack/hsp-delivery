import { ComponentType, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  QueryDocumentSnapshot,
  setDoc,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BellRing,
  Bike,
  CheckCircle2,
  Globe,
  Headphones,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCheck,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  isBase64DataUrl,
  isOwnerEmail,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  AccessPass,
  AdCampaign,
  AppSettings,
  AppTab,
  BusinessApprovalStatus,
  BusinessPayout,
  BusinessType,
  CityConfig,
  DeliveryProofRecord,
  Language,
  MenuItem,
  MenuItemVariety,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PushNotification,
  Restaurant,
  RestaurantReview,
  Rider,
  RiderStatus,
  RiderVehicleType,
  SalaryPayment,
  SavedAddress,
  SettlementHistoryRecord,
  StaffMember,
  StaffPermissions,
  StoreStaffAccount,
  SupportMessage,
  UserProfileRecord,
  UserRoleMode,
  WalletTransaction,
} from './types';
import {
  DEFAULT_APP_SETTINGS,
  PAKISTAN_CITIES,
  TRANSLATIONS,
  formatPkr,
  resolveBusinessCategories,
} from './data/pakistanData';
import {
  calculateRiderDeliveryEarningPkr,
  isFreeDeliveryOrder,
  resolveDeliveryRates,
  resolveGuaranteedRiderDeliveryPayPkr,
} from './utils/pricing';
import { resolveCancellationPolicies } from './utils/policies';
import {
  playBusinessOrderBell,
  playOrderReceivedSound,
  playRiderDispatchBell,
  playStatusPing,
  unlockOrderAlertAudio,
} from './utils/sound';
import {
  getNotificationPermissionState,
  requestSystemNotificationPermission,
  setPwaAppBadge,
  showSystemNotification,
  startBackgroundRepeatingInterval,
  SystemNotificationPermission,
} from './utils/orderAlerts';
import { getLoyaltyTier } from './utils/loyalty';
import { createPasswordCredential, hashEmailForPass } from './utils/hash';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoyaltyBadge } from './components/LoyaltyBadge';
import { PWAInstallButton } from './components/PWAInstallButton';
import { InstantInstallModal } from './components/InstantInstallModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SplashScreen } from './components/SplashScreen';
import { RoleAccessModal, RoleSessionGrant } from './components/RoleAccessModal';
import { QRDownloadFooter } from './components/QRDownloadFooter';
import { CancellationPolicyModal, PolicyModalTab } from './components/CancellationPolicyModal';
import { openGlobalInstallModal } from './hooks/usePWAInstall';

import { CustomerMarketplace } from './components/CustomerMarketplace';
import { CustomerBottomNav, CustomerNavTab } from './components/CustomerBottomNav';
import { CustomerAccountSheet } from './components/CustomerAccountSheet';

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (err) {
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      return factory();
    }
  });
}

const CheckoutDrawer = lazyWithRetry(() =>
  import('./components/CheckoutDrawer').then((m) => ({ default: m.CheckoutDrawer }))
);
const LiveTrackingView = lazyWithRetry(() =>
  import('./components/LiveTrackingView').then((m) => ({ default: m.LiveTrackingView }))
);
const RestaurantPortal = lazyWithRetry(() =>
  import('./components/RestaurantPortal').then((m) => ({ default: m.RestaurantPortal }))
);
const RiderNavigationView = lazyWithRetry(() =>
  import('./components/RiderNavigationView').then((m) => ({ default: m.RiderNavigationView }))
);
const OperationsDashboard = lazyWithRetry(() =>
  import('./components/OperationsDashboard').then((m) => ({ default: m.OperationsDashboard }))
);
const SupportChatDrawer = lazyWithRetry(() =>
  import('./components/SupportChatDrawer').then((m) => ({ default: m.SupportChatDrawer }))
);
const WhatsAppOrderModal = lazyWithRetry(() =>
  import('./components/WhatsAppOrderModal').then((m) => ({ default: m.WhatsAppOrderModal }))
);
import type { WhatsAppOrderSubmitPayload } from './components/WhatsAppOrderModal';
import type { DashSection } from './components/OperationsDashboard';
import { WhatsAppOrderLinkModal } from './components/WhatsAppOrderLinkModal';
import { RiderRegistrationModal, RiderApplicationPayload } from './components/RiderRegistrationModal';
import { SuspendedAccountLockout } from './components/SuspendedAccountLockout';
import { formatSuspensionUntilDate, isAccountSuspended } from './utils/suspension';
import { buildWhatsAppOrderLink, parseWhatsAppOrderInput } from './utils/whatsappOrderLink';
import { createCompactWhatsAppPhotoThumbnail } from './utils/storageUpload';
import { HSP_APP_ICON_URL } from './utils/appDownload';
import { CustomerWalletModal } from './components/CustomerWalletModal';
import { getOrCreateCustomerCode } from './utils/customerIdentity';
import {
  buildStoreDayClosingWhatsAppMessage,
  buildWhatsAppUrl,
  computeStoreDayClosingSummary,
  getPakistanNow,
  isStoreDeliveryTimeFinished,
} from './utils/whatsappReports';
import { getPendingPayoutDeductionAdsForStore } from './utils/advertising';

const GRANT_STORAGE_KEY = 'hsp_role_grant';
const RESTAURANTS_CACHE_KEY = 'hsp_restaurants_cache_v2';
const RESTAURANTS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const APP_SETTINGS_FETCHED_AT_KEY = 'hsp_app_settings_fetched_at_v1';
const ADS_CACHE_KEY = 'hsp_active_ads_cache_v1';
const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  'placed',
  'confirmed',
  'preparing',
  'picked_up',
  'on_the_way',
];
const COMPLETED_ORDER_STATUSES: OrderStatus[] = ['delivered', 'cancelled'];
const PAST_ORDERS_PAGE_SIZE = 15;

function writeRestaurantsCache(restaurantsList: Restaurant[], menuItemsList: MenuItem[]) {
  try {
    window.localStorage.setItem(
      RESTAURANTS_CACHE_KEY,
      JSON.stringify({
        fetchedAt: Date.now(),
        restaurants: restaurantsList,
        menuItems: menuItemsList,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

const ROLE_LABELS: Record<UserRoleMode, string> = {
  customer: 'Customer',
  rider: 'Rider',
  business: 'Business Owner',
  staff: 'Staff / Manager',
  admin: 'HSP Admin Office',
};

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

const STATUS_SEQUENCE: OrderStatus[] = [
  'placed',
  'confirmed',
  'preparing',
  'picked_up',
  'on_the_way',
  'delivered',
];

const STATUS_MESSAGES: Record<OrderStatus, string> = {
  placed: 'Order sent directly to the business owner. Waiting for acceptance.',
  confirmed: 'Store accepted your order! Alerting all available riders.',
  preparing: 'Your items are being freshly prepared and packed.',
  picked_up: 'Order picked up! Live rider GPS location is now unlocked.',
  on_the_way: 'Rider is on the way — track live GPS on the map.',
  delivered: 'Order delivered! Please rate your rider.',
  cancelled: 'Order was rejected or cancelled.',
};

const QUICK_REJECTION_PRESETS = [
  'Item out of stock',
  'Store is too busy right now',
  'Shop closing soon',
  'Delivery address outside area',
];

const DEFAULT_DOCUMENT_TITLE = 'HSP delivery — Hasilpur & Pakistan Express Delivery';

function stripUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj as Record<string, unknown>).filter(([, value]) => value !== undefined)
  ) as T;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return !(p.get('install') === '1' || p.get('download') === '1' || Boolean(p.get('waOrder')));
    } catch {
      return true;
    }
  });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('order');
  const [language, setLanguage] = useState<Language>('en');
  const [selectedCity, setSelectedCity] = useState<CityConfig>(PAKISTAN_CITIES[0]);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [customerBusinessFilter, setCustomerBusinessFilter] = useState<'ALL' | BusinessType>('ALL');
  const [customerShowFavorites, setCustomerShowFavorites] = useState(false);
  const [customerAccountOpen, setCustomerAccountOpen] = useState(false);
  const [customerResetSignal, setCustomerResetSignal] = useState(0);
  const [customerFavoriteCount, setCustomerFavoriteCount] = useState(0);
  const [customerNavFocus, setCustomerNavFocus] = useState<CustomerNavTab>('home');
  const customerSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [soundMuted, setSoundMuted] = useState(false);
  const [openBusinessRegisterForm, setOpenBusinessRegisterForm] = useState(false);

  // Demo Key Google Maps Quota Banner state
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [appSettings, setAppSettings] = useState<AppSettings>(() => {
    try {
      const saved = window.localStorage.getItem('hsp_app_settings');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppSettings>;
        const normalizedPkg =
          !parsed.playAndroidPackageName || parsed.playAndroidPackageName === 'hspdeliverypk.com'
            ? 'addeliverypk.com'
            : parsed.playAndroidPackageName;
        return { ...DEFAULT_APP_SETTINGS, ...parsed, playAndroidPackageName: normalizedPkg };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_APP_SETTINGS;
  });

  // Domain state (100% Live Cloud Firestore sync — zero demo records)
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [reviews, setReviews] = useState<RestaurantReview[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [salaryRecords, setSalaryRecords] = useState<SalaryPayment[]>([]);
  const [businessPayouts, setBusinessPayouts] = useState<BusinessPayout[]>([]);
  const [adCampaigns, setAdCampaigns] = useState<AdCampaign[]>([]);
  const [settlementHistory, setSettlementHistory] = useState<SettlementHistoryRecord[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [savedCustomerPhone, setSavedCustomerPhone] = useState<string>('');
  const [hasMorePastOrders, setHasMorePastOrders] = useState(false);
  const [loadingMorePastOrders, setLoadingMorePastOrders] = useState(false);
  const pastOrdersCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const activeOrdersBucketRef = useRef<Record<string, Order[]>>({});
  const pastOrdersMapRef = useRef<Map<string, Order>>(new Map());
  const hydratedWaOrdersRef = useRef<Map<string, Order>>(new Map());
  const loadedReviewStoresRef = useRef<Set<string>>(new Set());

  // Cart & Drawers
  const [cartRestaurantId, setCartRestaurantId] = useState<string | null>(null);
  const [cartItems, setCartItems] = useState<OrderItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [whatsappOrderModalOpen, setWhatsappOrderModalOpen] = useState(false);
  const initialWaLink = useMemo(() => {
    try {
      return parseWhatsAppOrderInput(window.location.search);
    } catch {
      return { orderId: null, orderCode: null, hydratedOrder: null };
    }
  }, []);
  const [highlightedWaOrderId, setHighlightedWaOrderId] = useState<string | null>(
    () => initialWaLink.orderId
  );
  const [requestedDashSection, setRequestedDashSection] = useState<DashSection | null>(
    () => (initialWaLink.orderId ? 'whatsapp' : null)
  );
  const [waLinkModalDismissed, setWaLinkModalDismissed] = useState(false);
  const [loadingWaOrderLink, setLoadingWaOrderLink] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyModalTab, setPolicyModalTab] = useState<PolicyModalTab>('customer');
  const [deliveryProofs, setDeliveryProofs] = useState<Record<string, DeliveryProofRecord>>({});
  const openPolicyModal = useCallback((tab: PolicyModalTab = 'customer') => {
    setPolicyModalTab(tab);
    setPolicyModalOpen(true);
  }, []);

  const handleSwitchTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Handle PWA deep links: ?privacy=1, shortcuts (?tab=...), share_target (?share=1), protocol_handlers (?protocol=...), and note_taking (?note=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('privacy') === '1' ||
      window.location.hash === '#privacy' ||
      window.location.pathname === '/privacy-policy'
    ) {
      setPolicyModalTab('privacy');
      setPolicyModalOpen(true);
    } else if (
      params.get('terms') === '1' ||
      window.location.hash === '#terms' ||
      window.location.pathname === '/terms'
    ) {
      setPolicyModalTab('terms');
      setPolicyModalOpen(true);
    } else if (
      params.get('delete-account') === '1' ||
      window.location.hash === '#delete-account' ||
      window.location.pathname === '/delete-account'
    ) {
      setPolicyModalTab('deletion');
      setPolicyModalOpen(true);
    }

    const tabParam = params.get('tab');
    if (
      tabParam === 'order' ||
      tabParam === 'track' ||
      tabParam === 'restaurant' ||
      tabParam === 'rider' ||
      tabParam === 'dashboard'
    ) {
      setActiveTab(tabParam);
    }

    if (params.get('share') === '1') {
      const sharedText = [params.get('title'), params.get('text'), params.get('url')]
        .filter(Boolean)
        .join(' ')
        .trim();
      if (sharedText) {
        setGlobalSearchQuery(sharedText.slice(0, 120));
        setActiveTab('order');
      }
    }

    const protocolVal = params.get('protocol');
    if (protocolVal) {
      const cleaned = protocolVal.replace(/^web\+hspdelivery:\/?\/?/i, '').trim();
      if (cleaned.toLowerCase().startsWith('track')) {
        setActiveTab('track');
      } else if (cleaned) {
        setGlobalSearchQuery(cleaned.slice(0, 120));
        setActiveTab('order');
      }
    }

    if (params.get('note') === '1') {
      setSupportOpen(true);
    }
  }, []);

  // Global Tactile Button Touch Ripple Glow (Non-Clipping, Compositor-Only)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const handlePointerDown = (ev: PointerEvent) => {
      if (reducedMotionQuery?.matches) return;
      const target = ev.target as HTMLElement | null;
      const btn = target?.closest('button, a.btn-tactile') as HTMLElement | null;
      if (!btn || (btn as HTMLButtonElement).disabled || btn.getAttribute('aria-disabled') === 'true') {
        return;
      }
      const computedPos = window.getComputedStyle(btn).position;
      if (computedPos === 'static') {
        btn.style.position = 'relative';
      }
      const rect = btn.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const host = document.createElement('span');
      host.className = 'hsp-ripple-host';
      host.setAttribute('aria-hidden', 'true');

      const dot = document.createElement('span');
      dot.className = 'hsp-ripple-dot';
      const x = ev.clientX ? ev.clientX - rect.left : rect.width / 2;
      const y = ev.clientY ? ev.clientY - rect.top : rect.height / 2;
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;

      host.appendChild(dot);
      btn.appendChild(host);
      window.setTimeout(() => {
        host.remove();
      }, 450);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  // Push Notifications & Toast
  const [notifications, setNotifications] = useState<PushNotification[]>([
    {
      id: 'notif-welcome',
      title: 'Welcome to HSP delivery · Hasilpur',
      body: 'Food, Grocery, Pharmacy, Bakery & Local Stores — Rs. 80 within 3 km (+Rs. 20/km), Cash on Delivery & live GPS tracking.',
      timestamp: new Date().toISOString(),
      type: 'status',
      read: false,
    },
  ]);
  const [activeToast, setActiveToast] = useState<
    (PushNotification & { actionLabel?: string; onAction?: () => void }) | null
  >(null);
  const [broadcastOrderId, setBroadcastOrderId] = useState<string | null>(null);

  // Customer ID (CST-XXXXX), Customer App Wallet, Admin Customer Directory & Day-Closing Report Ticker
  const [customerCode, setCustomerCode] = useState<string>(() => getOrCreateCustomerCode());
  const [customerWalletBalancePkr, setCustomerWalletBalancePkr] = useState<number>(0);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [allCustomerProfiles, setAllCustomerProfiles] = useState<UserProfileRecord[]>([]);
  const [walletModalOpen, setWalletModalOpen] = useState<boolean>(false);
  const [closingClockTick, setClosingClockTick] = useState<number>(() => Date.now());
  const [dismissedClosingAlertIds, setDismissedClosingAlertIds] = useState<Record<string, boolean>>({});
  const [broadcastRiderId, setBroadcastRiderId] = useState<string>('');
  const [notifPermission, setNotifPermission] = useState<SystemNotificationPermission>(() =>
    getNotificationPermissionState()
  );
  const [dismissedNotifBanner, setDismissedNotifBanner] = useState(false);
  const [businessBellCountdown, setBusinessBellCountdown] = useState<number | null>(null);
  const [riderBellCountdown, setRiderBellCountdown] = useState<number | null>(null);
  const [overlayRejectOrderId, setOverlayRejectOrderId] = useState<string | null>(null);
  const [overlayRejectReason, setOverlayRejectReason] = useState('');
  const [overlayRejectError, setOverlayRejectError] = useState('');

  // Support Chat
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([
    {
      id: 'sup-welcome',
      userId: 'system',
      senderName: 'HSP delivery Support',
      senderRole: 'support',
      text: 'Assalam-o-Alaikum! Welcome to HSP delivery Support. Ask about Hasilpur deliveries, stores, live GPS pins, Cash on Delivery, JazzCash, or EasyPaisa.',
      createdAt: new Date().toISOString(),
    },
  ]);

  const [sessionGrant, setSessionGrant] = useState<RoleSessionGrant>(() => {
    try {
      const saved = window.localStorage.getItem(GRANT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RoleSessionGrant;
        if (
          parsed &&
          ['customer', 'rider', 'business', 'staff', 'admin'].includes(parsed.role)
        ) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return { role: 'customer' };
  });
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [riderRegisterModalOpen, setRiderRegisterModalOpen] = useState(false);
  const [rolePromptReason, setRolePromptReason] = useState<string | undefined>(undefined);

  const seenOrderIdsRef = useRef<Record<string, boolean>>({});
  const prevOrderStateRef = useRef<
    Record<string, { status: OrderStatus; riderId?: string; rejectionReason?: string }>
  >({});
  const t = TRANSLATIONS[language];

  const isOwner = Boolean(user && isOwnerEmail(user.email) && user.emailVerified);
  const isVerifiedUser = Boolean(user && user.emailVerified);
  const sanitizeFirestoreId = (raw: string, fallbackPrefix = 'doc'): string => {
    const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
    return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
  };
  const clampText = (val: string | undefined, maxLen: number): string | undefined => {
    if (val === undefined) return undefined;
    const trimmed = val.trim();
    return trimmed ? trimmed.slice(0, maxLen) : undefined;
  };
  const notificationsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notificationsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        notificationsMenuRef.current &&
        !notificationsMenuRef.current.contains(e.target as Node)
      ) {
        setNotificationsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notificationsOpen]);

  // Unlock Web Audio API on first user gesture so background 15s bells play reliably
  useEffect(() => {
    const unlock = () => {
      unlockOrderAlertAudio();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Auto-dismiss Framer Motion splash screen quickly for smooth load
  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 900);
    return () => window.clearTimeout(timer);
  }, []);

  // Prompt for Role Selection when launched via download link, standalone PWA, or appinstalled
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isDownloadLaunch = params.get('download') === '1';
    const isInstallHandoff = params.get('install') === '1';
    const isEmbeddedIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();
    const isStandalone =
      !isEmbeddedIframe &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

    let hasSavedGrant = false;
    try {
      hasSavedGrant = Boolean(window.localStorage.getItem(GRANT_STORAGE_KEY));
    } catch {
      hasSavedGrant = false;
    }

    if (isDownloadLaunch || isInstallHandoff) {
      params.delete('download');
      params.delete('install');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
      if (!isStandalone) {
        // Open the 1-Click Device Installer immediately (handles native prompt, Chrome/Safari launch, and embedded frame breakout)
        openGlobalInstallModal(isDownloadLaunch ? 'qr' : 'handoff');
      } else if (!hasSavedGrant) {
        setRolePromptReason('App Installed · Select Your Account Role');
        setRoleModalOpen(true);
      }
    } else if (isStandalone && !hasSavedGrant) {
      setRolePromptReason('App Installed · Select Your Account Role');
      setRoleModalOpen(true);
    } else if (!hasSavedGrant) {
      setRolePromptReason('Welcome to HSP delivery');
      setRoleModalOpen(true);
    }

    const handleInstalled = () => {
      setRolePromptReason('App Installed · Select Your Account Role');
      setRoleModalOpen(true);
    };
    window.addEventListener('appinstalled', handleInstalled);
    return () => window.removeEventListener('appinstalled', handleInstalled);
  }, []);

  // Listen for Google Maps Demo Key Quota events
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Push notification helper + sound + optional OS notification & CTA trigger
  const pushNotification = useCallback(
    (
      title: string,
      body: string,
      type: PushNotification['type'],
      playOrderChime = false,
      options?: {
        systemTag?: string;
        actionLabel?: string;
        onAction?: () => void;
      }
    ) => {
      const notif: PushNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        body,
        timestamp: new Date().toISOString(),
        type,
        read: false,
      };
      setNotifications((prev) => [notif, ...prev].slice(0, 30));
      setActiveToast({
        ...notif,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });
      if (playOrderChime) {
        playOrderReceivedSound(soundMuted);
      } else {
        playStatusPing(soundMuted);
      }
      if (options?.systemTag) {
        showSystemNotification({
          title,
          body,
          tag: options.systemTag,
          renotify: true,
          requireInteraction: false,
        });
      }
      setTimeout(() => {
        setActiveToast((curr) => (curr?.id === notif.id ? null : curr));
      }, 6500);
    },
    [soundMuted]
  );

  const handleEnableBackgroundAlerts = async () => {
    unlockOrderAlertAudio();
    const result = await requestSystemNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      playStatusPing(false);
      showSystemNotification({
        title: 'HSP delivery Alerts Enabled',
        body: 'Background order notifications & 15-second repeating bells are now active even when minimized.',
        tag: 'hsp-alerts-ready',
        renotify: false,
        requireInteraction: false,
      });
      pushNotification(
        'Background Alerts Enabled',
        'Orders will now ring and notify every 15s even if you minimize the app.',
        'status'
      );
    }
  };

  const autoAdminGrantedUidRef = useRef<string | null>(null);
  const autoPublishedAdminRunRef = useRef<string | null>(null);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Cross-Device HSP Admin Office Auto-Open: signing in on ANY device with either authorized Admin email
  // automatically unlocks full HSP Admin Office control and lands directly on the Admin dashboard.
  useEffect(() => {
    if (!authReady) return;
    if (user && isOwnerEmail(user.email) && user.emailVerified) {
      if (autoAdminGrantedUidRef.current !== user.uid) {
        autoAdminGrantedUidRef.current = user.uid;
        const adminGrant: RoleSessionGrant = { role: 'admin', customerEmail: user.email || undefined };
        setSessionGrant(adminGrant);
        try {
          window.localStorage.setItem(GRANT_STORAGE_KEY, JSON.stringify(adminGrant));
        } catch {
          // ignore storage errors
        }
        setActiveTab('dashboard');
        setRoleModalOpen(false);
        pushNotification(
          'HSP Admin Office Active',
          `Signed in as ${user.email} — full cross-device control unlocked.`,
          'status'
        );
      }
    } else if (!user) {
      autoAdminGrantedUidRef.current = null;
      autoPublishedAdminRunRef.current = null;
      setOrders(Array.from(hydratedWaOrdersRef.current.values()));
      setRiders([]);
      setStaffMembers([]);
      setSalaryRecords([]);
      setBusinessPayouts([]);
      setSettlementHistory([]);
      setSessionGrant((prev) => (prev.role === 'admin' ? { role: 'customer' } : prev));
    }
  }, [authReady, user, pushNotification]);

  // Keep broadcastRiderId aligned with live Firestore riders
  useEffect(() => {
    if (riders.length === 0) {
      setBroadcastRiderId('');
      return;
    }
    if (!riders.some((r) => r.id === broadcastRiderId)) {
      setBroadcastRiderId(riders.find((r) => r.status === 'available')?.id || riders[0].id);
    }
  }, [riders, broadcastRiderId]);

  const deletedBusinessIdsRef = useRef<Set<string>>(
    new Set(appSettings.deletedBusinessIds || [])
  );

  useEffect(() => {
    const nextSet = new Set(appSettings.deletedBusinessIds || []);
    deletedBusinessIdsRef.current = nextSet;
    if (nextSet.size > 0) {
      setRestaurants((prev) => prev.filter((r) => !nextSet.has(r.id)));
      setMenuItems((prev) => prev.filter((m) => !nextSet.has(m.restaurantId)));
    }
  }, [appSettings.deletedBusinessIds]);

  // Low-Read Restaurants & Embedded MenuItems Fetch (getDocs limit(30) + 15-minute localStorage cache, NO onSnapshot)
  const fetchRestaurantsOnce = useCallback(async (forceRefresh = false) => {
    const deletedSet = deletedBusinessIdsRef.current;

    if (!forceRefresh) {
      try {
        const cachedRaw = window.localStorage.getItem(RESTAURANTS_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as {
            fetchedAt?: number;
            restaurants?: Restaurant[];
            menuItems?: MenuItem[];
          };
          if (
            typeof cached.fetchedAt === 'number' &&
            Date.now() - cached.fetchedAt < RESTAURANTS_CACHE_TTL_MS &&
            Array.isArray(cached.restaurants)
          ) {
            const validStores = cached.restaurants.filter((r) => !deletedSet.has(r.id));
            const validItems = Array.isArray(cached.menuItems)
              ? cached.menuItems.filter((m) => !deletedSet.has(m.restaurantId))
              : validStores.flatMap((r) => r.menuItems || []);
            setRestaurants(validStores);
            setMenuItems(validItems);
            return;
          }
        }
      } catch {
        // ignore corrupted cache
      }
    }

    try {
      const snap = await getDocs(query(collection(db, 'restaurants'), limit(30)));
      const remoteStores = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Restaurant, 'id'>) }))
        .filter((r) => !deletedSet.has(r.id));

      const collectedMenuMap = new Map<string, MenuItem>();
      const legacyStoreIds: string[] = [];

      remoteStores.forEach((store) => {
        if (Array.isArray(store.menuItems)) {
          store.menuItems.forEach((item) => {
            if (item && item.id) {
              collectedMenuMap.set(item.id, { ...item, restaurantId: store.id });
            }
          });
        } else {
          legacyStoreIds.push(store.id);
        }
      });

      // Backward compatibility: load subcollection once only for legacy stores lacking embedded menuItems
      if (legacyStoreIds.length > 0) {
        await Promise.all(
          legacyStoreIds.map(async (restId) => {
            try {
              const menuSnap = await getDocs(
                query(collection(db, 'restaurants', restId, 'menuItems'), limit(60))
              );
              menuSnap.docs.forEach((d) => {
                collectedMenuMap.set(d.id, {
                  id: d.id,
                  ...(d.data() as Omit<MenuItem, 'id'>),
                  restaurantId: restId,
                });
              });
            } catch {
              // Skip stores without subcollections or offline
            }
          })
        );
      }

      const collectedItems = Array.from(collectedMenuMap.values()).filter(
        (m) => !deletedSet.has(m.restaurantId)
      );

      setRestaurants(remoteStores);
      setMenuItems(collectedItems);
      writeRestaurantsCache(remoteStores, collectedItems);
    } catch (err) {
      console.warn('Restaurants one-time fetch info:', err instanceof Error ? err.message : err);
    }
  }, []);

  useEffect(() => {
    void fetchRestaurantsOnce(false);
  }, [fetchRestaurantsOnce]);

  // On-demand lazy review loader (fetches up to 15 reviews only when a customer opens a store)
  const handleLoadStoreReviews = useCallback(async (restaurantId: string) => {
    if (!restaurantId || loadedReviewStoresRef.current.has(restaurantId)) return;
    loadedReviewStoresRef.current.add(restaurantId);
    try {
      const reviewSnap = await getDocs(
        query(collection(db, 'restaurants', restaurantId, 'reviews'), limit(15))
      );
      const storeReviews = reviewSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<RestaurantReview, 'id'>),
      }));
      if (storeReviews.length > 0) {
        setReviews((prev) => {
          const map = new Map<string, RestaurantReview>();
          prev.forEach((rev) => map.set(rev.id, rev));
          storeReviews.forEach((rev) => map.set(rev.id, rev));
          return Array.from(map.values()).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
        });
      }
    } catch {
      loadedReviewStoresRef.current.delete(restaurantId);
    }
  }, []);

  // One-time cached Public App Settings fetch (15-min TTL, NO onSnapshot)
  useEffect(() => {
    let shouldFetch = true;
    try {
      const lastFetched = Number(window.localStorage.getItem(APP_SETTINGS_FETCHED_AT_KEY) || '0');
      if (lastFetched > 0 && Date.now() - lastFetched < RESTAURANTS_CACHE_TTL_MS) {
        shouldFetch = false;
      }
    } catch {
      shouldFetch = true;
    }
    if (!shouldFetch) return;

    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'appSettings', 'public'));
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as Partial<AppSettings>;
          const normalizedPkg =
            !data.playAndroidPackageName || data.playAndroidPackageName === 'hspdeliverypk.com'
              ? 'addeliverypk.com'
              : data.playAndroidPackageName;
          setAppSettings((prev) => {
            const next = { ...prev, ...data, playAndroidPackageName: normalizedPkg };
            try {
              window.localStorage.setItem('hsp_app_settings', JSON.stringify(next));
              window.localStorage.setItem(APP_SETTINGS_FETCHED_AT_KEY, String(Date.now()));
            } catch {
              // ignore storage errors
            }
            return next;
          });
        }
      } catch (err) {
        console.warn('App settings fetch info:', err instanceof Error ? err.message : err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // One-time User Profile fetch from users/{userId} (NO onSnapshot; loads savedAddresses across devices)
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setSavedAddresses([]);
      setSavedCustomerPhone('');
      setCustomerWalletBalancePkr(0);
      setCustomerCode(getOrCreateCustomerCode());
      return;
    }
    const derivedCode = getOrCreateCustomerCode(user.uid);
    setCustomerCode(derivedCode);

    const userDocRef = doc(db, 'users', user.uid);
    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserProfileRecord>;
          if (Array.isArray(data.savedAddresses)) {
            setSavedAddresses(data.savedAddresses.slice(0, 10));
          }
          if (data.phone) {
            setSavedCustomerPhone(data.phone);
          }
          const resolvedCode = getOrCreateCustomerCode(user.uid, data.customerCode);
          setCustomerCode(resolvedCode);
          setCustomerWalletBalancePkr(Math.max(0, Math.round(Number(data.walletBalancePkr) || 0)));
          if (!data.customerCode && user.emailVerified) {
            void setDoc(
              userDocRef,
              { customerCode: resolvedCode, updatedAt: new Date().toISOString() },
              { merge: true }
            ).catch(() => {});
          }
        } else if (user.emailVerified) {
          const nowIso = new Date().toISOString();
          const ownerCheck = isOwnerEmail(user.email) && user.emailVerified;
          void setDoc(
            userDocRef,
            stripUndefined({
              uid: user.uid,
              displayName: (user.displayName || user.email?.split('@')[0] || 'HSP Customer').slice(0, 100),
              email: user.email ? user.email.toLowerCase().slice(0, 160) : undefined,
              customerCode: derivedCode,
              walletBalancePkr: 0,
              city: 'Hasilpur',
              language: 'en',
              role: ownerCheck ? 'admin' : 'customer',
              createdAt: nowIso,
              updatedAt: nowIso,
            }),
            { merge: true }
          ).catch(() => {});
        }
      },
      (err) => {
        console.warn('User profile listener info:', err instanceof Error ? err.message : err);
      }
    );

    return () => {
      unsubProfile();
    };
  }, [authReady, user]);

  // Live Customer Wallet Transactions + Admin/Accountant Customer Directory
  useEffect(() => {
    if (!authReady || !user) {
      setWalletTransactions([]);
      setAllCustomerProfiles([]);
      return;
    }
    const ownerSignedIn = isOwnerEmail(user.email) && user.emailVerified;
    const isWalletOperatorStaff =
      sessionGrant.role === 'staff' &&
      Boolean(
        sessionGrant.staffMember?.permissions?.canManageCustomerWallets ||
          sessionGrant.staffMember?.permissions?.canManageAccounting ||
          sessionGrant.staffMember?.permissions?.canHandleCustomerCare
      );

    const txQuery =
      ownerSignedIn || isWalletOperatorStaff
        ? query(collection(db, 'walletTransactions'), limit(120))
        : query(
            collection(db, 'walletTransactions'),
            where('userId', '==', user.uid),
            limit(50)
          );

    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WalletTransaction, 'id'>) }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setWalletTransactions(list);
      },
      (err) => {
        console.warn('Wallet transactions listener info:', err instanceof Error ? err.message : err);
      }
    );

    let cancelled = false;
    if (ownerSignedIn || isWalletOperatorStaff) {
      void getDocs(query(collection(db, 'users'), limit(250)))
        .then((snap) => {
          if (cancelled) return;
          const profiles = snap.docs.map((d) => {
            const raw = d.data() as Partial<UserProfileRecord>;
            return {
              uid: raw.uid || d.id,
              displayName: raw.displayName || 'Customer',
              email: raw.email,
              phone: raw.phone,
              customerCode: raw.customerCode || getOrCreateCustomerCode(d.id),
              walletBalancePkr: Math.max(0, Math.round(Number(raw.walletBalancePkr) || 0)),
              city: raw.city || 'Hasilpur',
              language: (raw.language || 'en') as Language,
              role: (raw.role || 'customer') as UserRoleMode,
              savedAddresses: raw.savedAddresses,
              createdAt: raw.createdAt,
              updatedAt: raw.updatedAt,
            };
          });
          setAllCustomerProfiles(profiles);
        })
        .catch(() => {});
    } else {
      setAllCustomerProfiles([]);
    }

    return () => {
      cancelled = true;
      unsubTx();
    };
  }, [authReady, user, sessionGrant.role, sessionGrant.staffMember]);

  // 30-Second Pakistan-Time Clock for Automatic Store Day-Closing WhatsApp Report Alerts
  useEffect(() => {
    const interval = window.setInterval(() => {
      setClosingClockTick(Date.now());
    }, 30000);
    return () => window.clearInterval(interval);
  }, []);

  // Helper to merge Active real-time orders + Paginated Past order history cleanly
  const publishMergedOrders = useCallback(() => {
    const deduped = new Map<string, Order>();
    hydratedWaOrdersRef.current.forEach((ord, id) => {
      deduped.set(id, ord);
    });
    pastOrdersMapRef.current.forEach((ord, id) => {
      deduped.set(id, ord);
    });
    Object.values(activeOrdersBucketRef.current).forEach((list) => {
      list.forEach((ord) => deduped.set(ord.id, ord));
    });
    const merged = Array.from(deduped.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
    setOrders(merged);
    return merged;
  }, []);

  // Paginated Past Order History Loader (getDocs with limit(15) + cursor pagination)
  const buildPastOrdersPrimaryQuery = useCallback(
    (cursor?: QueryDocumentSnapshot<DocumentData> | null) => {
      if (!user) return null;
      const ordersRef = collection(db, 'orders');
      const ownerSignedIn = isOwnerEmail(user.email) && user.emailVerified;
      const constraints: Parameters<typeof query>[1][] = [
        where('status', 'in', COMPLETED_ORDER_STATUSES),
      ];
      if (!ownerSignedIn) {
        if (sessionGrant.role === 'business') {
          if (sessionGrant.businessId) {
            constraints.push(where('restaurantId', '==', sessionGrant.businessId));
          } else {
            constraints.push(where('restaurantOwnerId', '==', user.uid));
          }
        } else if (sessionGrant.role === 'rider') {
          constraints.push(where('riderId', '==', user.uid));
        } else {
          constraints.push(where('customerId', '==', user.uid));
        }
      }
      if (cursor) {
        constraints.push(startAfter(cursor));
      }
      constraints.push(limit(PAST_ORDERS_PAGE_SIZE));
      return query(ordersRef, ...constraints);
    },
    [user, sessionGrant.role, sessionGrant.businessId]
  );

  const handleLoadMorePastOrders = useCallback(async () => {
    if (!user || loadingMorePastOrders || !pastOrdersCursorRef.current) return;
    const nextQ = buildPastOrdersPrimaryQuery(pastOrdersCursorRef.current);
    if (!nextQ) return;
    setLoadingMorePastOrders(true);
    try {
      const snap = await getDocs(nextQ);
      snap.docs.forEach((d) => {
        pastOrdersMapRef.current.set(d.id, {
          id: d.id,
          ...(d.data() as Omit<Order, 'id'>),
        });
      });
      pastOrdersCursorRef.current =
        snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      setHasMorePastOrders(snap.docs.length === PAST_ORDERS_PAGE_SIZE);
      publishMergedOrders();
    } catch (err) {
      console.warn('Load more past orders info:', err instanceof Error ? err.message : err);
    } finally {
      setLoadingMorePastOrders(false);
    }
  }, [user, loadingMorePastOrders, buildPastOrdersPrimaryQuery, publishMergedOrders]);

  // Authenticated Orders: onSnapshot ONLY for Active Orders + One-time Paginated getDocs(limit(15)) for Past History
  useEffect(() => {
    if (!authReady || !user) return;
    const ownerSignedIn = isOwnerEmail(user.email) && user.emailVerified;
    const ordersRef = collection(db, 'orders');

    activeOrdersBucketRef.current = {};
    pastOrdersMapRef.current = new Map();
    pastOrdersCursorRef.current = null;
    setHasMorePastOrders(false);

    const handleActiveOrderTransitions = () => {
      const mergedOrders = publishMergedOrders();

      mergedOrders.forEach((ord) => {
        const prev = prevOrderStateRef.current[ord.id];
        if (!seenOrderIdsRef.current[ord.id]) {
          seenOrderIdsRef.current[ord.id] = true;
          prevOrderStateRef.current[ord.id] = {
            status: ord.status,
            riderId: ord.riderId,
            rejectionReason: ord.rejectionReason,
          };
          if (ord.status === 'placed' && Date.now() - new Date(ord.createdAt).getTime() < 25000) {
            if (ord.orderSource === 'whatsapp') {
              if (ownerSignedIn || sessionGrant.role === 'staff') {
                pushNotification(
                  `New WhatsApp Order · ${ord.orderCode}`,
                  `${ord.customerName} (${ord.customerPhone}) submitted a WhatsApp order (${(ord.distanceKm ?? 0).toFixed(1)} km · Delivery ${formatPkr(ord.deliveryFeePkr)}). Open Admin to confirm & notify riders.`,
                  'order',
                  true,
                  {
                    systemTag: `hsp-wa-new-${ord.id}`,
                    actionLabel: 'Review WhatsApp Order',
                    onAction: () => {
                      setHighlightedWaOrderId(ord.id);
                      setActiveTab('dashboard');
                    },
                  }
                );
              }
            } else {
              playBusinessOrderBell(soundMuted);
            }
          }
          return;
        }

        if (prev) {
          if (prev.status !== 'cancelled' && ord.status === 'cancelled' && ord.rejectionReason) {
            pushNotification(
              `Order Rejected · ${ord.orderCode}`,
              `${ord.restaurantName}: ${ord.rejectionReason}`,
              'status',
              true,
              { systemTag: `hsp-reject-${ord.id}` }
            );
          }

          if (prev.status === 'placed' && ord.status === 'confirmed') {
            if (ord.customerId === user.uid) {
              pushNotification(
                `Store Accepted · ${ord.orderCode}`,
                `${ord.restaurantName} accepted your order! Alerting all available riders now.`,
                'status',
                false,
                { systemTag: `hsp-accept-${ord.id}` }
              );
            }
          }

          if (!prev.riderId && ord.riderId) {
            const isBizOwner =
              ord.restaurantOwnerId === user.uid ||
              (Boolean(user.email) && ord.restaurantOwnerEmail === user.email?.toLowerCase());
            if (ord.customerId === user.uid) {
              pushNotification(
                `Rider Accepted · ${ord.orderCode}`,
                `${ord.riderName || 'An HSP rider'} accepted your order and is heading to ${ord.restaurantName} for pickup.`,
                'status',
                true,
                { systemTag: `hsp-rider-cust-${ord.id}` }
              );
            } else if (isBizOwner) {
              pushNotification(
                `Rider Assigned · ${ord.orderCode}`,
                `${ord.riderName || 'HSP Rider'} (${ord.riderPhone || ''}) accepted ${ord.orderCode} and is coming for pickup.`,
                'status',
                true,
                { systemTag: `hsp-rider-biz-${ord.id}` }
              );
            }
          }

          const wasPrePickup =
            prev.status === 'placed' || prev.status === 'confirmed' || prev.status === 'preparing';
          const isNowPickedUp = ord.status === 'picked_up' || ord.status === 'on_the_way';
          if (wasPrePickup && isNowPickedUp && ord.customerId === user.uid) {
            pushNotification(
              `Order Picked Up! · ${ord.orderCode}`,
              `${ord.riderName || 'Your rider'} picked up your order from ${ord.restaurantName}. Live rider GPS is now unlocked!`,
              'order',
              true,
              {
                systemTag: `hsp-pickup-${ord.id}`,
                actionLabel: 'View Live Rider Location',
                onAction: () => {
                  setSelectedOrderId(ord.id);
                  setActiveTab('track');
                },
              }
            );
          }
        }

        prevOrderStateRef.current[ord.id] = {
          status: ord.status,
          riderId: ord.riderId,
          rejectionReason: ord.rejectionReason,
        };
      });
    };

    const unsubList: Array<() => void> = [];
    const attachActiveOrderQuery = (key: string, q: ReturnType<typeof query>) => {
      const unsub = onSnapshot(
        q,
        (snap) => {
          const prevBucket = activeOrdersBucketRef.current[key] || [];
          const nextBucket = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Order, 'id'>),
          }));
          const nextIds = new Set(nextBucket.map((o) => o.id));

          // If an order left the active snapshot (reached delivered/cancelled), fetch its final state once into pastOrders
          const exitedIds = prevBucket.filter((o) => !nextIds.has(o.id)).map((o) => o.id);
          if (exitedIds.length > 0) {
            void Promise.all(
              exitedIds.map(async (exitedId) => {
                try {
                  const finalSnap = await getDoc(doc(db, 'orders', exitedId));
                  if (finalSnap.exists()) {
                    const finalOrd = {
                      id: finalSnap.id,
                      ...(finalSnap.data() as Omit<Order, 'id'>),
                    };
                    if (COMPLETED_ORDER_STATUSES.includes(finalOrd.status)) {
                      pastOrdersMapRef.current.set(finalOrd.id, finalOrd);
                      publishMergedOrders();
                    }
                  }
                } catch {
                  // ignore if deleted or offline
                }
              })
            );
          }

          activeOrdersBucketRef.current[key] = nextBucket;
          handleActiveOrderTransitions();
        },
        (err) => {
          if (key === 'primary') {
            handleFirestoreError(err, OperationType.LIST, 'orders');
          } else {
            console.warn(`Active orders sub-listener (${key}) info:`, err.message);
          }
        }
      );
      unsubList.push(unsub);
    };

    // Real-time onSnapshot ONLY for active orders (placed / confirmed / preparing / picked_up / on_the_way)
    if (ownerSignedIn) {
      attachActiveOrderQuery(
        'primary',
        query(ordersRef, where('status', 'in', ACTIVE_ORDER_STATUSES))
      );
    } else {
      attachActiveOrderQuery(
        'primary',
        query(
          ordersRef,
          where('customerId', '==', user.uid),
          where('status', 'in', ACTIVE_ORDER_STATUSES)
        )
      );
      if (sessionGrant.role === 'business') {
        if (sessionGrant.businessId && user.emailVerified) {
          attachActiveOrderQuery(
            'bizById',
            query(
              ordersRef,
              where('restaurantId', '==', sessionGrant.businessId),
              where('status', 'in', ACTIVE_ORDER_STATUSES)
            )
          );
        }
        attachActiveOrderQuery(
          'bizUid',
          query(
            ordersRef,
            where('restaurantOwnerId', '==', user.uid),
            where('status', 'in', ACTIVE_ORDER_STATUSES)
          )
        );
        if (user.emailVerified && user.email) {
          attachActiveOrderQuery(
            'bizEmail',
            query(
              ordersRef,
              where('restaurantOwnerEmail', '==', user.email.toLowerCase()),
              where('status', 'in', ACTIVE_ORDER_STATUSES)
            )
          );
        }
      }
      if (sessionGrant.role === 'rider') {
        if (user.emailVerified) {
          attachActiveOrderQuery(
            'riderBroadcast',
            query(
              ordersRef,
              where('awaitingRiderDispatch', '==', true),
              where('status', 'in', ['confirmed', 'preparing'])
            )
          );
        }
        attachActiveOrderQuery(
          'riderUid',
          query(
            ordersRef,
            where('riderId', '==', user.uid),
            where('status', 'in', ACTIVE_ORDER_STATUSES)
          )
        );
        if (sessionGrant.riderId) {
          attachActiveOrderQuery(
            'riderRecordId',
            query(
              ordersRef,
              where('riderId', '==', sessionGrant.riderId),
              where('status', 'in', ACTIVE_ORDER_STATUSES)
            )
          );
        }
        if (user.emailVerified && user.email) {
          attachActiveOrderQuery(
            'riderEmail',
            query(
              ordersRef,
              where('riderEmail', '==', user.email.toLowerCase()),
              where('status', 'in', ACTIVE_ORDER_STATUSES)
            )
          );
        }
      }
    }

    // One-time paginated getDocs(limit(15)) for completed/cancelled order history
    let cancelledHistory = false;
    void (async () => {
      const initialHistoryQ = buildPastOrdersPrimaryQuery(null);
      if (!initialHistoryQ) return;
      try {
        const snap = await getDocs(initialHistoryQ);
        if (cancelledHistory) return;
        snap.docs.forEach((d) => {
          const ord = { id: d.id, ...(d.data() as Omit<Order, 'id'>) };
          pastOrdersMapRef.current.set(d.id, ord);
          seenOrderIdsRef.current[d.id] = true;
          prevOrderStateRef.current[d.id] = {
            status: ord.status,
            riderId: ord.riderId,
            rejectionReason: ord.rejectionReason,
          };
        });
        pastOrdersCursorRef.current =
          snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
        setHasMorePastOrders(snap.docs.length === PAST_ORDERS_PAGE_SIZE);
        publishMergedOrders();
      } catch (err) {
        console.warn('Past orders history fetch info:', err instanceof Error ? err.message : err);
      }
    })();

    const unsubOrders = () => {
      cancelledHistory = true;
      unsubList.forEach((fn) => fn());
    };

    const supportRef = collection(db, 'supportMessages');
    const supportQuery = ownerSignedIn
      ? query(supportRef)
      : query(supportRef, where('userId', '==', user.uid));

    const unsubSupport = onSnapshot(
      supportQuery,
      (snap) => {
        const remoteMsgs = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportMessage, 'id'>) }))
          .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
        if (remoteMsgs.length > 0) {
          setSupportMessages((prev) => {
            const welcome = prev[0];
            return welcome ? [welcome, ...remoteMsgs] : remoteMsgs;
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'supportMessages');
      }
    );

    let unsubRiders: (() => void) | null = null;
    let unsubStaff: (() => void) | null = null;
    let unsubSalaries: (() => void) | null = null;
    let unsubPayouts: (() => void) | null = null;

    if (ownerSignedIn) {
      unsubRiders = onSnapshot(
        collection(db, 'riders'),
        (snap) => {
          const remoteRiders = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Rider, 'id'>) }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setRiders(remoteRiders);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'riders');
        }
      );

      unsubStaff = onSnapshot(
        collection(db, 'staffMembers'),
        (snap) => {
          const remoteStaff = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffMember, 'id'>) }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setStaffMembers(remoteStaff);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'staffMembers');
        }
      );

      unsubSalaries = onSnapshot(
        collection(db, 'salaryRecords'),
        (snap) => {
          const remoteSalaries = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SalaryPayment, 'id'>),
          }));
          setSalaryRecords(remoteSalaries);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'salaryRecords');
        }
      );

      unsubPayouts = onSnapshot(
        collection(db, 'businessPayouts'),
        (snap) => {
          const remotePayouts = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BusinessPayout, 'id'>),
          }));
          setBusinessPayouts(remotePayouts);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'businessPayouts');
        }
      );
    } else if (user) {
      const ownerPayoutBuckets: Record<string, BusinessPayout[]> = {};
      const mergeOwnerPayouts = () => {
        const map = new Map<string, BusinessPayout>();
        Object.values(ownerPayoutBuckets)
          .flat()
          .forEach((p) => map.set(p.id, p));
        setBusinessPayouts(Array.from(map.values()));
      };

      const ownerUnsubs: Array<() => void> = [];
      ownerUnsubs.push(
        onSnapshot(
          query(collection(db, 'businessPayouts'), where('ownerId', '==', user.uid)),
          (snap) => {
            ownerPayoutBuckets.byUid = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<BusinessPayout, 'id'>),
            }));
            mergeOwnerPayouts();
          },
          () => {
            // Non-business users may not have matching payout records
          }
        )
      );
      if (user.email) {
        ownerUnsubs.push(
          onSnapshot(
            query(
              collection(db, 'businessPayouts'),
              where('ownerEmail', '==', user.email.toLowerCase())
            ),
            (snap) => {
              ownerPayoutBuckets.byEmail = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<BusinessPayout, 'id'>),
              }));
              mergeOwnerPayouts();
            },
            () => {
              // ignore scoped permission errors for non-verified accounts
            }
          )
        );
      }
      unsubPayouts = () => ownerUnsubs.forEach((fn) => fn());
    }

    if (!ownerSignedIn && user.emailVerified && sessionGrant.role === 'rider') {
      const mergeRiderDocs = (docs: Rider[]) => {
        if (docs.length === 0) return;
        setRiders((prev) => {
          const map = new Map<string, Rider>();
          prev.forEach((r) => map.set(r.id, r));
          docs.forEach((r) => map.set(r.id, r));
          return Array.from(map.values());
        });
      };
      const riderUnsubs: Array<() => void> = [];
      if (sessionGrant.riderId) {
        riderUnsubs.push(
          onSnapshot(
            doc(db, 'riders', sessionGrant.riderId),
            (snap) => {
              if (snap.exists()) {
                mergeRiderDocs([{ id: snap.id, ...(snap.data() as Omit<Rider, 'id'>) }]);
              }
            },
            (err) => {
              console.warn('Rider profile sync info:', err.message);
            }
          )
        );
      }
      if (user.email) {
        riderUnsubs.push(
          onSnapshot(
            query(collection(db, 'riders'), where('email', '==', user.email.toLowerCase())),
            (snap) => {
              mergeRiderDocs(
                snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Rider, 'id'>) }))
              );
            },
            (err) => {
              console.warn('Rider email profile sync info:', err.message);
            }
          )
        );
      }
      unsubRiders = () => riderUnsubs.forEach((fn) => fn());
    }

    return () => {
      unsubOrders();
      unsubSupport();
      if (unsubRiders) unsubRiders();
      if (unsubStaff) unsubStaff();
      if (unsubSalaries) unsubSalaries();
      if (unsubPayouts) unsubPayouts();
    };
  }, [
    authReady,
    user,
    soundMuted,
    sessionGrant.role,
    sessionGrant.businessId,
    sessionGrant.riderId,
    sessionGrant.loginId,
    pushNotification,
    publishMergedOrders,
    buildPastOrdersPrimaryQuery,
  ]);

  // Low-Read In-App Advertising Campaigns (15-min cached getDocs for customers; live management for Admin)
  useEffect(() => {
    if (!authReady) return;
    const isAdminUser = isOwnerEmail(user?.email);

    if (isAdminUser) {
      const unsub = onSnapshot(
        collection(db, 'adCampaigns'),
        (snap) => {
          const allAds = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AdCampaign, 'id'>) }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setAdCampaigns(allAds);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'adCampaigns');
        }
      );
      return () => unsub();
    }

    let cancelled = false;
    void (async () => {
      const mergedMap = new Map<string, AdCampaign>();

      // Check 15-min cache for public active ads
      let usedCache = false;
      try {
        const cachedRaw = window.localStorage.getItem(ADS_CACHE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as { fetchedAt?: number; ads?: AdCampaign[] };
          if (
            typeof parsed.fetchedAt === 'number' &&
            Date.now() - parsed.fetchedAt < RESTAURANTS_CACHE_TTL_MS &&
            Array.isArray(parsed.ads)
          ) {
            parsed.ads.forEach((ad) => mergedMap.set(ad.id, ad));
            usedCache = true;
          }
        }
      } catch {
        // ignore cache errors
      }

      if (!usedCache) {
        try {
          const activeSnap = await getDocs(
            query(collection(db, 'adCampaigns'), where('status', '==', 'active'), limit(15))
          );
          const activeList = activeSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AdCampaign, 'id'>),
          }));
          activeList.forEach((ad) => mergedMap.set(ad.id, ad));
          try {
            window.localStorage.setItem(
              ADS_CACHE_KEY,
              JSON.stringify({ fetchedAt: Date.now(), ads: activeList })
            );
          } catch {
            // ignore storage errors
          }
        } catch {
          // ignore if offline
        }
      }

      if (user && sessionGrant.role === 'business') {
        try {
          const ownSnap = await getDocs(
            query(collection(db, 'adCampaigns'), where('ownerId', '==', user.uid), limit(20))
          );
          ownSnap.docs.forEach((d) => {
            mergedMap.set(d.id, { id: d.id, ...(d.data() as Omit<AdCampaign, 'id'>) });
          });
        } catch {
          // ignore
        }
      }

      if (!cancelled) {
        setAdCampaigns(
          Array.from(mergedMap.values()).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          )
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, sessionGrant.role]);

  // Load Past Daily Settlement Reports from businessPayouts/{payoutId}/settlement_history subcollection
  const payoutIdsKey = useMemo(
    () =>
      businessPayouts
        .map((p) => p.id)
        .sort()
        .join('|'),
    [businessPayouts]
  );

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    const isAdminUser = isOwnerEmail(user.email);
    const payoutIds = payoutIdsKey ? payoutIdsKey.split('|') : [];
    if (payoutIds.length === 0) return;

    const loadSettlementHistory = async () => {
      const collected = new Map<string, SettlementHistoryRecord>();

      await Promise.all(
        payoutIds.map(async (payoutId) => {
          try {
            if (isAdminUser) {
              const snap = await getDocs(
                collection(db, 'businessPayouts', payoutId, 'settlement_history')
              );
              snap.docs.forEach((d) => {
                collected.set(d.id, {
                  id: d.id,
                  ...(d.data() as Omit<SettlementHistoryRecord, 'id'>),
                });
              });
            } else {
              const uidSnap = await getDocs(
                query(
                  collection(db, 'businessPayouts', payoutId, 'settlement_history'),
                  where('ownerId', '==', user.uid)
                )
              );
              uidSnap.docs.forEach((d) => {
                collected.set(d.id, {
                  id: d.id,
                  ...(d.data() as Omit<SettlementHistoryRecord, 'id'>),
                });
              });
              if (user.email) {
                const emailSnap = await getDocs(
                  query(
                    collection(db, 'businessPayouts', payoutId, 'settlement_history'),
                    where('ownerEmail', '==', user.email.toLowerCase())
                  )
                ).catch(() => null);
                emailSnap?.docs.forEach((d) => {
                  collected.set(d.id, {
                    id: d.id,
                    ...(d.data() as Omit<SettlementHistoryRecord, 'id'>),
                  });
                });
              }
            }
          } catch {
            // Skip payout documents that have no subcollection or belong to other stores
          }
        })
      );

      if (!cancelled) {
        setSettlementHistory((prev) => {
          const map = new Map<string, SettlementHistoryRecord>();
          prev.forEach((rec) => map.set(rec.id, rec));
          collected.forEach((rec, id) => map.set(id, rec));
          return Array.from(map.values()).sort((a, b) =>
            (b.settledAt || b.createdAt || '').localeCompare(a.settledAt || a.createdAt || '')
          );
        });
      }
    };

    void loadSettlementHistory();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, payoutIdsKey]);

  const syncAccessPass = async (
    pass: AccessPass,
    email?: string,
    rawPassword?: string
  ): Promise<{ passwordUpdatedAt?: string } | null> => {
    if (!isOwner || !pass.passId) return null;
    try {
      const emailHash = email ? await hashEmailForPass(email) : pass.emailHash;
      const passwordCred =
        rawPassword && rawPassword.trim().length >= 6
          ? await createPasswordCredential(rawPassword)
          : null;
      await setDoc(
        doc(db, 'accessPasses', pass.passId.toUpperCase()),
        stripUndefined({
          ...pass,
          passId: pass.passId.toUpperCase(),
          ...(emailHash ? { emailHash } : {}),
          ...(passwordCred || {}),
        }),
        { merge: true }
      );
      return passwordCred ? { passwordUpdatedAt: passwordCred.passwordUpdatedAt } : {};
    } catch (err) {
      console.warn('AccessPass sync info:', err);
      return null;
    }
  };

  // Cart handlers
  const handleAddToCart = (
    restaurant: Restaurant,
    item: MenuItem,
    variety?: MenuItemVariety
  ) => {
    const cartItemId = variety ? `${item.id}::${variety.id}` : item.id;
    const cartItemName = variety ? `${item.name} (${variety.label})` : item.name;
    const cartItemPrice = variety ? variety.pricePkr : item.pricePkr;

    if (cartRestaurantId && cartRestaurantId !== restaurant.id) {
      setCartItems([
        {
          menuItemId: cartItemId,
          name: cartItemName,
          ...(variety ? { varietyLabel: variety.label } : {}),
          pricePkr: cartItemPrice,
          quantity: 1,
          imageUrl: item.imageUrl,
        },
      ]);
      setCartRestaurantId(restaurant.id);
      return;
    }
    setCartRestaurantId(restaurant.id);
    setCartItems((prev) => {
      const existing = prev.find((i) => i.menuItemId === cartItemId);
      if (existing) {
        return prev.map((i) =>
          i.menuItemId === cartItemId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          menuItemId: cartItemId,
          name: cartItemName,
          ...(variety ? { varietyLabel: variety.label } : {}),
          pricePkr: cartItemPrice,
          quantity: 1,
          imageUrl: item.imageUrl,
        },
      ];
    });
  };

  const handleUpdateCartQty = (menuItemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((i) => (i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleClearCart = () => {
    setCartItems([]);
    setCartRestaurantId(null);
  };

  const handleReorderPastOrder = (order: Order) => {
    setCartRestaurantId(order.restaurantId);
    setCartItems(order.items.map((item) => ({ ...item })));
    setCheckoutOpen(true);
    pushNotification(
      `Re-order Ready · ${order.restaurantName}`,
      `${order.items.reduce((s, i) => s + i.quantity, 0)} item(s) loaded into your cart for quick checkout.`,
      'order'
    );
  };

  const handleDeleteMyAccount = useCallback(async () => {
    try {
      if (user) {
        try {
          await deleteDoc(doc(db, 'users', user.uid));
        } catch (err) {
          console.warn('Account profile document cleanup skipped or already absent:', err);
        }
      }
      try {
        window.localStorage.removeItem(GRANT_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      setSessionGrant({ role: 'customer' });
      setCartItems([]);
      setCartRestaurantId(null);
      if (user) {
        await signOutUser();
      }
      pushNotification(
        'Account & Local Session Cleared',
        'Your user profile document and local session data have been deleted in compliance with Google Play policies.',
        'status'
      );
    } catch (error) {
      console.error('Account deletion error:', error);
      throw error;
    }
  }, [user, pushNotification]);

  const cartRestaurant = restaurants.find((r) => r.id === cartRestaurantId) || null;

  // Step 1: Customer Places Order (Sent directly to Business Owner first — NOT to riders yet)
  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    deliveryNotes: string;
    deliveryLat: number;
    deliveryLng: number;
    distanceKm: number;
    deliveryFeePkr: number;
    tipPkr: number;
    riderEarningPkr: number;
    walletUsedPkr?: number;
    cashDueAfterWalletPkr?: number;
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    paymentProofImage?: string;
  }) => {
    if (!cartRestaurant || cartItems.length === 0) return;
    if (isAccountSuspended(cartRestaurant)) {
      pushNotification(
        'Store Temporarily Unavailable',
        `${cartRestaurant.name} is temporarily suspended by HSP Admin and cannot accept new orders right now.`,
        'status'
      );
      return;
    }
    if (!isOwner && (appSettings.maintenanceMode || appSettings.acceptingOrders === false)) {
      pushNotification(
        'Ordering Temporarily Paused',
        appSettings.maintenanceMessage || 'New orders are paused right now. Please try again shortly.',
        'status'
      );
      return;
    }

    const subtotalPkr = cartItems.reduce((s, i) => s + i.pricePkr * i.quantity, 0);
    const totalPkr = subtotalPkr + payload.deliveryFeePkr + payload.tipPkr;
    const safeWalletUsedPkr = Math.max(
      0,
      Math.min(
        Math.floor(customerWalletBalancePkr || 0),
        Math.round(payload.walletUsedPkr || 0),
        Math.round(totalPkr)
      )
    );
    const cashDueAfterWalletPkr = Math.max(0, Math.round(totalPkr) - safeWalletUsedPkr);
    const orderId = `ord-${Date.now()}`;
    const orderCode = `HSP-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowIso = new Date().toISOString();
    const resolvedCustomerCode = getOrCreateCustomerCode(user?.uid, customerCode);

    const guaranteedRiderEarningPkr =
      payload.riderEarningPkr > 0
        ? Math.round(payload.riderEarningPkr)
        : calculateRiderDeliveryEarningPkr(payload.distanceKm, appSettings);

    const liveRestaurant =
      restaurants.find((r) => r.id === cartRestaurant.id) || cartRestaurant;

    const newOrderRaw: Order = {
      id: orderId,
      orderCode,
      customerId: user?.uid || 'guest-customer',
      customerCode: resolvedCustomerCode,
      customerName: clampText(payload.customerName, 100) || 'HSP Customer',
      customerPhone: clampText(payload.customerPhone, 30) || '',
      restaurantId: liveRestaurant.id,
      restaurantName: clampText(liveRestaurant.name, 120) || 'Store',
      restaurantOwnerId: liveRestaurant.ownerId || undefined,
      restaurantOwnerEmail: liveRestaurant.ownerEmail?.trim().toLowerCase().slice(0, 160) || undefined,
      restaurantLat: liveRestaurant.lat,
      restaurantLng: liveRestaurant.lng,
      city: clampText(liveRestaurant.city, 60) || 'Hasilpur',
      items: cartItems.slice(0, 50),
      subtotalPkr: Math.max(0, Math.min(500000, Math.round(subtotalPkr))),
      deliveryFeePkr: Math.max(0, Math.min(50000, Math.round(payload.deliveryFeePkr))),
      tipPkr: Math.max(0, Math.min(50000, Math.round(payload.tipPkr))),
      riderEarningPkr: Math.max(0, Math.min(50000, guaranteedRiderEarningPkr)),
      totalPkr: Math.max(1, Math.min(500000, Math.round(totalPkr))),
      walletUsedPkr: safeWalletUsedPkr > 0 ? safeWalletUsedPkr : undefined,
      cashDueAfterWalletPkr: safeWalletUsedPkr > 0 ? cashDueAfterWalletPkr : undefined,
      paymentMethod: payload.paymentMethod,
      paymentStatus:
        payload.paymentMethod === 'WALLET' || cashDueAfterWalletPkr === 0
          ? 'paid'
          : payload.paymentMethod === 'COD'
            ? 'pending_cod'
            : 'paid',
      paymentRef: clampText(payload.paymentRef, 80),
      paymentProofImage:
        payload.paymentProofImage && payload.paymentProofImage.length <= 120000
          ? payload.paymentProofImage
          : undefined,
      status: 'placed',
      awaitingRiderDispatch: false,
      deliveryAddress: (payload.deliveryAddress.trim().length >= 3
        ? payload.deliveryAddress.trim()
        : `${cartRestaurant.city} Delivery`
      ).slice(0, 300),
      deliveryNotes: clampText(payload.deliveryNotes, 240),
      deliveryLat: payload.deliveryLat,
      deliveryLng: payload.deliveryLng,
      riderLat: cartRestaurant.lat,
      riderLng: cartRestaurant.lng,
      etaMinutes: Math.max(5, Math.min(600, Math.round(cartRestaurant.deliveryTimeMin || 25))),
      distanceKm: Math.max(0, Math.min(500, Number(payload.distanceKm.toFixed(2)))),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const newOrder = stripUndefined(newOrderRaw);

    seenOrderIdsRef.current[orderId] = true;
    prevOrderStateRef.current[orderId] = { status: 'placed' };

    const nextWalletBalance = Math.max(0, Math.round(customerWalletBalancePkr) - safeWalletUsedPkr);

    if (isVerifiedUser && user) {
      const { id: _omitId, ...firestoreDoc } = newOrder;
      try {
        await setDoc(doc(db, 'orders', orderId), stripUndefined(firestoreDoc));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      // Deduct used wallet balance & record immutable debit ledger entry
      if (safeWalletUsedPkr > 0) {
        setCustomerWalletBalancePkr(nextWalletBalance);
        const txId = `wtx-${Date.now()}`;
        const debitTx: Omit<WalletTransaction, 'id'> = {
          userId: user.uid,
          customerCode: resolvedCustomerCode,
          customerName: newOrder.customerName,
          type: 'debit',
          amountPkr: safeWalletUsedPkr,
          balanceAfterPkr: nextWalletBalance,
          reason: `Applied to Order #${orderCode} (${cartRestaurant.name})`,
          orderCode,
          performedByName: newOrder.customerName,
          performedByRole: 'customer',
          createdAt: nowIso,
        };
        void setDoc(doc(db, 'walletTransactions', txId), stripUndefined(debitTx)).catch(() => {});
      }

      // Sync customer's saved delivery address, phone, customerCode & updated wallet balance
      const nextAddr: SavedAddress = {
        id: `addr-${Date.now()}`,
        label: cartRestaurant.city || selectedCity.name,
        address: newOrder.deliveryAddress,
        city: cartRestaurant.city || selectedCity.name,
        lat: newOrder.deliveryLat,
        lng: newOrder.deliveryLng,
        updatedAt: nowIso,
      };
      const mergedAddresses = [
        nextAddr,
        ...savedAddresses.filter(
          (a) => a.address.trim().toLowerCase() !== nextAddr.address.trim().toLowerCase()
        ),
      ].slice(0, 10);
      setSavedAddresses(mergedAddresses);
      if (newOrder.customerPhone) {
        setSavedCustomerPhone(newOrder.customerPhone);
      }
      const userProfilePayload = stripUndefined({
        uid: user.uid,
        displayName: (user.displayName || newOrder.customerName || 'HSP Customer').slice(0, 100),
        email: user.email ? user.email.toLowerCase().slice(0, 160) : undefined,
        phone: newOrder.customerPhone || savedCustomerPhone || undefined,
        customerCode: resolvedCustomerCode,
        walletBalancePkr: nextWalletBalance,
        city: (selectedCity.name || 'Hasilpur').slice(0, 60),
        language,
        role: isOwner ? 'admin' : 'customer',
        savedAddresses: mergedAddresses,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      void setDoc(doc(db, 'users', user.uid), userProfilePayload, { merge: true }).catch(() => {
        // Non-blocking profile sync
      });
    } else {
      pushNotification(
        'Sign In Required for Live Orders',
        'Please sign in with Google so your order is sent live to the store and rider.',
        'status'
      );
      throw new Error('Please sign in with Google first so your order reaches the store live.');
    }

    pushNotification(
      `Order Placed · ${orderCode}`,
      `Sent directly to ${cartRestaurant.name}. Business owner is being alerted every 15s until they respond.`,
      'order',
      true,
      { systemTag: `hsp-placed-${orderId}` }
    );

    handleClearCart();
    setCheckoutOpen(false);
    setSelectedOrderId(orderId);
    setActiveTab('track');
  };

  // WhatsApp Custom Order Flow (Step 2): Customer attaches photo + note + GPS pin → app calculates delivery fee & generates Admin link
  const handleCreateWhatsAppOrder = async (
    payload: WhatsAppOrderSubmitPayload
  ): Promise<{ order: Order; orderLink: string }> => {
    const orderId = `ord-${Date.now()}`;
    const orderCode = `HSP-WA-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowIso = new Date().toISOString();
    const noteSummary =
      payload.whatsappItemNote.trim().slice(0, 72) || 'Custom WhatsApp Order';

    const newOrderBase: Order = {
      id: orderId,
      orderCode,
      orderSource: 'whatsapp',
      customerId: user?.uid || 'guest-customer',
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      restaurantId: 'whatsapp-custom',
      restaurantName: 'WhatsApp Custom Order',
      restaurantLat: selectedCity.center.lat,
      restaurantLng: selectedCity.center.lng,
      city: selectedCity.name,
      items: [
        {
          menuItemId: 'whatsapp-custom',
          name: noteSummary,
          pricePkr: 0,
          quantity: 1,
        },
      ],
      subtotalPkr: 0,
      deliveryFeePkr: Math.max(0, Math.min(50000, Math.round(payload.deliveryFeePkr))),
      tipPkr: 0,
      riderEarningPkr: Math.max(
        0,
        Math.min(
          50000,
          payload.riderEarningPkr > 0
            ? Math.round(payload.riderEarningPkr)
            : calculateRiderDeliveryEarningPkr(payload.distanceKm, appSettings)
        )
      ),
      totalPkr: Math.max(1, Math.min(500000, Math.round(payload.deliveryFeePkr))),
      paymentMethod: 'COD',
      paymentStatus: 'pending_cod',
      status: 'placed',
      awaitingRiderDispatch: false,
      deliveryAddress: (payload.deliveryAddress.trim().length >= 3
        ? payload.deliveryAddress.trim()
        : `${selectedCity.name} Delivery`
      ).slice(0, 300),
      deliveryNotes: clampText(payload.whatsappItemNote, 240),
      deliveryLat: payload.deliveryLat,
      deliveryLng: payload.deliveryLng,
      riderLat: selectedCity.center.lat,
      riderLng: selectedCity.center.lng,
      etaMinutes: Math.max(15, Math.min(600, Math.round(12 + payload.distanceKm * 3.5))),
      distanceKm: Math.max(0, Math.min(500, Number(payload.distanceKm.toFixed(2)))),
      whatsappItemPhoto:
        payload.whatsappItemPhoto && payload.whatsappItemPhoto.length <= 120000
          ? payload.whatsappItemPhoto
          : undefined,
      whatsappItemNote: clampText(payload.whatsappItemNote, 500),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const linkSafePhoto = newOrderBase.whatsappItemPhoto
      ? await createCompactWhatsAppPhotoThumbnail(newOrderBase.whatsappItemPhoto)
      : undefined;
    const orderLink = buildWhatsAppOrderLink(newOrderBase, linkSafePhoto);
    const newOrder = stripUndefined({
      ...newOrderBase,
      whatsappOrderLink: orderLink.slice(0, 500),
    });

    seenOrderIdsRef.current[orderId] = true;
    prevOrderStateRef.current[orderId] = { status: 'placed' };
    hydratedWaOrdersRef.current.set(orderId, newOrder);

    if (isVerifiedUser) {
      const { id: _omitId, ...firestoreDoc } = newOrder;
      try {
        await setDoc(doc(db, 'orders', orderId), stripUndefined(firestoreDoc));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }
    } else {
      setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== orderId)]);
    }

    pushNotification(
      `WhatsApp Order Link Ready · ${orderCode}`,
      `Location checked (${payload.distanceKm.toFixed(1)} km · Delivery ${formatPkr(payload.deliveryFeePkr)}). Send the link to Admin on WhatsApp for confirmation.`,
      'order',
      true,
      { systemTag: `hsp-wa-created-${orderId}` }
    );

    return { order: newOrder, orderLink };
  };

  // WhatsApp Custom Order Flow (Step 3 & 4): Admin confirms WhatsApp order → notifies ALL available riders
  const handleConfirmWhatsAppOrder = async (orderId: string, itemPricePkr = 0) => {
    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId) || hydratedWaOrdersRef.current.get(orderId);
    if (!target) return;

    const cleanItemPrice = Math.max(0, Math.round(itemPricePkr || 0));
    const nextItems =
      cleanItemPrice > 0 && target.items.length > 0
        ? target.items.map((item, idx) =>
            idx === 0 ? { ...item, pricePkr: cleanItemPrice } : item
          )
        : target.items;
    const nextSubtotal = cleanItemPrice > 0 ? cleanItemPrice : target.subtotalPkr;
    const nextTotal = Math.max(1, nextSubtotal + target.deliveryFeePkr + (target.tipPkr || 0));

    const updates: Partial<Order> = {
      status: 'confirmed',
      awaitingRiderDispatch: true,
      acceptedByBusinessAt: nowIso,
      items: nextItems,
      subtotalPkr: nextSubtotal,
      totalPkr: nextTotal,
      updatedAt: nowIso,
    };

    prevOrderStateRef.current[orderId] = {
      status: 'confirmed',
      riderId: target.riderId,
      rejectionReason: target.rejectionReason,
    };
    const mergedOrder: Order = { ...target, ...updates };
    if (hydratedWaOrdersRef.current.has(orderId)) {
      hydratedWaOrdersRef.current.set(orderId, mergedOrder);
    }
    setOrders((prev) =>
      prev.some((o) => o.id === orderId)
        ? prev.map((o) => (o.id === orderId ? mergedOrder : o))
        : [mergedOrder, ...prev]
    );

    if (isOwner && user?.uid) {
      try {
        const orderRef = doc(db, 'orders', orderId);
        const existingSnap = await getDoc(orderRef);
        if (existingSnap.exists()) {
          await updateDoc(orderRef, updates);
        } else {
          const { id: _omitId, ...fullDoc } = stripUndefined({
            ...mergedOrder,
            customerId: user.uid,
          });
          await setDoc(orderRef, fullDoc);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }

    const availableInCity = riders.filter(
      (r) => r.status === 'available' && r.city === target.city
    );
    const notifiedRiders =
      availableInCity.length > 0
        ? availableInCity
        : riders.filter((r) => r.status === 'available');

    if (notifiedRiders[0]) {
      setBroadcastRiderId(notifiedRiders[0].id);
    }
    setBroadcastOrderId(orderId);
    setHighlightedWaOrderId((curr) => (curr === orderId ? null : curr));

    pushNotification(
      `WhatsApp Order Confirmed · Alerting ${Math.max(1, notifiedRiders.length)} Available Riders`,
      `${target.orderCode} confirmed (${formatPkr(nextTotal)}). All available riders are being notified every 15s.`,
      'order',
      true,
      { systemTag: `hsp-wa-confirmed-${orderId}` }
    );
  };

  // Paste or open any WhatsApp order link, order ID (`ord-...`), or code (`HSP-WA-...`) directly inside Admin/Staff panel
  const handleImportWhatsAppOrderLink = useCallback(
    async (
      rawLinkOrId: string
    ): Promise<{ ok: boolean; message: string; orderId?: string }> => {
      const parsed = parseWhatsAppOrderInput(rawLinkOrId);
      if (!parsed.orderId && !parsed.orderCode && !parsed.hydratedOrder) {
        return {
          ok: false,
          message:
            'Could not find a valid WhatsApp order link, ord-... ID, or HSP-WA-... code. Paste the full link from WhatsApp.',
        };
      }

      const existing = orders.find(
        (o) =>
          (parsed.orderId && o.id === parsed.orderId) ||
          (parsed.orderCode && o.orderCode.toUpperCase() === parsed.orderCode.toUpperCase())
      );
      if (existing) {
        if (!existing.whatsappItemPhoto && parsed.hydratedOrder?.whatsappItemPhoto) {
          const mergedWithPhoto = {
            ...existing,
            whatsappItemPhoto: parsed.hydratedOrder.whatsappItemPhoto,
          };
          hydratedWaOrdersRef.current.set(existing.id, mergedWithPhoto);
          setOrders((prev) =>
            prev.map((o) => (o.id === existing.id ? mergedWithPhoto : o))
          );
        }
        setHighlightedWaOrderId(existing.id);
        setRequestedDashSection('whatsapp');
        return {
          ok: true,
          message: `Opened ${existing.orderCode} (${existing.customerName}).`,
          orderId: existing.id,
        };
      }

      if (parsed.orderId && user) {
        try {
          const snap = await getDoc(doc(db, 'orders', parsed.orderId));
          if (snap.exists()) {
            const loadedRaw = { ...(snap.data() as Omit<Order, 'id'>), id: snap.id } as Order;
            const loaded: Order =
              !loadedRaw.whatsappItemPhoto && parsed.hydratedOrder?.whatsappItemPhoto
                ? { ...loadedRaw, whatsappItemPhoto: parsed.hydratedOrder.whatsappItemPhoto }
                : loadedRaw;
            hydratedWaOrdersRef.current.set(loaded.id, loaded);
            setOrders((prev) => [loaded, ...prev.filter((o) => o.id !== loaded.id)]);
            setHighlightedWaOrderId(loaded.id);
            setRequestedDashSection('whatsapp');
            return {
              ok: true,
              message: `Loaded ${loaded.orderCode} from live cloud records.`,
              orderId: loaded.id,
            };
          }
        } catch {
          // Fall through to link-embedded snapshot if present
        }
      }

      if (parsed.hydratedOrder) {
        const hydrated = parsed.hydratedOrder;
        hydratedWaOrdersRef.current.set(hydrated.id, hydrated);
        setOrders((prev) => [hydrated, ...prev.filter((o) => o.id !== hydrated.id)]);
        setHighlightedWaOrderId(hydrated.id);
        setRequestedDashSection('whatsapp');
        return {
          ok: true,
          message: `Loaded ${hydrated.orderCode} (${hydrated.customerName}) directly from the WhatsApp link.`,
          orderId: hydrated.id,
        };
      }

      if (parsed.orderId) {
        setHighlightedWaOrderId(parsed.orderId);
      }
      return {
        ok: false,
        message: user
          ? `Order ${parsed.orderCode || parsed.orderId} was not found in cloud records. If the customer sent an older link without Google Sign-In, ask them to send a fresh WhatsApp order link.`
          : `Sign in with Google Admin account or paste a full WhatsApp order link to load ${parsed.orderCode || parsed.orderId}.`,
      };
    },
    [orders, user]
  );

  // Step 2A: Business Owner Accepts Order → Stops Business Bell & Dispatches to ALL Available Riders (Step 3)
  const handleBusinessAcceptOrder = async (orderId: string) => {
    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId);
    const updates: Partial<Order> = {
      status: 'confirmed',
      awaitingRiderDispatch: true,
      acceptedByBusinessAt: nowIso,
      updatedAt: nowIso,
    };

    prevOrderStateRef.current[orderId] = {
      status: 'confirmed',
      riderId: target?.riderId,
      rejectionReason: target?.rejectionReason,
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));

    if (user && user.emailVerified) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    } else {
      pushNotification(
        'Sign In Required to Confirm Live',
        'Please sign in with Google so accepted orders go live to all riders immediately.',
        'status'
      );
    }

    const availableInCity = riders.filter(
      (r) => r.status === 'available' && (!target || r.city === target.city)
    );
    const notifiedRiders =
      availableInCity.length > 0
        ? availableInCity
        : riders.filter((r) => r.status === 'available');

    if (notifiedRiders[0]) {
      setBroadcastRiderId(notifiedRiders[0].id);
    }
    setBroadcastOrderId(orderId);

    pushNotification(
      `Order Accepted · Alerting ${Math.max(1, notifiedRiders.length)} Available Riders`,
      `${target?.orderCode || 'Order'} accepted by ${target?.restaurantName || 'store'}. All available riders are ringing every 15s until accepted.`,
      'order',
      true,
      { systemTag: `hsp-biz-accepted-${orderId}` }
    );
  };

  // Step 2B: Business Owner Rejects Order with Mandatory Reason → Automatically Sent to Customer
  const handleBusinessRejectOrder = async (orderId: string, reason: string) => {
    const cleanReason = reason.trim().slice(0, 300);
    if (cleanReason.length < 3) return;
    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId);
    const updates: Partial<Order> = {
      status: 'cancelled',
      awaitingRiderDispatch: false,
      rejectedByBusinessAt: nowIso,
      rejectionReason: cleanReason,
      cancelledBy: 'business',
      cancelledAt: nowIso,
      cancellationReason: cleanReason,
      updatedAt: nowIso,
    };

    prevOrderStateRef.current[orderId] = {
      status: 'cancelled',
      riderId: target?.riderId,
      rejectionReason: cleanReason,
    };
    if (target && hydratedWaOrdersRef.current.has(orderId)) {
      hydratedWaOrdersRef.current.set(orderId, { ...target, ...updates });
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));

    if (user) {
      try {
        const orderRef = doc(db, 'orders', orderId);
        const existingSnap = await getDoc(orderRef);
        if (existingSnap.exists()) {
          await updateDoc(orderRef, updates);
        } else if (isOwner && target) {
          const { id: _omitId, ...fullDoc } = stripUndefined({
            ...target,
            ...updates,
            customerId: user.uid,
          });
          await setDoc(orderRef, fullDoc);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }

    setBroadcastOrderId((curr) => (curr === orderId ? null : curr));

    pushNotification(
      `Order Rejected · ${target?.orderCode || 'Order'}`,
      `Reason sent to ${target?.customerName || 'customer'}: "${cleanReason}"`,
      'status',
      true,
      { systemTag: `hsp-biz-rejected-${orderId}` }
    );
  };

  // Step 4: Rider Accepts Broadcast Order → Stops Rider Bell & Notifies BOTH Customer and Business Owner
  const handleAcceptOrderByRider = async (orderId: string, rider: Rider) => {
    if (isAccountSuspended(rider) || (!isOwner && effectiveRole === 'rider' && Boolean(activeRiderSuspension))) {
      pushNotification(
        'Rider ID Temporarily Suspended',
        'Delivery dispatches are paused while this Rider ID is suspended.',
        'status'
      );
      return;
    }
    const maxAllowedActive = Math.max(1, Number(appSettings.maxActiveOrdersPerRider ?? 3));
    const currentActiveForRider = orders.filter(
      (o) =>
        o.id !== orderId &&
        o.status !== 'delivered' &&
        o.status !== 'cancelled' &&
        ((o.riderId && (o.riderId === rider.id || (user?.uid && o.riderId === user.uid))) ||
          (o.riderEmail &&
            rider.email &&
            o.riderEmail.toLowerCase() === rider.email.toLowerCase()) ||
          (o.riderLoginId &&
            rider.loginId &&
            o.riderLoginId.toUpperCase() === rider.loginId.toUpperCase()))
    ).length;
    if (!isOwner && currentActiveForRider >= maxAllowedActive) {
      pushNotification(
        'Max Active Orders Reached',
        `You already have ${currentActiveForRider} active orders (limit: ${maxAllowedActive}). Complete a delivery before accepting another order.`,
        'status'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId);
    const formattedName = `${rider.name} (${rider.vehiclePlate})`;
    const nextStatus: OrderStatus =
      target && target.status === 'placed' ? 'confirmed' : target?.status || 'confirmed';
    const updates = stripUndefined<Partial<Order>>({
      riderId: isOwner ? rider.id : user?.uid || rider.id,
      riderName: formattedName.slice(0, 100),
      riderPhone: rider.phone.slice(0, 30),
      riderEmail: (rider.email || user?.email)?.trim().toLowerCase().slice(0, 160),
      riderPhoto:
        rider.selfiePhoto && rider.selfiePhoto.length <= 118000
          ? rider.selfiePhoto
          : undefined,
      riderLoginId: rider.loginId?.trim().toUpperCase().slice(0, 32),
      riderCnic: rider.cnic?.trim().slice(0, 25),
      riderAcceptedAt: nowIso,
      awaitingRiderDispatch: false,
      status: nextStatus,
      updatedAt: nowIso,
    });

    prevOrderStateRef.current[orderId] = {
      status: nextStatus,
      riderId: updates.riderId,
      rejectionReason: target?.rejectionReason,
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));
    setRiders((prev) =>
      prev.map((r) => (r.id === rider.id ? { ...r, status: 'on_delivery' } : r))
    );

    if (isVerifiedUser) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }

    setBroadcastOrderId((curr) => (curr === orderId ? null : curr));
    setSelectedOrderId(orderId);
    setActiveTab('rider');

    // Step 4: Notify BOTH Customer and Business Owner
    pushNotification(
      `Business Notified · Rider Assigned (${target?.orderCode || 'Order'})`,
      `${rider.name} (${rider.phone}) accepted ${target?.orderCode || 'order'} and is arriving at ${target?.restaurantName || 'store'} for pickup.`,
      'status'
    );
    pushNotification(
      `Customer Notified · Rider Accepted (${target?.orderCode || 'Order'})`,
      `${rider.name} (${rider.vehiclePlate}) accepted your order and is heading to ${target?.restaurantName || 'the store'}.`,
      'order',
      true,
      { systemTag: `hsp-rider-accepted-${orderId}` }
    );
  };

  // Store Owner / Store Staff verifies Rider's HSP ID Card before handover
  const handleVerifyRiderCardForOrder = async (orderId: string, verifierName?: string) => {
    const nowIso = new Date().toISOString();
    const cleanVerifier = (verifierName || user?.displayName || 'Store Owner').trim().slice(0, 100);
    const updates: Partial<Order> = {
      riderCardVerifiedByBusiness: true,
      riderCardVerifiedAt: nowIso,
      riderCardVerifiedByName: cleanVerifier,
      updatedAt: nowIso,
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));
    if (isVerifiedUser) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    const target = orders.find((o) => o.id === orderId);
    pushNotification(
      'Rider HSP Card Verified',
      `Verified Rider ID card for ${target?.orderCode || 'order'} by ${cleanVerifier}. You can now hand over the order.`,
      'status'
    );
  };

  // Step 5 & Step 6: Update Order Status (Pickup triggers Customer notification & unlocks Live Rider GPS)
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId);
    const isPickupStep = status === 'picked_up' || (status === 'on_the_way' && !target?.pickedUpAt);
    const creditedDeliveryPay =
      status === 'delivered' && target
        ? resolveGuaranteedRiderDeliveryPayPkr(target, appSettings)
        : 0;
    const creditedTip = status === 'delivered' && target ? target.tipPkr || 0 : 0;

    const updates = stripUndefined<Partial<Order>>({
      status,
      updatedAt: nowIso,
      ...((status === 'confirmed' || status === 'preparing') && !target?.riderId
        ? { awaitingRiderDispatch: true, acceptedByBusinessAt: target?.acceptedByBusinessAt || nowIso }
        : {}),
      ...(isPickupStep
        ? {
            pickedUpAt: nowIso,
            awaitingRiderDispatch: false,
            etaMinutes: Math.max(5, Math.round(((target?.distanceKm ?? 3) / 26) * 60)),
          }
        : {}),
      ...(status === 'delivered'
        ? {
            paymentStatus: 'paid',
            etaMinutes: 0,
            awaitingRiderDispatch: false,
            ...(isOwner && target && (!target.riderEarningPkr || target.riderEarningPkr <= 0)
              ? { riderEarningPkr: creditedDeliveryPay }
              : {}),
          }
        : {}),
      ...(status === 'on_the_way' && target
        ? {
            riderLat: (target.restaurantLat + target.deliveryLat) / 2,
            riderLng: (target.restaurantLng + target.deliveryLng) / 2,
            etaMinutes: 9,
          }
        : {}),
      ...(status === 'delivered' && target
        ? { riderLat: target.deliveryLat, riderLng: target.deliveryLng }
        : {}),
    });

    prevOrderStateRef.current[orderId] = {
      status,
      riderId: target?.riderId,
      rejectionReason: target?.rejectionReason,
    };
    if (target && hydratedWaOrdersRef.current.has(orderId)) {
      hydratedWaOrdersRef.current.set(orderId, {
        ...target,
        ...updates,
        ...(status === 'delivered' && (!target.riderEarningPkr || target.riderEarningPkr <= 0)
          ? { riderEarningPkr: creditedDeliveryPay }
          : {}),
      });
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              ...updates,
              ...(status === 'delivered' && (!o.riderEarningPkr || o.riderEarningPkr <= 0)
                ? { riderEarningPkr: creditedDeliveryPay }
                : {}),
            }
          : o
      )
    );

    if (user) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }

    if (status === 'picked_up') {
      pushNotification(
        `Order Picked Up! · ${target?.orderCode || 'Order'}`,
        `${target?.riderName || 'HSP Rider'} picked up order from ${target?.restaurantName || 'store'}. Customer notified — live rider GPS location is now unlocked!`,
        'order',
        true,
        {
          systemTag: `hsp-pickedup-${orderId}`,
          actionLabel: 'View Rider Live Location',
          onAction: () => {
            setSelectedOrderId(orderId);
            setActiveTab('track');
          },
        }
      );
    } else if (status === 'delivered' && target) {
      const tipText = creditedTip > 0 ? ` + ${formatPkr(creditedTip)} tip` : '';
      pushNotification(
        `${target.orderCode} · DELIVERED`,
        isFreeDeliveryOrder(target)
          ? `Admin Free Delivery order completed! Full delivery amount (${formatPkr(creditedDeliveryPay)}${tipText}) credited to Rider Wallet (paid by HSP).`
          : `Order delivered! ${formatPkr(creditedDeliveryPay)}${tipText} credited to Rider Wallet.`,
        'payment',
        false
      );
    } else {
      pushNotification(
        `${target?.orderCode || 'Order'} · ${status.replace(/_/g, ' ').toUpperCase()}`,
        STATUS_MESSAGES[status],
        'status',
        status === 'placed'
      );
    }
  };

  // Step 7: Rider marks order delivered with optional/mandatory photo proof (stored in Admin-only Firestore subcollection)
  const handleCompleteDeliveryWithProof = async (
    orderId: string,
    proof?: { photoDataUrl: string; capturedAt: string }
  ) => {
    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId);

    if (proof) {
      const proofRecord: DeliveryProofRecord = {
        orderId,
        orderCode: target?.orderCode || orderId,
        riderId: target?.riderId || user?.uid || 'rider',
        riderName: target?.riderName || 'HSP Rider',
        photoDataUrl: proof.photoDataUrl,
        capturedAt: proof.capturedAt,
      };

      if (user) {
        try {
          await setDoc(doc(db, 'orders', orderId, 'deliveryProof', 'proof'), proofRecord);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}/deliveryProof/proof`);
          throw new Error('Could not save delivery proof photo. Please check your connection and try again.');
        }
      }

      setDeliveryProofs((prev) => ({ ...prev, [orderId]: proofRecord }));
    }

    const creditedDeliveryPay = target
      ? resolveGuaranteedRiderDeliveryPayPkr(target, appSettings)
      : calculateRiderDeliveryEarningPkr(3, appSettings);
    const creditedTip = target?.tipPkr || 0;

    const updates = stripUndefined<Partial<Order>>({
      status: 'delivered',
      paymentStatus: 'paid',
      etaMinutes: 0,
      awaitingRiderDispatch: false,
      updatedAt: nowIso,
      ...(isOwner && target && (!target.riderEarningPkr || target.riderEarningPkr <= 0)
        ? { riderEarningPkr: creditedDeliveryPay }
        : {}),
      ...(target ? { riderLat: target.deliveryLat, riderLng: target.deliveryLng } : {}),
      ...(proof
        ? {
            hasDeliveryProof: true,
            deliveryProofCapturedAt: proof.capturedAt,
          }
        : {}),
    });

    prevOrderStateRef.current[orderId] = {
      status: 'delivered',
      riderId: target?.riderId,
      rejectionReason: target?.rejectionReason,
    };
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              ...updates,
              ...(!o.riderEarningPkr || o.riderEarningPkr <= 0
                ? { riderEarningPkr: creditedDeliveryPay }
                : {}),
            }
          : o
      )
    );

    if (user) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }

    const tipText = creditedTip > 0 ? ` + ${formatPkr(creditedTip)} tip` : '';
    const walletMsg =
      target && isFreeDeliveryOrder(target)
        ? `Free Delivery offer completed — full delivery pay (${formatPkr(creditedDeliveryPay)}${tipText}) credited to your Rider Wallet by HSP.`
        : `${formatPkr(creditedDeliveryPay)}${tipText} credited to your Rider Wallet.`;

    pushNotification(
      `${target?.orderCode || 'Order'} · DELIVERED`,
      proof ? `Photo proof saved. ${walletMsg}` : walletMsg,
      'payment',
      false
    );
  };

  // Admin-only lazy loader for delivery photo proof from /orders/{orderId}/deliveryProof/proof
  const handleLoadDeliveryProof = useCallback(
    async (orderId: string): Promise<DeliveryProofRecord | null> => {
      if (!isOwner) return null;
      if (deliveryProofs[orderId]) {
        return deliveryProofs[orderId];
      }
      try {
        const snap = await getDoc(doc(db, 'orders', orderId, 'deliveryProof', 'proof'));
        if (!snap.exists()) return null;
        const data = snap.data() as DeliveryProofRecord;
        setDeliveryProofs((prev) => ({ ...prev, [orderId]: data }));
        return data;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `orders/${orderId}/deliveryProof/proof`);
        throw new Error('Could not load delivery proof photo from database.');
      }
    },
    [deliveryProofs, isOwner]
  );

  const handleAdvanceOrderStatus = async (order: Order) => {
    const idx = STATUS_SEQUENCE.indexOf(order.status);
    if (idx < 0 || idx >= STATUS_SEQUENCE.length - 1) return;
    const nextStatus = STATUS_SEQUENCE[idx + 1];
    if (order.status === 'placed' && nextStatus === 'confirmed') {
      await handleBusinessAcceptOrder(order.id);
      return;
    }
    await handleUpdateOrderStatus(order.id, nextStatus);
  };

  // Customer self-cancellation strictly while order is still in 'placed' state (before store accepts)
  const handleCustomerCancelOrder = async (orderId: string, reason?: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.status !== 'placed') return;
    const nowIso = new Date().toISOString();
    const cleanReason = (reason || 'Cancelled by customer before store accepted')
      .trim()
      .slice(0, 300);
    const updates: Partial<Order> = {
      status: 'cancelled',
      cancelledBy: 'customer',
      cancelledAt: nowIso,
      cancellationReason: cleanReason.length >= 2 ? cleanReason : 'Cancelled by customer',
      updatedAt: nowIso,
    };
    prevOrderStateRef.current[orderId] = {
      status: 'cancelled',
      riderId: target.riderId,
      rejectionReason: target.rejectionReason,
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));
    if (user) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    pushNotification(
      `Order Cancelled · ${target.orderCode}`,
      `You cancelled order ${target.orderCode} before ${target.restaurantName} accepted it (Rs. 0 fee).`,
      'status'
    );
  };

  // Rider "Paid to Office" Cash/Online Settlement Button
  const handleMarkPaidToOffice = async (orderId: string) => {
    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId);
    const updates: Partial<Order> = {
      officeSettled: true,
      officeSettledAt: nowIso,
      updatedAt: nowIso,
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));
    if (user) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    pushNotification(
      'Paid to Office Recorded',
      `${target?.orderCode || 'Order'} marked as paid & settled with HSP delivery office.`,
      'payment'
    );
  };

  // WhatsApp Custom Order Flow (Step 5 & 6): Strictly for WhatsApp orders — Rider marks "Amount Already Paid"
  // while keeping normal delivery fee credited to rider's wallet
  const handleMarkWhatsAppAmountAlreadyPaid = async (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.orderSource !== 'whatsapp') return;

    const nowIso = new Date().toISOString();
    const updates: Partial<Order> = {
      whatsappAmountAlreadyPaid: true,
      whatsappAmountAlreadyPaidAt: nowIso,
      paymentStatus: 'paid',
      officeSettled: true,
      officeSettledAt: nowIso,
      updatedAt: nowIso,
    };

    if (hydratedWaOrdersRef.current.has(orderId)) {
      hydratedWaOrdersRef.current.set(orderId, { ...target, ...updates });
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));

    if (user) {
      try {
        const orderRef = doc(db, 'orders', orderId);
        const existingSnap = await getDoc(orderRef);
        if (existingSnap.exists()) {
          await updateDoc(orderRef, updates);
        } else if (isOwner) {
          const { id: _omitId, ...fullDoc } = stripUndefined({
            ...target,
            ...updates,
            customerId: user.uid,
          });
          await setDoc(orderRef, fullDoc);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }

    pushNotification(
      'Amount Already Paid Recorded (WhatsApp Order)',
      `${target.orderCode} marked as already paid. Your full delivery earning (${formatPkr(resolveGuaranteedRiderDeliveryPayPkr(target, appSettings))}) remains credited to your rider wallet.`,
      'payment'
    );
  };

  // Sync exact pickup-to-drop-off route distance (km) computed by Google Maps Routes API
  const handleUpdateOrderDistance = useCallback(
    async (orderId: string, distanceKm: number) => {
      const rounded = Number(distanceKm.toFixed(1));
      if (!Number.isFinite(rounded) || rounded <= 0) return;
      const nowIso = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, distanceKm: rounded, updatedAt: nowIso } : o))
      );
      if (user) {
        try {
          await updateDoc(doc(db, 'orders', orderId), {
            distanceKm: rounded,
            updatedAt: nowIso,
          });
        } catch {
          // Non-critical distance refinement write
        }
      }
    },
    [user]
  );

  // Admin: Update Order Payment Method / Reference / Status / Office Settlement
  const handleUpdateOrderPayment = async (
    orderId: string,
    updates: {
      paymentMethod?: PaymentMethod;
      paymentStatus?: PaymentStatus;
      paymentRef?: string;
      officeSettled?: boolean;
    }
  ) => {
    const nowIso = new Date().toISOString();
    const patch: Partial<Order> = stripUndefined({
      ...updates,
      ...(updates.officeSettled !== undefined
        ? { officeSettledAt: updates.officeSettled ? nowIso : undefined }
        : {}),
      updatedAt: nowIso,
    });
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const next = { ...o, ...patch };
        if (updates.officeSettled === false) {
          delete next.officeSettledAt;
        }
        return next;
      })
    );
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'orders', orderId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    pushNotification(
      'Order Payment Updated',
      'Payment method, transaction reference, or settlement status saved.',
      'payment'
    );
  };

  // Update Rider GPS Location
  const handleUpdateRiderLocation = useCallback(
    async (orderId: string, lat: number, lng: number, etaMin: number) => {
      const nowIso = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, riderLat: lat, riderLng: lng, etaMinutes: etaMin, updatedAt: nowIso }
            : o
        )
      );

      if (user) {
        try {
          await updateDoc(doc(db, 'orders', orderId), {
            riderLat: lat,
            riderLng: lng,
            etaMinutes: etaMin,
            updatedAt: nowIso,
          });
        } catch (err) {
          console.warn('GPS sync warning:', err);
        }
      }
    },
    [user]
  );

  // Rate Driver
  const handleRateDriver = async (
    orderId: string,
    rating: number,
    review: string,
    tags: string[]
  ) => {
    const nowIso = new Date().toISOString();
    const updates = {
      driverRating: rating,
      driverReview: review || 'Great delivery experience!',
      driverTags: tags,
      updatedAt: nowIso,
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));

    if (user) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    pushNotification('Driver Rating Saved', `Thank you for rating your rider ${rating}.0 stars!`, 'status');
  };

  // Submit Restaurant Review
  const handleSubmitReview = async (restaurantId: string, rating: number, comment: string) => {
    const revId = `rev-${Date.now()}`;
    const cleanComment = comment.trim().slice(0, 600);
    if (cleanComment.length < 2) return;
    const newRev: RestaurantReview = {
      id: revId,
      restaurantId,
      authorId: user?.uid || 'guest-reviewer',
      customerName: (
        user?.displayName ||
        sessionGrant.customerEmail?.split('@')[0] ||
        'HSP Customer'
      ).slice(0, 100),
      rating: Math.max(1, Math.min(5, Math.round(rating))),
      comment: cleanComment,
      createdAt: new Date().toISOString(),
    };
    setReviews((prev) => [newRev, ...prev]);

    if (isVerifiedUser) {
      const { id: _id, ...payload } = newRev;
      try {
        await setDoc(doc(db, 'restaurants', restaurantId, 'reviews', revId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `restaurants/${restaurantId}/reviews/${revId}`);
      }
    }
    pushNotification('Review Published', 'Your store review is now live.', 'status');
  };

  // Merchant / HSP Admin Office: Add Business / Store (Auto-Published Live Immediately)
  const handleAddRestaurant = async (
    rest: Omit<Restaurant, 'id' | 'ownerId' | 'rating' | 'reviewCount' | 'isOpen'>
  ) => {
    const id = `rest-${Date.now()}`;
    const approvalStatus: BusinessApprovalStatus = 'approved';
    const autoLoginId = `BIZ-${101 + restaurants.length}`;
    const cleanBusinessType = (rest.businessType || 'Restaurant').trim().slice(0, 60) || 'Restaurant';
    const created = stripUndefined<Restaurant>({
      ...rest,
      businessType: cleanBusinessType,
      name: (rest.name || 'New Store').trim().slice(0, 120),
      cuisine: (rest.cuisine || cleanBusinessType || 'General').trim().slice(0, 80),
      city: (rest.city || 'Hasilpur').trim().slice(0, 60),
      address: (rest.address || 'Hasilpur').trim().slice(0, 240),
      ownerEmail: rest.ownerEmail?.trim().toLowerCase().slice(0, 160),
      ownerPhone: rest.ownerPhone?.trim().slice(0, 30),
      ownerCnic: rest.ownerCnic?.trim().slice(0, 25),
      ownerIdFrontPhoto:
        rest.ownerIdFrontPhoto && rest.ownerIdFrontPhoto.length <= 115000
          ? rest.ownerIdFrontPhoto
          : undefined,
      ownerIdBackPhoto:
        rest.ownerIdBackPhoto && rest.ownerIdBackPhoto.length <= 115000
          ? rest.ownerIdBackPhoto
          : undefined,
      payoutBankName: rest.payoutBankName?.trim().slice(0, 100),
      payoutAccountTitle: rest.payoutAccountTitle?.trim().slice(0, 120),
      payoutAccountNumber: rest.payoutAccountNumber?.trim().slice(0, 80),
      id,
      ownerId: user?.uid || 'merchant-local',
      rating: 4.9,
      reviewCount: 1,
      isOpen: true,
      approvalStatus,
      businessLoginId: autoLoginId,
    });

    const nextRestaurants = [created, ...restaurants];
    setRestaurants(nextRestaurants);
    writeRestaurantsCache(nextRestaurants, menuItems);

    if (isVerifiedUser) {
      const { id: _id, ...payload } = created;
      if (payload.coverImage && payload.coverImage.length > 115000) {
        delete (payload as Partial<Restaurant>).coverImage;
      }
      if (payload.ownerIdFrontPhoto && payload.ownerIdFrontPhoto.length > 115000) {
        delete (payload as Partial<Restaurant>).ownerIdFrontPhoto;
      }
      if (payload.ownerIdBackPhoto && payload.ownerIdBackPhoto.length > 115000) {
        delete (payload as Partial<Restaurant>).ownerIdBackPhoto;
      }
      try {
        await setDoc(doc(db, 'restaurants', id), stripUndefined({ ...payload, menuItems: [] }));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `restaurants/${id}`);
      }
    }

    // Auto-add custom store category to live categories directory if HSP Admin Office added a new one
    if (
      isOwner &&
      cleanBusinessType.length >= 2 &&
      !businessCategories.some((c) => c.toLowerCase() === cleanBusinessType.toLowerCase()) &&
      businessCategories.length < 40
    ) {
      void handleUpdateAppSettings({
        businessCategories: [...businessCategories, cleanBusinessType],
      });
    }

    if (isOwner) {
      await syncAccessPass(
        {
          passId: autoLoginId,
          roleType: 'business',
          targetId: id,
          label: created.name,
          active: true,
        },
        created.ownerEmail
      );
    }

    pushNotification(
      'Business Published & Live',
      `${created.name} is now live in ${created.city} · Business Login ID: ${autoLoginId}`,
      'status'
    );
  };

  // HSP Admin Office / Permitted Staff: Approve or Reject Business Registration
  const handleUpdateBusinessApproval = async (
    restaurantId: string,
    status: 'approved' | 'rejected',
    businessLoginId?: string,
    rawPassword?: string
  ) => {
    const canApprove =
      isOwner || Boolean(sessionGrant.staffMember?.permissions.canApproveBusinesses);
    if (!canApprove) {
      pushNotification(
        'HSP Admin Office Permission Required',
        'Please sign in via HSP Admin Office Login or as a permitted Manager to approve businesses.',
        'status'
      );
      return;
    }

    const updatedAt = new Date().toISOString();
    const target = restaurants.find((r) => r.id === restaurantId);
    const assignedCode =
      businessLoginId?.trim().toUpperCase() ||
      target?.businessLoginId ||
      `BIZ-${107 + restaurants.length}`;
    const hasNewPassword = Boolean(rawPassword && rawPassword.trim().length >= 6);
    const passwordMeta =
      status === 'approved' && hasNewPassword
        ? { hasPassword: true, passwordUpdatedAt: updatedAt }
        : {};

    const nextRestaurants = restaurants.map((r) =>
      r.id === restaurantId
        ? {
            ...r,
            approvalStatus: status,
            ...(status === 'approved' ? { businessLoginId: assignedCode, ...passwordMeta } : {}),
          }
        : r
    );
    setRestaurants(nextRestaurants);
    writeRestaurantsCache(nextRestaurants, menuItems);

    if (isOwner) {
      try {
        await updateDoc(
          doc(db, 'restaurants', restaurantId),
          stripUndefined({
            approvalStatus: status,
            businessLoginId: status === 'approved' ? assignedCode : undefined,
            ...passwordMeta,
            updatedAt,
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `restaurants/${restaurantId}`);
      }
    }

    if (status === 'approved') {
      await syncAccessPass(
        {
          passId: assignedCode,
          roleType: 'business',
          targetId: restaurantId,
          label: target?.name || 'Business Store',
          active: true,
        },
        target?.ownerEmail,
        rawPassword
      );
    }

    pushNotification(
      status === 'approved'
        ? `Business Approved · ID ${assignedCode}`
        : 'Business Registration Rejected',
      status === 'approved'
        ? `${target?.name || 'Business'} is live. Share Login ID ${assignedCode}${hasNewPassword ? ' and issued password' : ''} with the owner.`
        : `${target?.name || 'Business'} was marked as rejected.`,
      'status'
    );
  };

  // HSP Admin Office: Publish all real Firebase stores live (and ensure every store has a Business Login ID + Access Pass)
  const handlePublishAllStores = useCallback(
    async (silent = false) => {
      if (!isOwner) return;
      const toPublish = restaurants.filter(
        (r) => r.approvalStatus !== 'approved' || !r.businessLoginId || r.isOpen === false
      );
      if (toPublish.length === 0) {
        if (!silent) {
          pushNotification(
            'All Stores Already Published',
            `All ${restaurants.length} live store(s) are published and visible to customers.`,
            'status'
          );
        }
        return;
      }

      const nowIso = new Date().toISOString();
      const usedCodes = new Set(
        restaurants
          .map((r) => r.businessLoginId?.trim().toUpperCase())
          .filter((c): c is string => Boolean(c))
      );
      let nextSeq = 101 + restaurants.length;
      const allocateCode = () => {
        while (usedCodes.has(`BIZ-${nextSeq}`)) {
          nextSeq += 1;
        }
        const code = `BIZ-${nextSeq}`;
        usedCodes.add(code);
        nextSeq += 1;
        return code;
      };

      const updatesMap = new Map<string, { approvalStatus: 'approved'; isOpen: boolean; businessLoginId: string }>();
      toPublish.forEach((store) => {
        const code = store.businessLoginId?.trim().toUpperCase() || allocateCode();
        updatesMap.set(store.id, {
          approvalStatus: 'approved',
          isOpen: true,
          businessLoginId: code,
        });
      });

      const nextRestaurants = restaurants.map((r) => {
        const patch = updatesMap.get(r.id);
        return patch ? { ...r, ...patch } : r;
      });
      setRestaurants(nextRestaurants);
      writeRestaurantsCache(nextRestaurants, menuItems);

      await Promise.all(
        toPublish.map(async (store) => {
          const patch = updatesMap.get(store.id);
          if (!patch) return;
          try {
            await updateDoc(doc(db, 'restaurants', store.id), {
              approvalStatus: 'approved',
              isOpen: true,
              businessLoginId: patch.businessLoginId,
              updatedAt: nowIso,
            });
            await syncAccessPass(
              {
                passId: patch.businessLoginId,
                roleType: 'business',
                targetId: store.id,
                label: store.name,
                active: true,
              },
              store.ownerEmail
            );
          } catch (err) {
            console.warn(`Publish store sync warning (${store.id}):`, err);
          }
        })
      );

      pushNotification(
        'All Stores Published Live',
        `${toPublish.length} store(s) published live to customers and synced across all devices.`,
        'status'
      );
    },
    [isOwner, restaurants, menuItems, pushNotification]
  );

  // Auto-publish any existing non-approved Firebase restaurants once when an authorized HSP Admin signs in
  useEffect(() => {
    if (!authReady || !isOwner || !user || restaurants.length === 0) return;
    if (autoPublishedAdminRunRef.current === user.uid) return;
    const hasUnpublished = restaurants.some(
      (r) => r.approvalStatus !== 'approved' || !r.businessLoginId
    );
    autoPublishedAdminRunRef.current = user.uid;
    if (hasUnpublished) {
      void handlePublishAllStores(true);
    }
  }, [authReady, isOwner, user, restaurants, handlePublishAllStores]);

  const handleAssignBusinessLoginId = async (
    restaurantId: string,
    businessLoginId: string,
    rawPassword?: string
  ) => {
    const cleanCode = businessLoginId.trim().toUpperCase().slice(0, 32);
    if (!cleanCode) return;
    const target = restaurants.find((r) => r.id === restaurantId);
    const nowIso = new Date().toISOString();
    const hasNewPassword = Boolean(rawPassword && rawPassword.trim().length >= 6);
    const passwordMeta = hasNewPassword
      ? { hasPassword: true, passwordUpdatedAt: nowIso }
      : {};
    setRestaurants((prev) =>
      prev.map((r) =>
        r.id === restaurantId ? { ...r, businessLoginId: cleanCode, ...passwordMeta } : r
      )
    );
    if (isOwner) {
      try {
        await updateDoc(
          doc(db, 'restaurants', restaurantId),
          stripUndefined({
            businessLoginId: cleanCode,
            ...passwordMeta,
            updatedAt: nowIso,
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `restaurants/${restaurantId}`);
      }
    }
    const keepSuspended = target && isAccountSuspended(target);
    await syncAccessPass(
      {
        passId: cleanCode,
        roleType: 'business',
        targetId: restaurantId,
        label: target?.name || 'Business Store',
        active: true,
        ...(keepSuspended
          ? {
              suspendedUntil: target.suspendedUntil,
              suspensionReason: target.suspensionReason,
            }
          : {}),
      },
      target?.ownerEmail,
      rawPassword
    );
    pushNotification(
      hasNewPassword ? 'Store ID & Password Saved' : 'Business Login ID Saved',
      hasNewPassword
        ? `${target?.name || 'Store'} Login ID (${cleanCode}) and password are ready to share.`
        : `${target?.name || 'Store'} Login ID updated to ${cleanCode}.`,
      'status'
    );
  };

  const handleSaveStoreStaffByAdmin = async (
    restaurantId: string,
    staffPayload: Omit<StoreStaffAccount, 'hasPassword' | 'passwordUpdatedAt' | 'createdAt' | 'updatedAt'>,
    rawPassword?: string
  ) => {
    if (!isOwner) return;
    const target = restaurants.find((r) => r.id === restaurantId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const cleanCode = staffPayload.loginId.trim().toUpperCase().slice(0, 32);
    const cleanEmail = staffPayload.email.trim().toLowerCase().slice(0, 160);
    const prevCode = target.storeStaff?.loginId?.trim().toUpperCase();
    const hasNewPassword = Boolean(rawPassword && rawPassword.trim().length >= 6);
    const nextHasPassword = hasNewPassword || Boolean(target.storeStaff?.hasPassword);
    const nextPasswordUpdatedAt = hasNewPassword
      ? nowIso
      : target.storeStaff?.passwordUpdatedAt;

    const nextStaff: StoreStaffAccount = {
      name: staffPayload.name.trim().slice(0, 100),
      email: cleanEmail,
      phone: staffPayload.phone.trim().slice(0, 30),
      loginId: cleanCode,
      active: Boolean(staffPayload.active),
      hasPassword: nextHasPassword,
      ...(nextPasswordUpdatedAt ? { passwordUpdatedAt: nextPasswordUpdatedAt } : {}),
      permissions: staffPayload.permissions,
      createdAt: target.storeStaff?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const nextRestaurants = restaurants.map((r) =>
      r.id === restaurantId ? { ...r, storeStaff: nextStaff } : r
    );
    setRestaurants(nextRestaurants);
    writeRestaurantsCache(nextRestaurants, menuItems);

    try {
      await updateDoc(doc(db, 'restaurants', restaurantId), {
        storeStaff: stripUndefined(nextStaff),
        updatedAt: nowIso,
      });
      if (prevCode && prevCode !== cleanCode) {
        await deleteDoc(doc(db, 'accessPasses', prevCode)).catch(() => undefined);
      }
      await syncAccessPass(
        {
          passId: cleanCode,
          roleType: 'store_staff',
          targetId: restaurantId,
          businessId: restaurantId,
          label: nextStaff.name,
          active: nextStaff.active,
          storeStaffPermissions: nextStaff.permissions,
        },
        cleanEmail,
        rawPassword
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `restaurants/${restaurantId}`);
    }

    pushNotification(
      hasNewPassword ? 'Store Staff ID & Password Issued' : 'Store Staff Account Updated',
      `${nextStaff.name} (${cleanCode}) saved for ${target.name}.`,
      'status'
    );
  };

  const handleRemoveStoreStaffByAdmin = async (restaurantId: string) => {
    if (!isOwner) return;
    const target = restaurants.find((r) => r.id === restaurantId);
    const oldCode = target?.storeStaff?.loginId?.trim().toUpperCase();
    const nowIso = new Date().toISOString();
    const nextRestaurants = restaurants.map((r) =>
      r.id === restaurantId ? { ...r, storeStaff: null } : r
    );
    setRestaurants(nextRestaurants);
    writeRestaurantsCache(nextRestaurants, menuItems);
    try {
      await updateDoc(doc(db, 'restaurants', restaurantId), {
        storeStaff: null,
        updatedAt: nowIso,
      });
      if (oldCode) {
        await deleteDoc(doc(db, 'accessPasses', oldCode)).catch(() => undefined);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `restaurants/${restaurantId}`);
    }
    pushNotification(
      'Store Staff Removed',
      `Removed store staff access from ${target?.name || 'store'}.`,
      'status'
    );
  };

  const handleSuspendBusiness = async (
    restaurantId: string,
    suspendedUntilIso: string,
    reason: string
  ) => {
    const target = restaurants.find((r) => r.id === restaurantId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const cleanReason = reason.trim().slice(0, 240);
    const adminEmail = user?.email?.trim().toLowerCase().slice(0, 160);
    const patch: Partial<Restaurant> = stripUndefined({
      suspendedUntil: suspendedUntilIso.slice(0, 40),
      suspendedAt: nowIso,
      suspensionReason: cleanReason,
      suspendedByEmail: adminEmail,
      updatedAt: nowIso,
    });
    const nextList = restaurants.map((r) => (r.id === restaurantId ? { ...r, ...patch } : r));
    setRestaurants(nextList);
    writeRestaurantsCache(nextList, menuItems);

    if (isOwner) {
      try {
        await updateDoc(doc(db, 'restaurants', restaurantId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `restaurants/${restaurantId}`);
      }
      if (target.businessLoginId) {
        await syncAccessPass(
          {
            passId: target.businessLoginId,
            roleType: 'business',
            targetId: restaurantId,
            label: target.name,
            active: (target.approvalStatus || 'approved') === 'approved',
            suspendedUntil: suspendedUntilIso.slice(0, 40),
            suspensionReason: cleanReason,
          },
          target.ownerEmail
        );
      }
    }
    pushNotification(
      'Business ID Suspended',
      `${target.name} is hidden from customers & portal login blocked until ${formatSuspensionUntilDate(suspendedUntilIso)}.`,
      'status'
    );
  };

  const handleLiftBusinessSuspension = async (restaurantId: string) => {
    const target = restaurants.find((r) => r.id === restaurantId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const nextList = restaurants.map((r) =>
      r.id === restaurantId
        ? {
            ...r,
            suspendedUntil: undefined,
            suspendedAt: undefined,
            suspensionReason: undefined,
            suspendedByEmail: undefined,
          }
        : r
    );
    setRestaurants(nextList);
    writeRestaurantsCache(nextList, menuItems);

    if (isOwner) {
      try {
        await updateDoc(doc(db, 'restaurants', restaurantId), {
          suspendedUntil: deleteField(),
          suspendedAt: deleteField(),
          suspensionReason: deleteField(),
          suspendedByEmail: deleteField(),
          updatedAt: nowIso,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `restaurants/${restaurantId}`);
      }
      if (target.businessLoginId) {
        await syncAccessPass(
          {
            passId: target.businessLoginId,
            roleType: 'business',
            targetId: restaurantId,
            label: target.name,
            active: (target.approvalStatus || 'approved') === 'approved',
          },
          target.ownerEmail
        );
      }
    }
    pushNotification(
      'Business Suspension Lifted',
      `${target.name} is live again for customers and portal access is restored.`,
      'status'
    );
  };

  // HSP Admin Office or Business Owner: Update Business Details, Category, Cover Photo & Timings
  const handleUpdateBusinessDetails = async (
    restaurantId: string,
    updates: Partial<Restaurant>
  ) => {
    const target = restaurants.find((r) => r.id === restaurantId);
    const nextBusinessType =
      updates.businessType !== undefined
        ? updates.businessType.trim().slice(0, 60) || target?.businessType || 'Restaurant'
        : undefined;
    const clampOptionalNum = (val: unknown, min: number, max: number): number | undefined => {
      if (val === undefined) return undefined;
      const n = Number(val);
      if (!Number.isFinite(n)) return undefined;
      return Math.max(min, Math.min(max, n));
    };
    const cleaned = stripUndefined({
      ...updates,
      ...(updates.name !== undefined ? { name: updates.name.trim().slice(0, 120) } : {}),
      ...(nextBusinessType !== undefined ? { businessType: nextBusinessType } : {}),
      ...(updates.cuisine !== undefined ? { cuisine: updates.cuisine.trim().slice(0, 80) } : {}),
      ...(updates.address !== undefined ? { address: updates.address.trim().slice(0, 240) } : {}),
      ...(updates.coverImage !== undefined
        ? { coverImage: updates.coverImage.slice(0, 120000) }
        : {}),
      ...(updates.businessLoginId
        ? { businessLoginId: updates.businessLoginId.trim().toUpperCase().slice(0, 32) }
        : {}),
      ...(updates.freeDelivery !== undefined ? { freeDelivery: Boolean(updates.freeDelivery) } : {}),
      ...(updates.freeDeliveryMinOrderPkr !== undefined
        ? { freeDeliveryMinOrderPkr: Math.round(clampOptionalNum(updates.freeDeliveryMinOrderPkr, 0, 50000) ?? 0) }
        : {}),
      ...(updates.useCustomDeliveryRates !== undefined
        ? { useCustomDeliveryRates: Boolean(updates.useCustomDeliveryRates) }
        : {}),
      ...(updates.customBaseKm !== undefined
        ? { customBaseKm: Number((clampOptionalNum(updates.customBaseKm, 0.5, 50) ?? 3).toFixed(1)) }
        : {}),
      ...(updates.customBaseFeePkr !== undefined
        ? { customBaseFeePkr: Math.round(clampOptionalNum(updates.customBaseFeePkr, 0, 50000) ?? 80) }
        : {}),
      ...(updates.customExtraPerKmPkr !== undefined
        ? { customExtraPerKmPkr: Math.round(clampOptionalNum(updates.customExtraPerKmPkr, 0, 10000) ?? 20) }
        : {}),
      updatedAt: new Date().toISOString(),
    });
    const nextRestaurants = restaurants.map((r) =>
      r.id === restaurantId ? { ...r, ...cleaned } : r
    );
    setRestaurants(nextRestaurants);
    writeRestaurantsCache(nextRestaurants, menuItems);
    const isStoreOwnerUser =
      isVerifiedUser &&
      (target?.ownerId === user?.uid ||
        (Boolean(target?.ownerEmail) &&
          target?.ownerEmail?.toLowerCase() === user?.email?.toLowerCase()));

    if (isOwner || isStoreOwnerUser) {
      const safeCoverImage =
        cleaned.coverImage && cleaned.coverImage.length <= 115000
          ? cleaned.coverImage
          : undefined;
      const firestorePayload = isOwner
        ? stripUndefined({
            ...cleaned,
            coverImage: safeCoverImage,
            ...('storeStaff' in updates ? { storeStaff: updates.storeStaff ?? null } : {}),
          })
        : stripUndefined({
            businessType: cleaned.businessType,
            cuisine: cleaned.cuisine,
            coverImage: safeCoverImage,
            businessOpenTime: cleaned.businessOpenTime,
            businessCloseTime: cleaned.businessCloseTime,
            deliveryOpenTime: cleaned.deliveryOpenTime,
            deliveryCloseTime: cleaned.deliveryCloseTime,
            isOpen: cleaned.isOpen,
            payoutAccountMethod: cleaned.payoutAccountMethod,
            payoutBankName: cleaned.payoutBankName,
            payoutAccountTitle: cleaned.payoutAccountTitle,
            payoutAccountNumber: cleaned.payoutAccountNumber,
            updatedAt: cleaned.updatedAt,
          });
      try {
        await updateDoc(doc(db, 'restaurants', restaurantId), firestorePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `restaurants/${restaurantId}`);
      }
    }
    if (isOwner) {
      const nextLoginId = cleaned.businessLoginId || target?.businessLoginId;
      const nextEmail = cleaned.ownerEmail ?? target?.ownerEmail;
      if (nextLoginId) {
        const keepSuspended = target && isAccountSuspended(target);
        await syncAccessPass(
          {
            passId: nextLoginId,
            roleType: 'business',
            targetId: restaurantId,
            label: cleaned.name || target?.name || 'Business Store',
            active: (cleaned.approvalStatus || target?.approvalStatus || 'approved') === 'approved',
            ...(keepSuspended
              ? {
                  suspendedUntil: target.suspendedUntil,
                  suspensionReason: target.suspensionReason,
                }
              : {}),
          },
          nextEmail
        );
      }
      if (
        nextBusinessType &&
        nextBusinessType.length >= 2 &&
        !businessCategories.some((c) => c.toLowerCase() === nextBusinessType.toLowerCase()) &&
        businessCategories.length < 40
      ) {
        void handleUpdateAppSettings({
          businessCategories: [...businessCategories, nextBusinessType],
        });
      }
    }

    const storeLabel = cleaned.name || target?.name || 'Store';
    const keysChanged = Object.keys(updates);
    const photoOnly = keysChanged.length === 1 && keysChanged[0] === 'coverImage';
    const categoryOnly = keysChanged.length === 1 && keysChanged[0] === 'businessType';
    const deliveryControlKeys = new Set([
      'freeDelivery',
      'freeDeliveryMinOrderPkr',
      'useCustomDeliveryRates',
      'customBaseKm',
      'customBaseFeePkr',
      'customExtraPerKmPkr',
    ]);
    const deliveryOnly =
      keysChanged.length > 0 && keysChanged.every((k) => deliveryControlKeys.has(k));
    pushNotification(
      photoOnly
        ? 'Store Photo Saved'
        : categoryOnly
          ? 'Store Category Saved'
          : deliveryOnly
            ? cleaned.freeDelivery
              ? 'Free Delivery Activated'
              : 'Business Delivery Rate Saved'
            : 'Business Details Saved',
      photoOnly
        ? `${storeLabel} cover photo updated and saved automatically.`
        : categoryOnly
          ? `${storeLabel} category updated to "${nextBusinessType}".`
          : deliveryOnly
            ? cleaned.freeDelivery
              ? `${storeLabel} now offers Free Delivery${
                  cleaned.freeDeliveryMinOrderPkr && cleaned.freeDeliveryMinOrderPkr > 0
                    ? ` on orders Rs. ${cleaned.freeDeliveryMinOrderPkr}+`
                    : ' on all orders'
                }.`
              : cleaned.useCustomDeliveryRates
                ? `${storeLabel} custom delivery rate (Rs. ${cleaned.customBaseFeePkr ?? target?.customBaseFeePkr ?? 80} / ${cleaned.customBaseKm ?? target?.customBaseKm ?? 3} km) saved live.`
                : `${storeLabel} delivery rate updated and synced live.`
            : `${storeLabel} profile, timings & details saved.`,
      'status'
    );
  };

  const handleDeleteBusiness = async (restaurantId: string) => {
    const target = restaurants.find((r) => r.id === restaurantId);
    const nextDeletedIds = Array.from(
      new Set([...(appSettings.deletedBusinessIds || []), restaurantId])
    ).slice(0, 200);
    deletedBusinessIdsRef.current = new Set(nextDeletedIds);

    const nextRestaurants = restaurants.filter((r) => r.id !== restaurantId);
    const nextMenuItems = menuItems.filter((m) => m.restaurantId !== restaurantId);
    setRestaurants(nextRestaurants);
    setMenuItems(nextMenuItems);
    writeRestaurantsCache(nextRestaurants, nextMenuItems);
    if (cartRestaurantId === restaurantId) {
      setCartItems([]);
      setCartRestaurantId(null);
    }
    if (sessionGrant.businessId === restaurantId) {
      setSessionGrant({ role: 'customer' });
    }

    const nextSettings = sanitizeAppSettingsForFirestore({
      ...appSettings,
      deletedBusinessIds: nextDeletedIds,
      updatedAt: new Date().toISOString(),
    });
    setAppSettings(nextSettings);
    try {
      window.localStorage.setItem('hsp_app_settings', JSON.stringify(nextSettings));
      window.localStorage.setItem(APP_SETTINGS_FETCHED_AT_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }

    if (isOwner) {
      try {
        await setDoc(doc(db, 'appSettings', 'public'), nextSettings);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'appSettings/public');
      }
      try {
        await deleteDoc(doc(db, 'restaurants', restaurantId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `restaurants/${restaurantId}`);
      }
      if (target?.businessLoginId) {
        await deleteDoc(
          doc(db, 'accessPasses', target.businessLoginId.toUpperCase())
        ).catch(() => undefined);
      }
      if (target?.storeStaff?.loginId) {
        await deleteDoc(
          doc(db, 'accessPasses', target.storeStaff.loginId.toUpperCase())
        ).catch(() => undefined);
      }
    }
    pushNotification(
      'Business Permanently Removed',
      `${target?.name || 'Business'} and its catalog products were removed from HSP delivery.`,
      'status'
    );
  };

  // Merchant: Add Product / Menu Item (embedded directly inside restaurants/{restaurantId} for 1-read menu loading)
  const handleAddMenuItem = async (item: Omit<MenuItem, 'id' | 'ownerId'>) => {
    const id = `dish-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const parentRest = restaurants.find((r) => r.id === item.restaurantId);
    const safeImageUrl = item.imageUrl
      ? isBase64DataUrl(item.imageUrl)
        ? item.imageUrl.length <= 115000
          ? item.imageUrl
          : ''
        : item.imageUrl.slice(0, 2048)
      : '';
    const created = stripUndefined<MenuItem>({
      ...item,
      name: (item.name || 'Item').trim().slice(0, 120),
      description: (item.description || '').trim().slice(0, 400),
      category: (item.category || 'Popular').trim().slice(0, 60),
      imageUrl: safeImageUrl,
      pricePkr: Math.max(1, Math.min(100000, Math.round(item.pricePkr || 100))),
      compareAtPricePkr:
        item.compareAtPricePkr && item.compareAtPricePkr > item.pricePkr
          ? Math.min(500000, Math.round(item.compareAtPricePkr))
          : undefined,
      id,
      ownerId: user?.uid || 'merchant-local',
      updatedAt: nowIso,
    });

    const nextAllItems = [created, ...menuItems];
    const nextStoreItems = nextAllItems
      .filter((m) => m.restaurantId === item.restaurantId)
      .slice(0, 120)
      .map((m) =>
        stripUndefined({
          ...m,
          imageUrl: m.imageUrl && m.imageUrl.length <= 115000 ? m.imageUrl : '',
        })
      );
    const nextRestaurants = restaurants.map((r) =>
      r.id === item.restaurantId ? { ...r, menuItems: nextStoreItems } : r
    );

    setMenuItems(nextAllItems);
    setRestaurants(nextRestaurants);
    writeRestaurantsCache(nextRestaurants, nextAllItems);

    const canWriteToStore =
      isOwner ||
      (isVerifiedUser &&
        (parentRest?.ownerId === user?.uid ||
          (Boolean(parentRest?.ownerEmail) &&
            parentRest?.ownerEmail?.toLowerCase() === user?.email?.toLowerCase())));

    if (canWriteToStore) {
      try {
        await updateDoc(doc(db, 'restaurants', item.restaurantId), {
          menuItems: nextStoreItems,
          updatedAt: nowIso,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `restaurants/${item.restaurantId}`);
      }
    }
    pushNotification(
      'Product Published',
      `${created.name} (${formatPkr(created.pricePkr)}) saved inside store menu.`,
      'status'
    );
  };

  // Business Owner / HSP Admin Office / Admin Manager: Edit Embedded Menu Item Price, Category, Offer & Storage Photo
  const handleUpdateMenuItem = async (itemId: string, updates: Partial<MenuItem>) => {
    const target = menuItems.find((m) => m.id === itemId);
    const parentRest = target ? restaurants.find((r) => r.id === target.restaurantId) : undefined;
    const nowIso = new Date().toISOString();
    const clearCompareAt =
      'compareAtPricePkr' in updates && updates.compareAtPricePkr === undefined;
    const cleaned = stripUndefined({
      ...updates,
      ...(updates.name !== undefined ? { name: updates.name.trim().slice(0, 120) } : {}),
      ...(updates.description !== undefined
        ? { description: updates.description.trim().slice(0, 400) }
        : {}),
      ...(updates.category !== undefined
        ? { category: (updates.category.trim() || 'General Items').slice(0, 60) }
        : {}),
      ...(updates.imageUrl !== undefined
        ? {
            imageUrl: isBase64DataUrl(updates.imageUrl)
              ? updates.imageUrl.length <= 115000
                ? updates.imageUrl
                : target?.imageUrl || ''
              : updates.imageUrl.slice(0, 2048),
          }
        : {}),
      ...(updates.pricePkr !== undefined
        ? { pricePkr: Math.max(1, Math.min(100000, Math.round(updates.pricePkr))) }
        : {}),
      ...(updates.compareAtPricePkr !== undefined
        ? {
            compareAtPricePkr: Math.max(
              1,
              Math.min(500000, Math.round(updates.compareAtPricePkr))
            ),
          }
        : {}),
      updatedAt: nowIso,
    });

    const nextAllItems = menuItems.map((m) => {
      if (m.id !== itemId) return m;
      const next: MenuItem = { ...m, ...cleaned };
      if (clearCompareAt) {
        delete next.compareAtPricePkr;
      }
      return next;
    });

    const nextStoreItems = target
      ? nextAllItems
          .filter((m) => m.restaurantId === target.restaurantId)
          .slice(0, 120)
          .map((m) =>
            stripUndefined({
              ...m,
              imageUrl: m.imageUrl && m.imageUrl.length <= 115000 ? m.imageUrl : '',
            })
          )
      : [];

    const nextRestaurants = target
      ? restaurants.map((r) =>
          r.id === target.restaurantId ? { ...r, menuItems: nextStoreItems } : r
        )
      : restaurants;

    setMenuItems(nextAllItems);
    setRestaurants(nextRestaurants);
    writeRestaurantsCache(nextRestaurants, nextAllItems);

    const canWriteItem =
      isOwner ||
      (isVerifiedUser &&
        (target?.ownerId === user?.uid ||
          parentRest?.ownerId === user?.uid ||
          (Boolean(parentRest?.ownerEmail) &&
            parentRest?.ownerEmail?.toLowerCase() === user?.email?.toLowerCase())));

    if (target && canWriteItem) {
      try {
        await updateDoc(doc(db, 'restaurants', target.restaurantId), {
          menuItems: nextStoreItems,
          updatedAt: nowIso,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `restaurants/${target.restaurantId}`);
      }
    }
    const itemName = cleaned.name || target?.name || 'Product';
    const keysChanged = Object.keys(updates);
    const photoOnly = keysChanged.length === 1 && keysChanged[0] === 'imageUrl';
    const stockOnly = keysChanged.length === 1 && keysChanged[0] === 'available';
    pushNotification(
      photoOnly
        ? 'Product Photo Saved'
        : stockOnly
          ? 'Stock Status Updated'
          : 'Product Saved',
      photoOnly
        ? `${itemName} photo uploaded to Firebase Storage and saved.`
        : stockOnly
          ? `${itemName} marked ${updates.available ? 'In Stock' : 'Out of Stock'}.`
          : `${itemName} category, price & details saved.`,
      'status'
    );
  };

  // Customer Support Chat (Always includes Customer Name & Official Customer ID)
  const handleSendSupportMessage = async (text: string, orderCode?: string) => {
    const msgId = `msg-${Date.now()}`;
    const resolvedCustomerCode = getOrCreateCustomerCode(user?.uid, customerCode);
    const senderName = (
      user?.displayName ||
      customerProfileName ||
      sessionGrant.customerEmail ||
      'HSP Customer'
    ).slice(0, 100);

    const customerMsgRaw: SupportMessage = {
      id: msgId,
      userId: user?.uid || 'guest-user',
      customerCode: resolvedCustomerCode,
      senderName,
      senderRole: 'customer',
      orderCode: orderCode || undefined,
      text,
      createdAt: new Date().toISOString(),
    };
    const customerMsg = stripUndefined(customerMsgRaw);

    if (user) {
      const { id: _id, ...payload } = customerMsg;
      try {
        await setDoc(doc(db, 'supportMessages', msgId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `supportMessages/${msgId}`);
      }
    } else {
      setSupportMessages((prev) => [...prev, customerMsg]);
    }

    setTimeout(() => {
      const reply: SupportMessage = {
        id: `rep-${Date.now()}`,
        userId: user?.uid || 'guest-user',
        customerCode: resolvedCustomerCode,
        senderName: 'Ayesha · HSP Care',
        senderRole: 'support',
        ...(orderCode ? { orderCode } : {}),
        text: `Thank you ${senderName} (${resolvedCustomerCode}) for contacting HSP delivery Care${orderCode ? ` regarding #${orderCode}` : ''}. Our ${selectedCity.name} team can see your Customer ID and order history and will assist you shortly.`,
        createdAt: new Date().toISOString(),
      };
      setSupportMessages((prev) => [...prev, reply]);
      playStatusPing(soundMuted);
    }, 900);
  };

  // Rider Fleet & Compensation Handlers
  const handleAddRider = async (payload: {
    name: string;
    email?: string;
    phone: string;
    cnic?: string;
    selfiePhoto?: string;
    idFrontPhoto?: string;
    idBackPhoto?: string;
    city: string;
    vehicleType: RiderVehicleType;
    vehiclePlate: string;
    loginId: string;
    monthlySalaryPkr: number;
  }) => {
    const id = `rider-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const newRiderRaw: Rider = {
      id,
      name: payload.name,
      email: payload.email?.trim().toLowerCase() || undefined,
      phone: payload.phone,
      cnic: payload.cnic?.trim().slice(0, 25),
      selfiePhoto:
        payload.selfiePhoto && payload.selfiePhoto.length <= 115000
          ? payload.selfiePhoto
          : undefined,
      idFrontPhoto:
        payload.idFrontPhoto && payload.idFrontPhoto.length <= 115000
          ? payload.idFrontPhoto
          : undefined,
      idBackPhoto:
        payload.idBackPhoto && payload.idBackPhoto.length <= 115000
          ? payload.idBackPhoto
          : undefined,
      approvalStatus: 'approved',
      riderPolicyAccepted: true,
      riderPolicyAcceptedAt: nowIso,
      city: payload.city,
      vehicleType: payload.vehicleType,
      vehiclePlate: payload.vehiclePlate,
      loginId: payload.loginId.trim().toUpperCase(),
      monthlySalaryPkr: payload.monthlySalaryPkr,
      walletBonusPkr: 0,
      status: 'available',
      rating: 5.0,
      completedDeliveries: 0,
      createdAt: nowIso,
    };
    const newRider = stripUndefined(newRiderRaw);

    if (isOwner) {
      const { id: _id, ...firestorePayload } = newRider;
      try {
        await setDoc(doc(db, 'riders', id), firestorePayload);
        if (newRider.loginId) {
          await syncAccessPass(
            {
              passId: newRider.loginId,
              roleType: 'rider',
              targetId: id,
              label: newRider.name,
              active: true,
            },
            newRider.email
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `riders/${id}`);
      }
    } else {
      setRiders((prev) => [newRider, ...prev]);
    }
    pushNotification(
      'New Rider Added',
      `${newRider.name} (${newRider.vehiclePlate}) · Login ID: ${newRider.loginId}`,
      'status'
    );
  };

  // Rider Self-Registration After Installing the App (Submitted for HSP Admin Verification)
  const handleApplyAsRider = async (
    payload: RiderApplicationPayload
  ): Promise<{ ok: boolean; message: string }> => {
    if (!payload.riderPolicyAccepted) {
      return {
        ok: false,
        message: 'You must read and accept the HSP delivery Rider Policy before submitting.',
      };
    }
    if (!isVerifiedUser || !user) {
      return {
        ok: false,
        message:
          'Please tap "Sign in with Google" above first so your CNIC & Rider Registration is sent directly to HSP Admin Office for verification.',
      };
    }

    const id = `rider-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const applicantRider = stripUndefined<Rider>({
      id,
      name: payload.name.trim().slice(0, 100),
      email: (payload.email || user.email || '').trim().toLowerCase().slice(0, 160) || undefined,
      phone: payload.phone.trim().slice(0, 30),
      cnic: payload.cnic.trim().slice(0, 25),
      selfiePhoto: payload.selfiePhoto ? payload.selfiePhoto.slice(0, 118000) : undefined,
      idFrontPhoto: payload.idFrontPhoto.slice(0, 118000),
      idBackPhoto: payload.idBackPhoto.slice(0, 118000),
      city: payload.city.trim().slice(0, 60) || 'Hasilpur',
      vehicleType: payload.vehicleType,
      vehiclePlate: payload.vehiclePlate.trim().toUpperCase().slice(0, 30),
      status: 'offline',
      approvalStatus: 'pending',
      riderPolicyAccepted: true,
      riderPolicyAcceptedAt: nowIso,
      applicantUid: user.uid,
      rating: 5.0,
      completedDeliveries: 0,
      createdAt: nowIso,
    });

    const { id: _omitId, ...firestoreDoc } = applicantRider;
    try {
      await setDoc(doc(db, 'riders', id), stripUndefined(firestoreDoc));
      if (isOwner) {
        setRiders((prev) => [applicantRider, ...prev.filter((r) => r.id !== id)]);
      }
      pushNotification(
        'Rider Application Sent for Verification',
        `Your CNIC & Rider Policy application has been sent to HSP Admin Office. Once approved, you will receive your Rider Login ID.`,
        'status'
      );
      return {
        ok: true,
        message:
          'Your rider application with CNIC Front & Back photos and Rider Policy acceptance has been sent to HSP Admin Office for verification. You will receive your Rider Login ID after approval.',
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `riders/${id}`);
      return {
        ok: false,
        message:
          'Could not submit application right now. Please verify your internet connection and try again.',
      };
    }
  };

  // HSP Admin Office: Approve or Reject Pending Rider Registration Application
  const handleUpdateRiderApproval = async (
    riderId: string,
    status: 'approved' | 'rejected',
    loginId?: string,
    monthlySalaryPkr?: number
  ) => {
    const target = riders.find((r) => r.id === riderId);
    if (!target) return;

    const assignedCode =
      loginId?.trim().toUpperCase() ||
      target.loginId ||
      `RDR-${108 + riders.length}`;
    const salaryVal = Math.max(5000, Math.round(monthlySalaryPkr || target.monthlySalaryPkr || 25000));

    const updates: Partial<Rider> =
      status === 'approved'
        ? {
            approvalStatus: 'approved',
            status: 'available',
            loginId: assignedCode,
            monthlySalaryPkr: salaryVal,
            walletBonusPkr: target.walletBonusPkr ?? 0,
          }
        : {
            approvalStatus: 'rejected',
            status: 'offline',
          };

    const cleaned = stripUndefined(updates);
    setRiders((prev) => prev.map((r) => (r.id === riderId ? { ...r, ...cleaned } : r)));

    if (isOwner) {
      try {
        await updateDoc(doc(db, 'riders', riderId), cleaned);
        if (status === 'approved') {
          await syncAccessPass(
            {
              passId: assignedCode,
              roleType: 'rider',
              targetId: riderId,
              label: target.name,
              active: true,
            },
            target.email
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `riders/${riderId}`);
      }
    }

    pushNotification(
      status === 'approved' ? 'Rider Verified & Approved' : 'Rider Application Rejected',
      status === 'approved'
        ? `${target.name} is now verified and active · Login ID: ${assignedCode}`
        : `${target.name}'s rider application was rejected.`,
      'status'
    );
  };

  const handleUpdateRiderStatus = async (riderId: string, status: RiderStatus) => {
    setRiders((prev) => prev.map((r) => (r.id === riderId ? { ...r, status } : r)));
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'riders', riderId), { status });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `riders/${riderId}`);
      }
    }
  };

  const handleUpdateRiderCompensation = async (
    riderId: string,
    updates: { monthlySalaryPkr?: number; walletBonusPkr?: number; loginId?: string }
  ) => {
    const cleaned = stripUndefined(updates);
    setRiders((prev) => prev.map((r) => (r.id === riderId ? { ...r, ...cleaned } : r)));
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'riders', riderId), cleaned);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `riders/${riderId}`);
      }
    }
    pushNotification('Rider Wallet Updated', 'Rider wallet adjustment saved.', 'status');
  };

  const handleUpdateRiderDetails = async (riderId: string, updates: Partial<Rider>) => {
    const target = riders.find((r) => r.id === riderId);
    const cleaned = stripUndefined({
      ...updates,
      ...(updates.loginId ? { loginId: updates.loginId.trim().toUpperCase() } : {}),
      ...(updates.email ? { email: updates.email.trim().toLowerCase() } : {}),
    });
    setRiders((prev) => prev.map((r) => (r.id === riderId ? { ...r, ...cleaned } : r)));
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'riders', riderId), cleaned);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `riders/${riderId}`);
      }
    }
    const nextLoginId = cleaned.loginId || target?.loginId;
    const nextEmail = cleaned.email ?? target?.email;
    if (nextLoginId) {
      const keepSuspended = target && isAccountSuspended(target);
      await syncAccessPass(
        {
          passId: nextLoginId,
          roleType: 'rider',
          targetId: riderId,
          label: cleaned.name || target?.name || 'Rider',
          active: true,
          ...(keepSuspended
            ? {
                suspendedUntil: target.suspendedUntil,
                suspensionReason: target.suspensionReason,
              }
            : {}),
        },
        nextEmail
      );
    }
    pushNotification('Rider Updated', `${cleaned.name || target?.name || 'Rider'} details saved.`, 'status');
  };

  const handleSuspendRider = async (
    riderId: string,
    suspendedUntilIso: string,
    reason: string
  ) => {
    const target = riders.find((r) => r.id === riderId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const cleanReason = reason.trim().slice(0, 240);
    const adminEmail = user?.email?.trim().toLowerCase().slice(0, 160);
    const patch: Partial<Rider> = stripUndefined({
      status: 'offline',
      suspendedUntil: suspendedUntilIso.slice(0, 40),
      suspendedAt: nowIso,
      suspensionReason: cleanReason,
      suspendedByEmail: adminEmail,
    });
    setRiders((prev) => prev.map((r) => (r.id === riderId ? { ...r, ...patch } : r)));

    if (isOwner) {
      try {
        await updateDoc(doc(db, 'riders', riderId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `riders/${riderId}`);
      }
      if (target.loginId) {
        await syncAccessPass(
          {
            passId: target.loginId,
            roleType: 'rider',
            targetId: riderId,
            label: target.name,
            active: (target.approvalStatus || 'approved') === 'approved',
            suspendedUntil: suspendedUntilIso.slice(0, 40),
            suspensionReason: cleanReason,
          },
          target.email
        );
      }
    }
    pushNotification(
      'Rider ID Suspended',
      `${target.name} is paused from dispatches & login blocked until ${formatSuspensionUntilDate(suspendedUntilIso)}.`,
      'status'
    );
  };

  const handleLiftRiderSuspension = async (riderId: string) => {
    const target = riders.find((r) => r.id === riderId);
    if (!target) return;
    setRiders((prev) =>
      prev.map((r) =>
        r.id === riderId
          ? {
              ...r,
              status: 'available',
              suspendedUntil: undefined,
              suspendedAt: undefined,
              suspensionReason: undefined,
              suspendedByEmail: undefined,
            }
          : r
      )
    );

    if (isOwner) {
      try {
        await updateDoc(doc(db, 'riders', riderId), {
          status: 'available',
          suspendedUntil: deleteField(),
          suspendedAt: deleteField(),
          suspensionReason: deleteField(),
          suspendedByEmail: deleteField(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `riders/${riderId}`);
      }
      if (target.loginId) {
        await syncAccessPass(
          {
            passId: target.loginId,
            roleType: 'rider',
            targetId: riderId,
            label: target.name,
            active: (target.approvalStatus || 'approved') === 'approved',
          },
          target.email
        );
      }
    }
    pushNotification(
      'Rider Suspension Lifted',
      `${target.name} is unlocked and available for delivery jobs again.`,
      'status'
    );
  };

  const handleDeleteRider = async (riderId: string) => {
    setRiders((prev) => prev.filter((r) => r.id !== riderId));
    if (isOwner) {
      try {
        await deleteDoc(doc(db, 'riders', riderId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `riders/${riderId}`);
      }
    }
    pushNotification('Rider Removed', 'Rider removed from active fleet roster.', 'status');
  };

  const handleAssignRiderToOrder = async (orderId: string, rider: Rider) => {
    if (isAccountSuspended(rider)) {
      pushNotification(
        'Cannot Assign Suspended Rider',
        `${rider.name} is temporarily suspended until ${formatSuspensionUntilDate(rider.suspendedUntil)}.`,
        'status'
      );
      return;
    }
    const nowIso = new Date().toISOString();
    const formattedName = `${rider.name} (${rider.vehiclePlate})`;
    const updates = stripUndefined<Partial<Order>>({
      riderId: rider.id,
      riderName: formattedName.slice(0, 100),
      riderPhone: rider.phone.slice(0, 30),
      riderEmail: rider.email?.trim().toLowerCase().slice(0, 160),
      riderPhoto:
        rider.selfiePhoto && rider.selfiePhoto.length <= 118000
          ? rider.selfiePhoto
          : undefined,
      riderLoginId: rider.loginId?.trim().toUpperCase().slice(0, 32),
      riderCnic: rider.cnic?.trim().slice(0, 25),
      updatedAt: nowIso,
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    pushNotification('Rider Dispatched', `${rider.name} assigned to order.`, 'status');
  };

  const handleUpdateOrderRiderEarning = async (orderId: string, riderEarningPkr: number) => {
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, riderEarningPkr, updatedAt: nowIso } : o))
    );
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'orders', orderId), { riderEarningPkr, updatedAt: nowIso });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    pushNotification(
      'Rider Trip Pay Updated',
      `Trip rider earning updated to ${formatPkr(riderEarningPkr)}.`,
      'status'
    );
  };

  const syncWalletOperatorAccess = async (
    email?: string,
    active?: boolean,
    canManageCustomerWallets?: boolean
  ) => {
    if (!isOwner || !email) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) return;
    try {
      if (active && canManageCustomerWallets) {
        await setDoc(doc(db, 'walletOperators', cleanEmail), {
          email: cleanEmail,
          active: true,
          updatedAt: new Date().toISOString(),
        });
      } else {
        await deleteDoc(doc(db, 'walletOperators', cleanEmail)).catch(() => {});
      }
    } catch {
      // Non-blocking rule helper sync
    }
  };

  // Staff & Manager Handlers (App Owner only)
  const handleAddStaffMember = async (payload: {
    name: string;
    role: 'manager' | 'staff';
    email?: string;
    phone: string;
    city: string;
    loginId: string;
    password?: string;
    monthlySalaryPkr: number;
    permissions: StaffPermissions;
  }) => {
    const id = `staff-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const hasNewPassword = Boolean(payload.password && payload.password.trim().length >= 6);
    const newStaffRaw: StaffMember = {
      id,
      name: payload.name,
      role: payload.role,
      email: payload.email?.trim().toLowerCase() || undefined,
      phone: payload.phone,
      city: payload.city,
      loginId: payload.loginId.trim().toUpperCase(),
      ...(hasNewPassword ? { hasPassword: true, passwordUpdatedAt: nowIso } : {}),
      monthlySalaryPkr: payload.monthlySalaryPkr,
      permissions: payload.permissions,
      active: true,
      createdAt: nowIso,
    };
    const newStaff = stripUndefined(newStaffRaw);
    setStaffMembers((prev) => [newStaff, ...prev]);

    if (isOwner) {
      const { id: _id, ...firestorePayload } = newStaff;
      try {
        await setDoc(doc(db, 'staffMembers', id), firestorePayload);
        await syncAccessPass(
          {
            passId: newStaff.loginId,
            roleType: 'staff',
            targetId: id,
            label: newStaff.name,
            active: true,
            permissions: newStaff.permissions,
          },
          newStaff.email,
          payload.password
        );
        await syncWalletOperatorAccess(
          newStaff.email,
          true,
          Boolean(newStaff.permissions.canManageCustomerWallets)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `staffMembers/${id}`);
      }
    }
    pushNotification(
      `${newStaff.role === 'manager' ? 'Manager' : 'Staff'} Added`,
      `${newStaff.name} · Owner-Issued Login ID: ${newStaff.loginId}`,
      'status'
    );
  };

  const handleUpdateStaffDetails = async (
    staffId: string,
    updates: Partial<StaffMember>,
    rawPassword?: string
  ) => {
    const target = staffMembers.find((s) => s.id === staffId);
    const nowIso = new Date().toISOString();
    const hasNewPassword = Boolean(rawPassword && rawPassword.trim().length >= 6);
    const cleaned = stripUndefined({
      ...updates,
      ...(updates.loginId ? { loginId: updates.loginId.trim().toUpperCase() } : {}),
      ...(updates.email ? { email: updates.email.trim().toLowerCase() } : {}),
      ...(hasNewPassword ? { hasPassword: true, passwordUpdatedAt: nowIso } : {}),
    });
    setStaffMembers((prev) => prev.map((s) => (s.id === staffId ? { ...s, ...cleaned } : s)));
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'staffMembers', staffId), cleaned);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `staffMembers/${staffId}`);
      }
    }
    const nextLoginId = cleaned.loginId || target?.loginId;
    const nextEmail = cleaned.email ?? target?.email;
    const nextActive = cleaned.active ?? target?.active ?? true;
    const nextPerms = cleaned.permissions || target?.permissions;
    if (nextLoginId) {
      await syncAccessPass(
        {
          passId: nextLoginId,
          roleType: 'staff',
          targetId: staffId,
          label: cleaned.name || target?.name || 'Staff',
          active: nextActive,
          permissions: nextPerms,
        },
        nextEmail,
        rawPassword
      );
    }
    await syncWalletOperatorAccess(
      nextEmail,
      nextActive,
      Boolean(nextPerms?.canManageCustomerWallets)
    );
    pushNotification(
      hasNewPassword ? 'Staff Details & Password Saved' : 'Staff Details Saved',
      `${cleaned.name || target?.name || 'Staff'} updated.`,
      'status'
    );
  };

  const handleUpdateStaffPermissions = async (
    staffId: string,
    permissions: StaffPermissions
  ) => {
    const target = staffMembers.find((s) => s.id === staffId);
    setStaffMembers((prev) =>
      prev.map((s) => (s.id === staffId ? { ...s, permissions } : s))
    );
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'staffMembers', staffId), { permissions });
        if (target?.loginId) {
          await syncAccessPass(
            {
              passId: target.loginId,
              roleType: 'staff',
              targetId: staffId,
              label: target.name,
              active: target.active,
              permissions,
            },
            target.email
          );
        }
        await syncWalletOperatorAccess(
          target?.email,
          target?.active,
          Boolean(permissions.canManageCustomerWallets)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `staffMembers/${staffId}`);
      }
    }
    pushNotification('Staff Permissions Updated', `${target?.name || 'Member'} permissions saved.`, 'status');
  };

  const handleToggleStaffActive = async (staffId: string, active: boolean) => {
    const target = staffMembers.find((s) => s.id === staffId);
    setStaffMembers((prev) => prev.map((s) => (s.id === staffId ? { ...s, active } : s)));
    if (isOwner) {
      try {
        await updateDoc(doc(db, 'staffMembers', staffId), { active });
        if (target?.loginId) {
          await syncAccessPass(
            {
              passId: target.loginId,
              roleType: 'staff',
              targetId: staffId,
              label: target.name,
              active,
              permissions: target.permissions,
            },
            target.email
          );
        }
        await syncWalletOperatorAccess(
          target?.email,
          active,
          Boolean(target?.permissions?.canManageCustomerWallets)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `staffMembers/${staffId}`);
      }
    }
  };

  const handleDeleteStaffMember = async (staffId: string) => {
    const target = staffMembers.find((s) => s.id === staffId);
    setStaffMembers((prev) => prev.filter((s) => s.id !== staffId));
    if (isOwner) {
      try {
        await deleteDoc(doc(db, 'staffMembers', staffId));
        if (target?.loginId) {
          await deleteDoc(doc(db, 'accessPasses', target.loginId.toUpperCase())).catch(() => undefined);
        }
        await syncWalletOperatorAccess(target?.email, false, false);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `staffMembers/${staffId}`);
      }
    }
    pushNotification('Staff Removed', 'Team member access revoked.', 'status');
  };

  // Admin OR Permitted Accountant: Credit Cancelled Order Refund / Balance to Customer Wallet
  const handleCreditCustomerWallet = async (payload: {
    userId: string;
    customerCode: string;
    customerName: string;
    amountPkr: number;
    reason: string;
    orderId?: string;
    orderCode?: string;
  }) => {
    const canCredit =
      isOwner ||
      (effectiveRole === 'staff' &&
        Boolean(sessionGrant.staffMember?.permissions?.canManageCustomerWallets));
    if (!canCredit) {
      throw new Error('Only HSP Admin or an Accountant with Admin permission can credit customer wallets.');
    }

    const safeAmount = Math.max(1, Math.min(500000, Math.round(payload.amountPkr)));
    const nowIso = new Date().toISOString();
    const existingProfile = allCustomerProfiles.find((p) => p.uid === payload.userId);
    let currentBal = Math.max(0, Math.round(existingProfile?.walletBalancePkr || 0));

    if (user && payload.userId && payload.userId !== 'guest-customer') {
      try {
        const snap = await getDoc(doc(db, 'users', payload.userId));
        if (snap.exists()) {
          const d = snap.data() as Partial<UserProfileRecord>;
          currentBal = Math.max(0, Math.round(Number(d.walletBalancePkr) || 0));
        }
      } catch {
        // Fallback to local profile balance
      }
    }

    const nextBalance = currentBal + safeAmount;
    const txId = `wtx-${Date.now()}`;
    const performerName = isOwner
      ? user?.displayName || 'HSP Admin Office'
      : sessionGrant.staffMember?.name || 'HSP Accountant';
    const performerRole: 'admin' | 'accountant' = isOwner ? 'admin' : 'accountant';

    const txRecord: WalletTransaction = {
      id: txId,
      userId: payload.userId,
      customerCode: payload.customerCode,
      customerName: payload.customerName,
      type: 'credit',
      amountPkr: safeAmount,
      balanceAfterPkr: nextBalance,
      reason: clampText(payload.reason, 180) || 'Cancelled order refund credited to HSP Wallet',
      orderCode: payload.orderCode,
      performedByName: performerName,
      performedByRole: performerRole,
      createdAt: nowIso,
    };

    if (user && payload.userId && payload.userId !== 'guest-customer') {
      const userDocRef = doc(db, 'users', payload.userId);
      const profileUpdate = stripUndefined({
        uid: payload.userId,
        displayName: (existingProfile?.displayName || payload.customerName || 'HSP Customer').slice(0, 100),
        customerCode: payload.customerCode,
        walletBalancePkr: nextBalance,
        city: existingProfile?.city || 'Hasilpur',
        language: existingProfile?.language || 'en',
        role: existingProfile?.role || 'customer',
        updatedAt: nowIso,
      });
      await setDoc(userDocRef, profileUpdate, { merge: true });
      const { id: _txId, ...txFirestorePayload } = stripUndefined(txRecord);
      await setDoc(doc(db, 'walletTransactions', txId), txFirestorePayload);
    }

    if (payload.orderId) {
      const orderPatch: Partial<Order> = {
        cancelledRefundCreditedToWallet: true,
        cancelledRefundAmountPkr: safeAmount,
        paymentStatus: 'refunded',
        updatedAt: nowIso,
      };
      setOrders((prev) =>
        prev.map((o) => (o.id === payload.orderId ? { ...o, ...orderPatch } : o))
      );
      if (user) {
        await updateDoc(doc(db, 'orders', payload.orderId), orderPatch).catch(() => {});
      }
    }

    setWalletTransactions((prev) => [txRecord, ...prev]);
    setAllCustomerProfiles((prev) => {
      const exists = prev.some((p) => p.uid === payload.userId);
      if (exists) {
        return prev.map((p) =>
          p.uid === payload.userId
            ? { ...p, walletBalancePkr: nextBalance, customerCode: payload.customerCode }
            : p
        );
      }
      return [
        {
          uid: payload.userId,
          displayName: payload.customerName,
          customerCode: payload.customerCode,
          walletBalancePkr: nextBalance,
          city: 'Hasilpur',
          language: 'en',
          role: 'customer',
        },
        ...prev,
      ];
    });
    if (user?.uid === payload.userId) {
      setCustomerWalletBalancePkr(nextBalance);
    }

    pushNotification(
      'Customer Wallet Credited',
      `Added ${formatPkr(safeAmount)} to ${payload.customerName} (${payload.customerCode}). New balance: ${formatPkr(nextBalance)}.`,
      'payment'
    );
  };

  // STRICTLY ADMIN-ONLY: Permanently Delete Single Order
  const handleDeleteOrder = async (orderId: string) => {
    if (!isOwner) {
      pushNotification('Admin Only', 'Only the HSP Admin can delete orders.', 'status');
      return;
    }
    try {
      await deleteDoc(doc(db, 'orders', orderId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
      return;
    }
    pastOrdersMapRef.current.delete(orderId);
    hydratedWaOrdersRef.current.delete(orderId);
    Object.keys(activeOrdersBucketRef.current).forEach((bucketKey) => {
      activeOrdersBucketRef.current[bucketKey] = (
        activeOrdersBucketRef.current[bucketKey] || []
      ).filter((o) => o.id !== orderId);
    });
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    pushNotification('Order Deleted', 'Order has been permanently removed by HSP Admin.', 'status');
  };

  // STRICTLY ADMIN-ONLY: Pre-Launch Clean Slate — Clear All Previous Order History (Delivered, Pending & Cancelled)
  const handleClearAllOrderHistory = async (): Promise<{ deletedOrdersCount: number }> => {
    if (!isOwner) {
      pushNotification('Admin Only', 'Only the HSP Admin can clear all order history.', 'status');
      return { deletedOrdersCount: 0 };
    }
    let deletedCount = 0;
    try {
      // Loop in batches until the orders collection is completely clean
      for (let pass = 0; pass < 20; pass += 1) {
        const snap = await getDocs(query(collection(db, 'orders'), limit(150)));
        if (snap.empty) break;
        await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, 'orders', d.id))));
        deletedCount += snap.docs.length;
        if (snap.docs.length < 150) break;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'orders');
    }

    activeOrdersBucketRef.current = {};
    pastOrdersMapRef.current = new Map();
    hydratedWaOrdersRef.current = new Map();
    pastOrdersCursorRef.current = null;
    setHasMorePastOrders(false);
    setOrders([]);
    setSelectedOrderId(null);
    pushNotification(
      'All Order History Cleared',
      `Deleted ${deletedCount} previous order record(s). HSP delivery is now 100% clean for launch!`,
      'status'
    );
    return { deletedOrdersCount: deletedCount };
  };

  // Mark Store Day-Closing Report Sent for Today (PKT)
  const handleMarkStoreClosingReportSent = async (restaurantId: string, dateKey: string) => {
    const nowIso = new Date().toISOString();
    setRestaurants((prev) =>
      prev.map((r) =>
        r.id === restaurantId
          ? { ...r, lastClosingReportDate: dateKey, lastClosingReportSentAt: nowIso }
          : r
      )
    );
    setDismissedClosingAlertIds((prev) => ({ ...prev, [restaurantId]: true }));
    if (isOwner) {
      await updateDoc(doc(db, 'restaurants', restaurantId), {
        lastClosingReportDate: dateKey,
        lastClosingReportSentAt: nowIso,
        updatedAt: nowIso,
      }).catch(() => {});
    }
  };

  // Salary Payment Save / Toggle Paid
  const handleSaveSalaryRecord = async (record: SalaryPayment) => {
    const cleaned = stripUndefined(record);
    setSalaryRecords((prev) => {
      const exists = prev.some((r) => r.id === cleaned.id);
      return exists ? prev.map((r) => (r.id === cleaned.id ? cleaned : r)) : [cleaned, ...prev];
    });
    if (isOwner) {
      const { id: _id, ...payload } = cleaned;
      try {
        await setDoc(doc(db, 'salaryRecords', cleaned.id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `salaryRecords/${cleaned.id}`);
      }
    }
    pushNotification(
      cleaned.status === 'paid' ? 'Salary Marked Paid' : 'Salary Updated',
      `${cleaned.targetName} · Net ${formatPkr(cleaned.netAmountPkr)} (${cleaned.status.toUpperCase()})`,
      'payment'
    );
  };

  // Business Owner Payout Save / Toggle Paid or Pending
  const handleSaveBusinessPayout = async (payout: BusinessPayout) => {
    const matchedBiz = restaurants.find((r) => r.id === payout.restaurantId);
    const cleaned = stripUndefined<BusinessPayout>({
      ...payout,
      ownerId: payout.ownerId || matchedBiz?.ownerId,
      ownerEmail: (payout.ownerEmail || matchedBiz?.ownerEmail)?.toLowerCase(),
    });
    setBusinessPayouts((prev) => {
      const exists = prev.some((r) => r.id === cleaned.id);
      return exists ? prev.map((r) => (r.id === cleaned.id ? cleaned : r)) : [cleaned, ...prev];
    });
    if (isOwner) {
      const { id: _id, ...payload } = cleaned;
      try {
        await setDoc(doc(db, 'businessPayouts', cleaned.id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `businessPayouts/${cleaned.id}`);
      }
    }
    pushNotification(
      cleaned.status === 'paid' ? 'Business Payout Marked Paid' : 'Business Payout Updated',
      `${cleaned.restaurantName} · Net ${formatPkr(cleaned.netPayablePkr)} (${cleaned.status.toUpperCase()})`,
      'payment'
    );
  };

  // End-of-Day Settlement + Immutable Archive in businessPayouts/{payoutId}/settlement_history + Ad Billing Reconciliation
  const handleRecordDailySettlement = async (
    payout: BusinessPayout,
    historyRecord: SettlementHistoryRecord,
    settledAdIds: string[]
  ) => {
    const matchedBiz = restaurants.find((r) => r.id === payout.restaurantId);
    const nowIso = new Date().toISOString();
    const safePayoutId = sanitizeFirestoreId(payout.id, 'pay');
    const safeHistoryId = sanitizeFirestoreId(historyRecord.id, 'hist');
    const cleanedPayout = stripUndefined<BusinessPayout>({
      ...payout,
      id: safePayoutId,
      ownerId: payout.ownerId || matchedBiz?.ownerId,
      ownerEmail: (payout.ownerEmail || matchedBiz?.ownerEmail)?.toLowerCase().slice(0, 150),
      paymentRef: clampText(payout.paymentRef, 80),
    });
    const cleanedHistory = stripUndefined<SettlementHistoryRecord>({
      ...historyRecord,
      id: safeHistoryId,
      payoutId: safePayoutId,
      ownerId: historyRecord.ownerId || cleanedPayout.ownerId,
      ownerEmail: (historyRecord.ownerEmail || cleanedPayout.ownerEmail)?.toLowerCase().slice(0, 160),
      paymentRef: clampText(historyRecord.paymentRef, 80),
      dateRangeLabel: historyRecord.dateRangeLabel.slice(0, 80),
    });

    setBusinessPayouts((prev) => {
      const exists = prev.some((r) => r.id === cleanedPayout.id);
      return exists
        ? prev.map((r) => (r.id === cleanedPayout.id ? cleanedPayout : r))
        : [cleanedPayout, ...prev];
    });
    setSettlementHistory((prev) => {
      const withoutDup = prev.filter((r) => r.id !== cleanedHistory.id);
      return [cleanedHistory, ...withoutDup];
    });
    if (settledAdIds.length > 0) {
      const settledSet = new Set(settledAdIds);
      setAdCampaigns((prev) =>
        prev.map((ad) =>
          settledSet.has(ad.id)
            ? {
                ...ad,
                billingStatus: 'deducted_from_payout',
                deductedInSettlementId: cleanedHistory.id,
                updatedAt: nowIso,
              }
            : ad
        )
      );
    }

    if (isOwner) {
      const { id: _pid, ...payoutPayload } = cleanedPayout;
      try {
        await setDoc(doc(db, 'businessPayouts', cleanedPayout.id), payoutPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `businessPayouts/${cleanedPayout.id}`);
      }
      const { id: _hid, ...historyPayload } = cleanedHistory;
      try {
        await setDoc(
          doc(db, 'businessPayouts', cleanedPayout.id, 'settlement_history', cleanedHistory.id),
          historyPayload
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `businessPayouts/${cleanedPayout.id}/settlement_history/${cleanedHistory.id}`
        );
      }
      if (settledAdIds.length > 0) {
        await Promise.all(
          settledAdIds.map(async (adId) => {
            try {
              await updateDoc(doc(db, 'adCampaigns', adId), {
                billingStatus: 'deducted_from_payout',
                deductedInSettlementId: cleanedHistory.id,
                updatedAt: nowIso,
              });
            } catch {
              // Seed ads may not exist in Firestore yet; local state is already updated
            }
          })
        );
      }
    }

    pushNotification(
      'Daily Settlement Archived',
      `${cleanedPayout.restaurantName} settled · Net ${formatPkr(cleanedPayout.netPayablePkr)}${
        cleanedHistory.adChargesDeductedPkr > 0
          ? ` (incl. -${formatPkr(cleanedHistory.adChargesDeductedPkr)} ads)`
          : ''
      }`,
      'payment'
    );
  };

  // Advertising Campaigns CRUD
  const handleCreateAdCampaign = async (campaign: AdCampaign) => {
    const nowIso = new Date().toISOString();
    const safeAdId = sanitizeFirestoreId(campaign.id, 'ad');
    const cleaned = stripUndefined<AdCampaign>({
      ...campaign,
      id: safeAdId,
      headline: (campaign.headline || 'Store Promotion').trim().slice(0, 120),
      tagline: clampText(campaign.tagline, 240),
      ctaLabel: clampText(campaign.ctaLabel, 40),
      paymentRef: clampText(campaign.paymentRef, 80),
      bannerImageUrl:
        campaign.bannerImageUrl && campaign.bannerImageUrl.length <= 120000
          ? campaign.bannerImageUrl
          : undefined,
      ownerId: isOwner ? campaign.ownerId || user?.uid || 'admin-ad' : user?.uid || campaign.ownerId,
      ownerEmail: (campaign.ownerEmail || user?.email)?.toLowerCase().slice(0, 160),
      createdAt: campaign.createdAt || nowIso,
      updatedAt: nowIso,
    });
    setAdCampaigns((prev) => [cleaned, ...prev.filter((c) => c.id !== cleaned.id)]);

    if (isVerifiedUser) {
      const { id: _id, ...payload } = cleaned;
      try {
        await setDoc(doc(db, 'adCampaigns', cleaned.id), stripUndefined(payload));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `adCampaigns/${cleaned.id}`);
      }
    }
    pushNotification(
      cleaned.status === 'active' ? 'Ad Campaign Published Live' : 'Ad Campaign Submitted',
      `${cleaned.restaurantName} · ${cleaned.headline} (${formatPkr(cleaned.totalChargePkr)})`,
      'status'
    );
  };

  const handleUpdateAdCampaign = async (adId: string, patch: Partial<AdCampaign>) => {
    const existing = adCampaigns.find((c) => c.id === adId);
    const nowIso = new Date().toISOString();
    const cleanedPatch = stripUndefined({
      ...patch,
      updatedAt: nowIso,
    });
    setAdCampaigns((prev) =>
      prev.map((c) => (c.id === adId ? { ...c, ...cleanedPatch } : c))
    );
    if (isOwner && existing) {
      const merged = stripUndefined<AdCampaign>({
        ...existing,
        ...cleanedPatch,
      });
      const { id: _id, ...payload } = merged;
      try {
        await setDoc(doc(db, 'adCampaigns', adId), stripUndefined(payload));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `adCampaigns/${adId}`);
      }
    }
    pushNotification(
      'Ad Campaign Updated',
      `${existing?.restaurantName || 'Campaign'} status updated to ${(
        patch.status || existing?.status || 'updated'
      ).replace(/_/g, ' ')}.`,
      'status'
    );
  };

  const handleDeleteAdCampaign = async (adId: string) => {
    const existing = adCampaigns.find((c) => c.id === adId);
    setAdCampaigns((prev) => prev.filter((c) => c.id !== adId));
    if (user && (isOwner || existing?.ownerId === user.uid)) {
      try {
        await deleteDoc(doc(db, 'adCampaigns', adId));
      } catch {
        // ignore if seed ad not present in Firestore
      }
    }
    pushNotification(
      'Ad Campaign Removed',
      `${existing?.headline || 'Promotion'} was removed.`,
      'status'
    );
  };

  const deliveryRates = useMemo(() => resolveDeliveryRates(appSettings), [appSettings]);
  const businessCategories = useMemo(
    () => resolveBusinessCategories(appSettings),
    [appSettings]
  );
  const cancellationPolicies = useMemo(
    () => resolveCancellationPolicies(appSettings),
    [appSettings]
  );

  // Strict schema-allowlisted sanitizer matching firestore.rules isValidAppSettings
  const sanitizeAppSettingsForFirestore = (raw: AppSettings): AppSettings => {
    const rawWa = (raw.whatsappNumber || DEFAULT_APP_SETTINGS.whatsappNumber || '').trim();
    const safeWhatsapp =
      rawWa.length >= 7 && rawWa.length <= 30
        ? rawWa
        : DEFAULT_APP_SETTINGS.whatsappNumber;

    const rawCategories = Array.isArray(raw.businessCategories)
      ? raw.businessCategories
          .map((c) => (typeof c === 'string' ? c.trim().slice(0, 60) : ''))
          .filter((c) => c.length >= 2)
      : [];
    const dedupedCategories: string[] = [];
    const seenCat = new Set<string>();
    for (const c of rawCategories) {
      const key = c.toLowerCase();
      if (!seenCat.has(key)) {
        seenCat.add(key);
        dedupedCategories.push(c);
      }
      if (dedupedCategories.length >= 40) break;
    }

    const safeDeletedIds = Array.isArray(raw.deletedBusinessIds)
      ? raw.deletedBusinessIds
          .filter((id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id))
          .slice(0, 200)
      : undefined;

    const clampNum = (v: unknown, min: number, max: number): number | undefined => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
      return Math.max(min, Math.min(max, v));
    };
    const clampStr = (v: unknown, max: number): string | undefined =>
      typeof v === 'string' ? v.slice(0, max) : undefined;
    const asBool = (v: unknown): boolean | undefined =>
      typeof v === 'boolean' ? v : undefined;

    return stripUndefined<AppSettings>({
      whatsappNumber: safeWhatsapp,
      welcomeTitle: clampStr(raw.welcomeTitle, 120),
      welcomeSubtitle: clampStr(raw.welcomeSubtitle, 240),
      deletedBusinessIds: safeDeletedIds,
      businessCategories: dedupedCategories.length > 0 ? dedupedCategories : undefined,
      customerBaseKm: clampNum(raw.customerBaseKm, 0.5, 50),
      customerBaseFeePkr: clampNum(raw.customerBaseFeePkr, 0, 50000),
      customerExtraPerKmPkr: clampNum(raw.customerExtraPerKmPkr, 0, 10000),
      riderBaseKm: clampNum(raw.riderBaseKm, 0.5, 50),
      riderBasePayPkr: clampNum(raw.riderBasePayPkr, 0, 50000),
      riderExtraPerKmPkr: clampNum(raw.riderExtraPerKmPkr, 0, 10000),
      customerFreeCancelBeforeAccept: asBool(raw.customerFreeCancelBeforeAccept),
      customerLateCancelFeePkr: clampNum(raw.customerLateCancelFeePkr, 0, 5000),
      customerRefundWindowHours: clampNum(raw.customerRefundWindowHours, 1, 168),
      customerPolicyRules: clampStr(raw.customerPolicyRules, 4000),
      businessResponseSlaMinutes: clampNum(raw.businessResponseSlaMinutes, 1, 60),
      businessMaxMonthlyCancellations: clampNum(raw.businessMaxMonthlyCancellations, 1, 50),
      businessCancelPenaltyPkr: clampNum(raw.businessCancelPenaltyPkr, 0, 10000),
      businessPolicyRules: clampStr(raw.businessPolicyRules, 4000),
      playAndroidPackageName: clampStr(raw.playAndroidPackageName, 120),
      playSha256Fingerprint: clampStr(raw.playSha256Fingerprint, 120),
      playDeveloperName: clampStr(raw.playDeveloperName, 100),
      playSupportEmail: clampStr(raw.playSupportEmail, 160),
      playProductionUrl: clampStr(raw.playProductionUrl, 300),
      maintenanceMode: asBool(raw.maintenanceMode),
      maintenanceMessage: clampStr(raw.maintenanceMessage, 400),
      announcementEnabled: asBool(raw.announcementEnabled),
      announcementText: clampStr(raw.announcementText, 300),
      acceptingOrders: asBool(raw.acceptingOrders),
      whatsappOrdersEnabled: asBool(raw.whatsappOrdersEnabled),
      businessRegistrationEnabled: asBool(raw.businessRegistrationEnabled),
      codEnabled: asBool(raw.codEnabled),
      jazzCashEnabled: asBool(raw.jazzCashEnabled),
      easyPaisaEnabled: asBool(raw.easyPaisaEnabled),
      cardEnabled: asBool(raw.cardEnabled),
      globalMinOrderPkr: clampNum(raw.globalMinOrderPkr, 0, 50000),
      platformCommissionPercent: clampNum(raw.platformCommissionPercent, 0, 50),
      legalEntityName: clampStr(raw.legalEntityName, 160),
      legalJurisdiction: clampStr(raw.legalJurisdiction, 120),
      legalBusinessAddress: clampStr(raw.legalBusinessAddress, 240),
      minimumAgeYears: clampNum(raw.minimumAgeYears, 13, 21),
      termsOfServiceRules: clampStr(raw.termsOfServiceRules, 6000),
      advertisingEnabled: asBool(raw.advertisingEnabled),
      adBannerDailyRatePkr: clampNum(raw.adBannerDailyRatePkr, 0, 100000),
      adTopStoreDailyRatePkr: clampNum(raw.adTopStoreDailyRatePkr, 0, 100000),
      adProductBoostDailyRatePkr: clampNum(raw.adProductBoostDailyRatePkr, 0, 100000),
      maxActiveBannerAds: clampNum(raw.maxActiveBannerAds, 1, 12),
      adPaymentJazzCashName: clampStr(raw.adPaymentJazzCashName, 100),
      adPaymentJazzCashNumber: clampStr(raw.adPaymentJazzCashNumber, 40),
      adPaymentEasyPaisaName: clampStr(raw.adPaymentEasyPaisaName, 100),
      adPaymentEasyPaisaNumber: clampStr(raw.adPaymentEasyPaisaNumber, 40),
      adPaymentBankName: clampStr(raw.adPaymentBankName, 100),
      adPaymentBankAccountTitle: clampStr(raw.adPaymentBankAccountTitle, 120),
      adPaymentBankAccountNumber: clampStr(raw.adPaymentBankAccountNumber, 80),
      adPaymentInstructions: clampStr(raw.adPaymentInstructions, 500),
      firstOrderFreeDeliveryEnabled: asBool(raw.firstOrderFreeDeliveryEnabled),
      firstOrderFreeDeliveryMinOrderPkr: clampNum(raw.firstOrderFreeDeliveryMinOrderPkr, 0, 50000),
      globalFreeDeliveryEnabled: asBool(raw.globalFreeDeliveryEnabled),
      globalFreeDeliveryMinOrderPkr: clampNum(raw.globalFreeDeliveryMinOrderPkr, 0, 50000),
      deliveryOfferBannerText: clampStr(raw.deliveryOfferBannerText, 200),
      updatedAt: new Date().toISOString(),
    });
  };

  // App Settings Save (WhatsApp, Welcome Banner, Delivery Rates & Business Categories)
  const handleUpdateAppSettings = async (nextSettings: Partial<AppSettings>) => {
    const cleaned = sanitizeAppSettingsForFirestore({
      ...appSettings,
      ...nextSettings,
      whatsappNumber:
        nextSettings.whatsappNumber ?? appSettings.whatsappNumber ?? DEFAULT_APP_SETTINGS.whatsappNumber,
      deletedBusinessIds: nextSettings.deletedBusinessIds ?? appSettings.deletedBusinessIds,
      businessCategories: nextSettings.businessCategories ?? appSettings.businessCategories,
      updatedAt: new Date().toISOString(),
    });
    setAppSettings(cleaned);
    try {
      window.localStorage.setItem('hsp_app_settings', JSON.stringify(cleaned));
      window.localStorage.setItem(APP_SETTINGS_FETCHED_AT_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }

    const categoriesChanged = Boolean(nextSettings.businessCategories);
    const activeAuthUser = auth.currentUser || user;
    const isAdminAuthenticated = Boolean(
      activeAuthUser && isOwnerEmail(activeAuthUser.email) && activeAuthUser.emailVerified
    );

    if (isOwner || isAdminAuthenticated) {
      try {
        await setDoc(doc(db, 'appSettings', 'public'), cleaned);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          (code === 'permission-denied' || msg.toLowerCase().includes('permission')) &&
          auth.currentUser
        ) {
          try {
            await auth.currentUser.getIdToken(true);
            await setDoc(doc(db, 'appSettings', 'public'), cleaned);
          } catch (retryErr) {
            handleFirestoreError(retryErr, OperationType.UPDATE, 'appSettings/public');
            return;
          }
        } else {
          handleFirestoreError(err, OperationType.UPDATE, 'appSettings/public');
          return;
        }
      }
      pushNotification(
        categoriesChanged ? 'Store Categories Saved' : 'App Settings Saved',
        categoriesChanged
          ? `Live store categories (${cleaned.businessCategories?.length || 0}) synced automatically to Firebase & all screens.`
          : 'Live configuration (delivery rates, business categories & support settings) saved to Firebase.',
        'status'
      );
    } else {
      pushNotification(
        categoriesChanged ? 'Saved Locally · HSP Admin Office Login Needed' : 'Saved Locally',
        'Sign in via HSP Admin Office Login to sync store categories permanently to Firebase for all users.',
        'status'
      );
    }
  };

  // Rename an existing business category across AppSettings and matching businesses
  const handleRenameBusinessCategory = async (oldName: string, newName: string) => {
    const cleanOld = oldName.trim();
    const cleanNew = newName.trim();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) return;
    const affected = restaurants.filter((r) => (r.businessType || 'Restaurant') === cleanOld);
    if (affected.length === 0) return;

    setRestaurants((prev) =>
      prev.map((r) =>
        (r.businessType || 'Restaurant') === cleanOld ? { ...r, businessType: cleanNew } : r
      )
    );

    if (isOwner) {
      await Promise.all(
        affected.map(async (r) => {
            try {
              await updateDoc(doc(db, 'restaurants', r.id), { businessType: cleanNew });
            } catch (err) {
              console.warn(`Category rename sync info (${r.id}):`, err);
            }
          })
      );
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const completedOrdersCount = orders.filter((o) => o.status === 'delivered').length;
  const customerRealOrdersCount = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    if (!user) return activeOrders.length;
    return activeOrders.filter((o) => o.customerId === user.uid).length;
  }, [orders, user]);
  const isCustomerFirstOrder = customerRealOrdersCount === 0;
  const loyaltyTier = getLoyaltyTier(completedOrdersCount);
  const customerProfileName =
    user?.displayName ||
    sessionGrant.customerEmail?.split('@')[0] ||
    user?.email?.split('@')[0] ||
    'Guest Customer';

  // Effective role & strictly scoped navigation tabs per verified session grant
  const effectiveRole: UserRoleMode = useMemo(() => {
    if (sessionGrant.role === 'admin' && !isOwner) return 'customer';
    if (sessionGrant.role === 'staff' && !sessionGrant.staffMember) return 'customer';
    return sessionGrant.role;
  }, [sessionGrant, isOwner]);

  // Active-session temporary suspension watchdog (checks live Firestore accessPass + local state across devices)
  const [sessionNowMs, setSessionNowMs] = useState<number>(() => Date.now());
  const [remotePassSuspension, setRemotePassSuspension] = useState<{
    passId: string;
    roleType: AccessPass['roleType'];
    label?: string;
    suspendedUntil?: string;
    suspensionReason?: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setSessionNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isOwner) {
      setRemotePassSuspension(null);
      return;
    }
    if (
      (effectiveRole !== 'rider' && effectiveRole !== 'business') ||
      !sessionGrant.loginId
    ) {
      setRemotePassSuspension(null);
      return;
    }
    const code = sessionGrant.loginId.trim().toUpperCase();
    let cancelled = false;

    const refreshPassSuspension = async () => {
      try {
        const snap = await getDoc(doc(db, 'accessPasses', code));
        if (cancelled) return;
        if (snap.exists()) {
          const pass = snap.data() as AccessPass;
          setRemotePassSuspension({
            passId: code,
            roleType: pass.roleType,
            label: pass.label,
            suspendedUntil: pass.suspendedUntil,
            suspensionReason: pass.suspensionReason,
          });
        } else {
          setRemotePassSuspension(null);
        }
      } catch {
        // Offline or unreadable — rely on local restaurants/riders state
      }
    };

    void refreshPassSuspension();
    const interval = window.setInterval(() => {
      void refreshPassSuspension();
    }, 45000);
    const handleFocus = () => {
      void refreshPassSuspension();
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isOwner, effectiveRole, sessionGrant.loginId]);

  const activeBusinessSuspension = useMemo(() => {
    if (isOwner || effectiveRole !== 'business') return null;
    const localStore = sessionGrant.businessId
      ? restaurants.find((r) => r.id === sessionGrant.businessId)
      : undefined;
    if (localStore && isAccountSuspended(localStore, sessionNowMs) && localStore.suspendedUntil) {
      return {
        accountName: localStore.name,
        loginId: localStore.businessLoginId || sessionGrant.loginId,
        suspendedUntil: localStore.suspendedUntil,
        suspensionReason: localStore.suspensionReason,
      };
    }
    if (
      remotePassSuspension &&
      remotePassSuspension.roleType === 'business' &&
      isAccountSuspended(remotePassSuspension, sessionNowMs) &&
      remotePassSuspension.suspendedUntil
    ) {
      return {
        accountName: remotePassSuspension.label || localStore?.name || 'Business Store',
        loginId: remotePassSuspension.passId || sessionGrant.loginId,
        suspendedUntil: remotePassSuspension.suspendedUntil,
        suspensionReason: remotePassSuspension.suspensionReason,
      };
    }
    return null;
  }, [isOwner, effectiveRole, sessionGrant.businessId, sessionGrant.loginId, restaurants, remotePassSuspension, sessionNowMs]);

  const activeRiderSuspension = useMemo(() => {
    if (isOwner || effectiveRole !== 'rider') return null;
    const localRider = sessionGrant.riderId
      ? riders.find((r) => r.id === sessionGrant.riderId)
      : undefined;
    if (localRider && isAccountSuspended(localRider, sessionNowMs) && localRider.suspendedUntil) {
      return {
        accountName: localRider.name,
        loginId: localRider.loginId || sessionGrant.loginId,
        suspendedUntil: localRider.suspendedUntil,
        suspensionReason: localRider.suspensionReason,
      };
    }
    if (
      remotePassSuspension &&
      remotePassSuspension.roleType === 'rider' &&
      isAccountSuspended(remotePassSuspension, sessionNowMs) &&
      remotePassSuspension.suspendedUntil
    ) {
      return {
        accountName: remotePassSuspension.label || localRider?.name || 'HSP Rider',
        loginId: remotePassSuspension.passId || sessionGrant.loginId,
        suspendedUntil: remotePassSuspension.suspendedUntil,
        suspensionReason: remotePassSuspension.suspensionReason,
      };
    }
    return null;
  }, [isOwner, effectiveRole, sessionGrant.riderId, sessionGrant.loginId, riders, remotePassSuspension, sessionNowMs]);

  // Step 2: Live unanswered store orders that must keep ringing every 15s for the Business Owner (even minimized)
  // Excludes WhatsApp custom orders because Admin confirms those directly, and pauses if Business ID is suspended
  const pendingBusinessBellOrders = useMemo(() => {
    if (effectiveRole !== 'business' && effectiveRole !== 'admin') return [];
    if (effectiveRole === 'business' && activeBusinessSuspension) return [];
    return orders.filter((o) => {
      if (o.status !== 'placed' || o.orderSource === 'whatsapp') {
        return false;
      }
      if (effectiveRole === 'business' && sessionGrant.businessId) {
        return o.restaurantId === sessionGrant.businessId;
      }
      return true;
    });
  }, [orders, effectiveRole, sessionGrant.businessId, activeBusinessSuspension]);

  // Seed any link-embedded WhatsApp order snapshot immediately on mount so links never open blank
  useEffect(() => {
    const hydrated = initialWaLink.hydratedOrder;
    if (!hydrated) return;
    hydratedWaOrdersRef.current.set(hydrated.id, hydrated);
    setOrders((prev) => (prev.some((o) => o.id === hydrated.id) ? prev : [hydrated, ...prev]));
  }, [initialWaLink]);

  // Direct Firestore lookup whenever a ?waOrder=<id> link is active and user is signed in
  useEffect(() => {
    if (!highlightedWaOrderId || !user) {
      setLoadingWaOrderLink(false);
      return;
    }
    let cancelled = false;
    setLoadingWaOrderLink(true);
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'orders', highlightedWaOrderId));
        if (cancelled) return;
        if (snap.exists()) {
          const loaded = { ...(snap.data() as Omit<Order, 'id'>), id: snap.id } as Order;
          hydratedWaOrdersRef.current.set(loaded.id, loaded);
          setOrders((prev) => [loaded, ...prev.filter((o) => o.id !== loaded.id)]);
        }
      } catch {
        // Non-owner or missing cloud doc — rely on link-embedded waData snapshot
      } finally {
        if (!cancelled) setLoadingWaOrderLink(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [highlightedWaOrderId, user]);

  // Auto-focus shared ?waOrder=<id> link directly into the dedicated WhatsApp Orders tab for Admin & Staff
  useEffect(() => {
    if (!highlightedWaOrderId) return;
    if (effectiveRole === 'admin' || effectiveRole === 'staff') {
      setActiveTab('dashboard');
      setRequestedDashSection('whatsapp');
    }
  }, [highlightedWaOrderId, effectiveRole]);

  const pendingWaOrdersCount = useMemo(
    () => orders.filter((o) => o.orderSource === 'whatsapp' && o.status === 'placed').length,
    [orders]
  );

  // Step 3: Business-accepted unassigned orders that must keep ringing every 15s for ALL Available Riders
  const pendingRiderBellOrders = useMemo(() => {
    if (effectiveRole !== 'rider' && effectiveRole !== 'admin' && effectiveRole !== 'staff') {
      return [];
    }
    if (effectiveRole === 'rider') {
      if (activeRiderSuspension) return [];
      if (sessionGrant.riderId) {
        const me = riders.find((r) => r.id === sessionGrant.riderId);
        if (me && (me.status === 'offline' || isAccountSuspended(me, sessionNowMs))) return [];
      }
    }
    return orders.filter(
      (o) => !o.riderId && (o.status === 'confirmed' || o.status === 'preparing')
    );
  }, [orders, riders, effectiveRole, sessionGrant.riderId, activeRiderSuspension, sessionNowMs]);

  const pendingBusinessKey = pendingBusinessBellOrders.map((o) => o.id).join(',');
  const pendingRiderKey = pendingRiderBellOrders.map((o) => o.id).join(',');

  // Step 2 Background-Resilient 15-Second Repeating Bell for Business Owners
  useEffect(() => {
    if (!pendingBusinessKey) {
      setBusinessBellCountdown(null);
      if (!pendingRiderKey) {
        document.title = DEFAULT_DOCUMENT_TITLE;
        setPwaAppBadge(0);
      }
      return;
    }

    const lead = pendingBusinessBellOrders[0];
    if (!lead) return;

    const ringBusinessNow = () => {
      playBusinessOrderBell(soundMuted);
      showSystemNotification({
        title: `New Order ${lead.orderCode} · ${lead.restaurantName}`,
        body: `${lead.customerName} placed ${lead.items.reduce((s, i) => s + i.quantity, 0)} item(s) (${formatPkr(lead.totalPkr)}). Open HSP delivery to Accept or Reject.`,
        tag: `hsp-biz-bell-${lead.id}`,
        renotify: true,
        requireInteraction: true,
      });
    };

    ringBusinessNow();
    setBusinessBellCountdown(15);
    setPwaAppBadge(pendingBusinessBellOrders.length);
    document.title = `(${pendingBusinessBellOrders.length}) NEW ORDER! — HSP delivery`;

    const stopBgInterval = startBackgroundRepeatingInterval(15000, () => {
      ringBusinessNow();
      setBusinessBellCountdown(15);
    });

    const countdownTick = window.setInterval(() => {
      setBusinessBellCountdown((prev) => (prev === null ? 15 : prev <= 1 ? 15 : prev - 1));
    }, 1000);

    return () => {
      stopBgInterval();
      window.clearInterval(countdownTick);
      setBusinessBellCountdown(null);
    };
  }, [pendingBusinessKey, pendingRiderKey, soundMuted]);

  // Step 3 Background-Resilient 15-Second Repeating Dispatch Bell for All Available Riders
  useEffect(() => {
    if (!pendingRiderKey) {
      setRiderBellCountdown(null);
      if (!pendingBusinessKey) {
        document.title = DEFAULT_DOCUMENT_TITLE;
        setPwaAppBadge(0);
      }
      return;
    }

    const lead = pendingRiderBellOrders[0];
    if (!lead) return;

    const ringRiderNow = () => {
      playRiderDispatchBell(soundMuted);
      showSystemNotification({
        title: `Rider Dispatch ${lead.orderCode} · ${lead.restaurantName}`,
        body: `Store accepted! Pickup at ${lead.restaurantName} (${lead.city}) · ${formatPkr(lead.totalPkr)}. Tap to accept first.`,
        tag: `hsp-rider-bell-${lead.id}`,
        renotify: true,
        requireInteraction: true,
      });
    };

    ringRiderNow();
    setRiderBellCountdown(15);
    setPwaAppBadge(pendingRiderBellOrders.length + pendingBusinessBellOrders.length);
    if (!pendingBusinessKey) {
      document.title = `(${pendingRiderBellOrders.length}) RIDER DISPATCH! — HSP delivery`;
    }

    const stopBgInterval = startBackgroundRepeatingInterval(15000, () => {
      ringRiderNow();
      setRiderBellCountdown(15);
    });

    const countdownTick = window.setInterval(() => {
      setRiderBellCountdown((prev) => (prev === null ? 15 : prev <= 1 ? 15 : prev - 1));
    }, 1000);

    return () => {
      stopBgInterval();
      window.clearInterval(countdownTick);
      setRiderBellCountdown(null);
    };
  }, [pendingRiderKey, pendingBusinessKey, soundMuted]);

  const visibleTabs = useMemo(() => {
    const allTabs: Array<{
      id: AppTab;
      label: string;
      mobileLabel: string;
      Icon: typeof ShoppingBag;
    }> = [
      { id: 'order', label: t.navOrder, mobileLabel: 'Shop', Icon: ShoppingBag },
      { id: 'track', label: t.navTrack, mobileLabel: 'Track', Icon: MapPin },
      { id: 'restaurant', label: t.navRestaurant, mobileLabel: 'Business', Icon: Store },
      { id: 'rider', label: t.navRider, mobileLabel: 'Rider', Icon: Bike },
      { id: 'dashboard', label: t.navDashboard, mobileLabel: 'Admin', Icon: BarChart3 },
    ];

    if (effectiveRole === 'customer') {
      return allTabs.filter((tab) => tab.id === 'order' || tab.id === 'track');
    }
    if (effectiveRole === 'rider') {
      return allTabs.filter((tab) => tab.id === 'rider' || tab.id === 'track');
    }
    if (effectiveRole === 'business') {
      return allTabs.filter((tab) => tab.id === 'restaurant' || tab.id === 'track');
    }
    if (effectiveRole === 'staff') {
      return allTabs.filter((tab) => tab.id === 'dashboard' || tab.id === 'track');
    }
    return allTabs;
  }, [effectiveRole, t.navOrder, t.navTrack, t.navRestaurant, t.navRider, t.navDashboard]);

  useEffect(() => {
    if (!visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleTabs[0].id);
    }
  }, [visibleTabs, activeTab]);

  const handleSelectRole = (grant: RoleSessionGrant) => {
    if (grant.role === 'admin' && !isOwner) {
      if (!user) {
        signInWithGoogle();
      } else {
        pushNotification(
          'HSP Admin Office Access Restricted',
          'Only authorized HSP Admin Office accounts can open the HSP Admin Office dashboard.',
          'status'
        );
      }
      return;
    }

    setOpenBusinessRegisterForm(false);
    setSessionGrant(grant);
    try {
      window.localStorage.setItem(GRANT_STORAGE_KEY, JSON.stringify(grant));
    } catch {
      // ignore
    }

    if (grant.role === 'customer') setActiveTab('order');
    if (grant.role === 'rider') setActiveTab('rider');
    if (grant.role === 'business') setActiveTab('restaurant');
    if (grant.role === 'staff') setActiveTab('dashboard');
    if (grant.role === 'admin') setActiveTab('dashboard');

    setRoleModalOpen(false);
    pushNotification(
      `${ROLE_LABELS[grant.role]} Mode Active`,
      grant.loginId
        ? `Signed in with HSP Admin Office ID: ${grant.loginId}`
        : `Workspace tailored for ${ROLE_LABELS[grant.role]}.`,
      'status'
    );
  };

  const isCustomerHomeView =
    effectiveRole === 'customer' &&
    activeTab === 'order' &&
    !(!isOwner && appSettings.maintenanceMode);
  const customerCartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const customerActiveOrdersCount = orders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;
  const activeCustomerNavTab: CustomerNavTab = customerAccountOpen
    ? 'account'
    : checkoutOpen
      ? 'cart'
      : customerNavFocus === 'search'
        ? 'search'
        : customerBusinessFilter === 'Grocery & Superstore' && activeTab === 'order'
          ? 'grocery'
          : 'home';

  return (
    <ErrorBoundary>
      <APIProvider apiKey={MAPS_API_KEY} language={language} region="PK">
        <AnimatePresence>
          {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
        </AnimatePresence>

        <div
          className={`min-h-screen flex flex-col ${
            isCustomerHomeView
              ? 'bg-white text-[#061229]'
              : 'bg-[#061229] text-white bg-[radial-gradient(ellipse_at_top_left,_rgba(0,168,204,0.16),_transparent_48%),radial-gradient(ellipse_at_top_right,_rgba(0,56,147,0.26),_transparent_52%)]'
          }`}
        >
          {/* Mandatory Demo Key Quota Banner */}
          {mapsQuotaExceeded && (
            <div className="bg-amber-950/90 border-b border-amber-500/40 text-amber-200 px-4 py-2.5 text-xs md:text-sm font-semibold text-center sticky top-0 z-50 shadow-sm">
              <span>
                Google Maps Platform quota reached. If you are the HSP Admin Office administrator, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold text-amber-300 hover:text-amber-200"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account.
              </span>
            </div>
          )}

          {/* Live Admin Announcement Banner */}
          {appSettings.announcementEnabled && appSettings.announcementText?.trim() && (
            <div className="bg-gradient-to-r from-[#003893] via-[#00A8CC] to-[#E2B743] text-white px-4 py-2 text-xs sm:text-sm font-extrabold text-center shadow-sm no-print">
              <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
                <BellRing className="w-3.5 h-3.5 shrink-0" />
                <span>{appSettings.announcementText.trim()}</span>
              </div>
            </div>
          )}

          {/* Flagship Royal Blue, Turquoise & Heritage Gold Top Navigation Bar (Hidden on Customer Home — integrated inside CustomerMarketplace header) */}
          {!isCustomerHomeView && (
          <header className="sticky top-0 z-30 bg-[#071530]/95 backdrop-blur-xl border-b border-[#00A8CC]/25 shadow-[0_10px_35px_rgba(3,10,24,0.75)] no-print">
            <div className="h-1 w-full bg-gradient-to-r from-[#003893] via-[#00A8CC] to-[#E2B743]" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 space-y-2.5">
              {/* Row 1: Brand (HSP delivery) + Scoped Role Menu + Always-on-top Download App & Sign In */}
              <div className="flex items-center justify-between gap-3">
                {/* Zone 1: Brand Logo & Wordmark */}
                <button
                  type="button"
                  onClick={() => handleSwitchTab(visibleTabs[0].id)}
                  className="inline-flex items-center gap-2.5 text-xl sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 font-display group"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#F9F9F6] p-0.5 border border-[#E2B743]/80 shadow-[0_0_16px_rgba(0,168,204,0.3)] flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform">
                    <img
                      src={HSP_APP_ICON_URL}
                      alt="HSP delivery logo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-[9px] object-contain"
                    />
                  </span>
                  <span>
                    HSP{' '}
                    <span className="bg-gradient-to-r from-[#1DC4E9] via-[#5CE1FA] to-[#E2B743] bg-clip-text text-transparent">
                      delivery
                    </span>
                  </span>
                </button>

                {/* Zone 2: Focused Role Navigation Menu (Hidden at top for Customer — moved down to bottom menu) */}
                {effectiveRole !== 'customer' && (
                  <nav className="hidden lg:flex items-center gap-1 bg-zinc-900/90 p-1 rounded-2xl border border-zinc-800">
                    {visibleTabs.map(({ id, label, Icon }) => {
                      const active = activeTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleSwitchTab(id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-display font-bold transition-all whitespace-nowrap shrink-0 ${
                            active
                              ? 'btn-shimmer bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-sm shadow-amber-500/25'
                              : 'text-zinc-300 hover:text-yellow-300 hover:bg-zinc-800/80'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </nav>
                )}

                {/* Zone 3: Always-on-top Install App & Account Sign In */}
                <div className="flex items-center gap-2 shrink-0">
                  {effectiveRole === 'customer' && (
                    <span className="hidden md:inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 mr-1">
                      <MapPin className="w-3.5 h-3.5 text-yellow-400" />
                      {selectedCity.name}
                    </span>
                  )}

                  {effectiveRole === 'customer' && (
                    <button
                      type="button"
                      onClick={() => setWalletModalOpen(true)}
                      title={`Your HSP Wallet Balance & Customer ID (${customerCode})`}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] rounded-xl bg-amber-400/15 border border-amber-400/45 text-amber-200 hover:bg-amber-400/25 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
                    >
                      <Wallet className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                      <span className="font-mono-tabular">
                        Rs. {Math.max(0, Math.round(customerWalletBalancePkr)).toLocaleString()}
                      </span>
                      <span className="hidden sm:inline text-[10px] font-mono text-emerald-300 border-l border-amber-400/35 pl-1.5">
                        {customerCode}
                      </span>
                    </button>
                  )}

                  {(isOwner || effectiveRole === 'staff') && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('dashboard');
                        setRequestedDashSection('whatsapp');
                        if (typeof window !== 'undefined') {
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                      title="Handle WhatsApp Orders"
                      aria-label="Open WhatsApp Orders Panel"
                      className={`relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 ${
                        activeTab === 'dashboard' && requestedDashSection === 'whatsapp'
                          ? 'bg-emerald-500 text-zinc-950 border-emerald-400 shadow-md shadow-emerald-500/25'
                          : 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300 hover:bg-emerald-500/25 hover:border-emerald-400'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">WhatsApp</span>
                      {pendingWaOrdersCount > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-400 text-zinc-950 text-[10px] font-black tabular-nums">
                          {pendingWaOrdersCount}
                        </span>
                      )}
                    </button>
                  )}

                  {effectiveRole !== 'customer' && effectiveRole !== 'admin' && (
                    <PWAInstallButton
                      onInstalledRolePrompt={() => {
                        setRolePromptReason('Select Your Account Role');
                        setRoleModalOpen(true);
                      }}
                    />
                  )}

                  {user ? (
                    <button
                      type="button"
                      onClick={() => {
                        void signOutUser().catch(() => {
                          pushNotification(
                            'Sign Out Notice',
                            'Could not complete sign out. Please try again.',
                            'status'
                          );
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[38px] rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400 transition-colors whitespace-nowrap shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5 text-yellow-400" />
                      <span className="hidden sm:inline">{t.signOut}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        void signInWithGoogle().catch((err: unknown) => {
                          const msg = err instanceof Error ? err.message : '';
                          if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
                            pushNotification(
                              'Sign-In Cancelled',
                              'Google sign-in popup was closed or blocked. Please allow popups and try again.',
                              'status'
                            );
                          }
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[38px] rounded-xl bg-zinc-900 border border-amber-500/45 text-amber-200 text-xs font-bold hover:border-yellow-400 hover:text-yellow-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5 text-yellow-400" />
                      <span>{t.signIn}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Global Search Bar + Install App on same line for Admin */}
              {effectiveRole === 'admin' && (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-yellow-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={globalSearchQuery}
                      onChange={(e) => {
                        setGlobalSearchQuery(e.target.value);
                        if (activeTab !== 'order') setActiveTab('order');
                      }}
                      placeholder={t.searchPlaceholder}
                      className="w-full min-h-[42px] pl-10 pr-10 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-zinc-900/95 border border-zinc-700/90 text-white placeholder:text-zinc-400 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/40 transition-all"
                    />
                    {globalSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setGlobalSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-yellow-300 p-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <PWAInstallButton
                    onInstalledRolePrompt={() => {
                      setRolePromptReason('Select Your Account Role');
                      setRoleModalOpen(true);
                    }}
                    className="min-h-[42px]"
                  />
                </div>
              )}
            </div>
          </header>
          )}

          {/* Automatic Store Day-Closing WhatsApp Report Queue Banner (Admin / Staff when delivery close time finishes) */}
          {(isOwner || effectiveRole === 'staff') && (() => {
            void closingClockTick;
            const pktNow = getPakistanNow();
            const dueStores = restaurants.filter(
              (r) =>
                r.approvalStatus !== 'rejected' &&
                !dismissedClosingAlertIds[r.id] &&
                r.lastClosingReportDate !== pktNow.dateKey &&
                isStoreDeliveryTimeFinished(r)
            );
            if (dueStores.length === 0) return null;
            const firstStore = dueStores[0];
            const pendingAds = getPendingPayoutDeductionAdsForStore(adCampaigns, firstStore.id);
            const adTotal = pendingAds.reduce((sum, a) => sum + a.totalChargePkr, 0);
            const summary = computeStoreDayClosingSummary(
              firstStore,
              orders,
              pktNow.dateKey,
              appSettings.platformCommissionPercent ?? 10,
              adTotal
            );
            const waMsg = buildStoreDayClosingWhatsAppMessage(
              summary,
              appSettings.whatsappNumber || '+92 300 0000000'
            );
            const waUrl = buildWhatsAppUrl(firstStore.ownerPhone, waMsg);
            return (
              <div className="bg-emerald-950/90 border-b border-emerald-400/45 px-4 py-2.5 no-print">
                <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-100">
                    <MessageCircle className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>
                      <strong className="text-amber-300">{firstStore.name}</strong> delivery time ({firstStore.deliveryCloseTime}) finished ·{' '}
                      <strong>{summary.totalOrdersCount} orders</strong> · Net{' '}
                      <strong className="text-emerald-300">{formatPkr(summary.netPayablePkr)}</strong>
                      {dueStores.length > 1 ? ` (+${dueStores.length - 1} more store${dueStores.length > 2 ? 's' : ''})` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void handleMarkStoreClosingReportSent(firstStore.id, pktNow.dateKey)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400 text-zinc-950 font-extrabold hover:bg-emerald-300"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send Closing Report on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedClosingAlertIds((prev) => ({ ...prev, [firstStore.id]: true }))
                      }
                      className="p-1.5 rounded-lg bg-white/10 text-emerald-200 hover:bg-white/20"
                      aria-label="Dismiss closing report alert"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Compact Workspace Utility Bar (Top only for non-Customer roles; moved down for Customer) */}
          {effectiveRole !== 'customer' && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="text-xs font-semibold text-zinc-400 flex flex-wrap items-center gap-2">
              <span className="text-yellow-400 font-bold inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {selectedCity.name}, Pakistan
              </span>
              <span aria-hidden="true" className="text-zinc-700">·</span>
              <span className="font-mono-tabular text-zinc-300">PKR (Rs.)</span>
              <span aria-hidden="true" className="text-zinc-700">·</span>
              <span className="inline-flex items-center gap-2">
                <span className="text-white font-bold truncate max-w-[180px]">
                  {customerProfileName}
                </span>
                {effectiveRole === 'admin' && (
                  <LoyaltyBadge tier={loyaltyTier} completedOrders={completedOrdersCount} />
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwner && (
                <div
                  role="group"
                  aria-label="HSP Admin Office Quick Role Switcher"
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-900 border border-amber-500/40"
                >
                  {(
                    [
                      { role: 'admin', label: 'Admin Office' },
                      { role: 'customer', label: 'Customer' },
                      { role: 'business', label: 'Business' },
                      { role: 'rider', label: 'Rider' },
                    ] as Array<{ role: UserRoleMode; label: string }>
                  ).map(({ role, label }) => {
                    const active = effectiveRole === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => handleSelectRole({ role, customerEmail: user?.email || undefined })}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-all whitespace-nowrap ${
                          active
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-sm'
                            : 'text-zinc-300 hover:text-yellow-300 hover:bg-zinc-800/80'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setRolePromptReason('Switch Account Role & Login ID');
                  setRoleModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/40 text-xs font-bold text-yellow-300 hover:border-yellow-400 hover:text-yellow-200 transition-colors whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5 text-yellow-400" />
                Role: {ROLE_LABELS[effectiveRole]}
                {sessionGrant.loginId ? ` (${sessionGrant.loginId})` : ''}
              </button>

              <button
                type="button"
                onClick={() => setLanguage((l) => (l === 'en' ? 'ur' : 'en'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:border-amber-400/50 hover:text-yellow-300 transition-colors whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-yellow-400" />
                {language === 'en' ? 'اردو' : 'English'}
              </button>

              <button
                type="button"
                onClick={() => setSoundMuted((m) => !m)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:border-amber-400/50 hover:text-yellow-300 transition-colors whitespace-nowrap"
                title="Toggle order received sound"
              >
                {soundMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className="hidden sm:inline">{soundMuted ? 'Muted' : 'Sound On'}</span>
              </button>

              <div ref={notificationsMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen((v) => !v);
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:border-amber-400/50 hover:text-yellow-300 transition-colors whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Alerts</span>
                  {unreadCount > 0 && (
                    <span className="font-mono-tabular font-bold text-yellow-400">
                      ({unreadCount})
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-[#0E0E14] border border-amber-500/35 rounded-2xl shadow-2xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/90">
                      <span className="text-xs font-bold text-white">Push Notifications</span>
                      <button
                        type="button"
                        onClick={() => playOrderReceivedSound(false)}
                        className="text-[11px] font-bold text-yellow-400 hover:underline"
                      >
                        Test Order Sound
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800">
                      {notifications.map((n) => (
                        <div key={n.id} className="p-3.5 space-y-0.5 hover:bg-zinc-900/50">
                          <p className="text-xs font-bold text-yellow-300">{n.title}</p>
                          <p className="text-xs font-medium text-zinc-300">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openPolicyModal('privacy')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-emerald-500/35 text-xs font-bold text-emerald-300 hover:border-emerald-400 hover:bg-emerald-500/10 transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Privacy Policy
              </button>

              <button
                type="button"
                onClick={() => setSupportOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-yellow-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
              >
                <Headphones className="w-3.5 h-3.5 text-yellow-400" />
                {t.supportChat}
              </button>
            </div>
          </div>
          )}

          {/* Live Maintenance / Ordering Paused Notice */}
          {(appSettings.maintenanceMode || appSettings.acceptingOrders === false) && (
            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-2 no-print">
              <div
                className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
                  appSettings.maintenanceMode
                    ? 'bg-rose-500/15 border-rose-500/45 text-rose-200'
                    : 'bg-amber-500/15 border-amber-500/45 text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {appSettings.maintenanceMode
                      ? appSettings.maintenanceMessage ||
                        'HSP delivery is currently undergoing scheduled maintenance. Please check back shortly.'
                      : 'New customer orders are temporarily paused by operations. Existing active orders continue normally.'}
                  </span>
                </div>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('dashboard')}
                    className="px-3 py-1 rounded-lg bg-zinc-950/80 border border-white/20 text-white text-[11px] font-extrabold hover:bg-zinc-900"
                  >
                    Manage in App Control
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Highly Visible Back-to-Menu Bar whenever user is on a secondary tab */}
          {visibleTabs.length > 1 && activeTab !== visibleTabs[0].id && (
            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-2 no-print">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#0E0E14] border border-amber-500/40 shadow-md">
                <button
                  type="button"
                  onClick={() => handleSwitchTab(visibleTabs[0].id)}
                  className="btn-shimmer group inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs sm:text-sm font-extrabold shadow-sm shadow-amber-500/25 hover:brightness-105"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.8] transition-transform duration-150 group-hover:-translate-x-1" />
                  <span>Back to {visibleTabs[0].label}</span>
                </button>
                <span className="text-xs font-bold text-zinc-400 truncate">
                  Current:{' '}
                  <span className="text-yellow-300 font-extrabold">
                    {visibleTabs.find((tItem) => tItem.id === activeTab)?.label || 'View'}
                  </span>
                </span>
              </div>
            </div>
          )}

          {/* Background Notification & 15s Repeating Bell Permission Bar (Top only for Operations/Partner roles; moved down for Customer) */}
          {effectiveRole !== 'customer' && notifPermission === 'default' && !dismissedNotifBanner && (
            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-2 no-print">
              <div className="px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-amber-200 font-semibold">
                  <BellRing className="w-4 h-4 text-yellow-400 shrink-0" />
                  <span>
                    Enable background alerts so order notifications &amp; 15-second repeating bells keep ringing even when the app is minimized.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleEnableBackgroundAlerts}
                    className="btn-shimmer px-3.5 py-1.5 min-h-[36px] rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 transition-all"
                  >
                    Enable Background Alerts
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissedNotifBanner(true)}
                    className="p-1.5 text-zinc-400 hover:text-white"
                    aria-label="Dismiss alert prompt"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Content Workspace (Code-Split via Suspense for fast load) */}
          <main
            className={
              isCustomerHomeView
                ? 'flex-1 w-full p-0'
                : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4'
            }
          >
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
            <Suspense
              fallback={
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-zinc-400">
                  <div className="w-8 h-8 rounded-full border-2 border-yellow-400 border-t-transparent animate-spin" />
                  <p className="text-xs font-semibold tracking-wide">Loading workspace...</p>
                </div>
              }
            >
              {activeTab === 'order' && !isOwner && appSettings.maintenanceMode ? (
                <div className="my-8 max-w-xl mx-auto p-6 sm:p-8 rounded-3xl bg-[#0E0E14] border border-rose-500/40 text-center space-y-4 shadow-2xl">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-300">
                    <AlertTriangle className="w-7 h-7" />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white">
                    Scheduled Maintenance in Progress
                  </h2>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    {appSettings.maintenanceMessage ||
                      'HSP delivery is currently undergoing scheduled maintenance. Ordering will resume shortly.'}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSupportOpen(true)}
                      className="px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-yellow-300 text-xs font-extrabold hover:bg-amber-500/25"
                    >
                      Contact Support
                    </button>
                    {!user && (
                      <button
                        type="button"
                        onClick={() => signInWithGoogle()}
                        className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400"
                      >
                        Admin Sign In
                      </button>
                    )}
                  </div>
                </div>
              ) : activeTab === 'order' && (
                <CustomerMarketplace
                  language={language}
                  selectedCity={selectedCity}
                  onSelectCity={setSelectedCity}
                  restaurants={restaurants}
                  menuItems={menuItems}
                  reviews={reviews}
                  orders={orders}
                  cartItems={cartItems}
                  cartRestaurantId={cartRestaurantId}
                  searchQuery={globalSearchQuery}
                  showWhatsAppButton={
                    effectiveRole === 'customer' && appSettings.whatsappOrdersEnabled !== false
                  }
                  whatsappNumber={appSettings.whatsappNumber}
                  onOpenWhatsAppOrder={() => setWhatsappOrderModalOpen(true)}
                  welcomeTitle={appSettings.welcomeTitle}
                  welcomeSubtitle={appSettings.welcomeSubtitle}
                  deliveryRates={deliveryRates}
                  businessCategories={businessCategories}
                  adCampaigns={adCampaigns}
                  advertisingEnabled={appSettings.advertisingEnabled !== false}
                  maxActiveBannerAds={appSettings.maxActiveBannerAds ?? 5}
                  onSearchQueryChange={setGlobalSearchQuery}
                  onAddToCart={handleAddToCart}
                  onOpenCheckout={() => setCheckoutOpen(true)}
                  onSubmitReview={handleSubmitReview}
                  onOpenRestaurantPortal={() => {
                    if (!isOwner && appSettings.businessRegistrationEnabled === false) {
                      pushNotification(
                        'Business Registration Paused',
                        'New business onboarding is currently paused by the administrator. Please contact support.',
                        'status'
                      );
                      return;
                    }
                    setOpenBusinessRegisterForm(true);
                    if (effectiveRole === 'customer') {
                      setSessionGrant({ role: 'business' });
                    }
                    setActiveTab('restaurant');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  customerName={customerProfileName}
                  loyaltyTier={loyaltyTier}
                  completedOrdersCount={completedOrdersCount}
                  isFirstOrder={isCustomerFirstOrder}
                  appSettings={appSettings}
                  onReorder={handleReorderPastOrder}
                  onTrackOrder={(orderId) => {
                    setSelectedOrderId(orderId);
                    setActiveTab('track');
                  }}
                  onLoadStoreReviews={handleLoadStoreReviews}
                  hasMorePastOrders={hasMorePastOrders}
                  loadingMorePastOrders={loadingMorePastOrders}
                  onLoadMorePastOrders={handleLoadMorePastOrders}
                  onInstalledRolePrompt={() => {
                    setRolePromptReason('App Installed · Select Your Account Role');
                    setRoleModalOpen(true);
                  }}
                  externalBusinessFilter={customerBusinessFilter}
                  onBusinessFilterChange={(f) => {
                    setCustomerBusinessFilter(f);
                    setCustomerNavFocus(f === 'Grocery & Superstore' ? 'grocery' : 'home');
                  }}
                  externalShowFavorites={customerShowFavorites}
                  onToggleFavoritesView={setCustomerShowFavorites}
                  externalResetSignal={customerResetSignal}
                  searchInputRef={customerSearchInputRef}
                  onFavoriteCountChange={setCustomerFavoriteCount}
                />
              )}

              {activeTab === 'track' && (
                <LiveTrackingView
                  orders={orders}
                  riders={riders}
                  selectedOrderId={selectedOrderId}
                  canAdvanceStatus={effectiveRole !== 'customer'}
                  showRiderPhoto={appSettings.showRiderPhotoToCustomers !== false}
                  cancellationPolicies={cancellationPolicies}
                  onSelectOrder={setSelectedOrderId}
                  onAdvanceOrderStatus={handleAdvanceOrderStatus}
                  onRateDriver={handleRateDriver}
                  onCancelOrder={handleCustomerCancelOrder}
                  onOpenPolicy={() => openPolicyModal('customer')}
                  onOpenSupport={() => setSupportOpen(true)}
                  onReorder={handleReorderPastOrder}
                />
              )}

              {activeTab === 'restaurant' && (
                activeBusinessSuspension ? (
                  <SuspendedAccountLockout
                    roleLabel="Business Owner"
                    accountName={activeBusinessSuspension.accountName}
                    loginId={activeBusinessSuspension.loginId}
                    suspendedUntil={activeBusinessSuspension.suspendedUntil}
                    suspensionReason={activeBusinessSuspension.suspensionReason}
                    onAutoUnlocked={() => {
                      setSessionNowMs(Date.now());
                      setRemotePassSuspension(null);
                    }}
                    onSwitchToCustomer={() => {
                      setSessionGrant({ role: 'customer' });
                      setActiveTab('order');
                    }}
                    onSignOut={() => {
                      setSessionGrant({ role: 'customer' });
                      setActiveTab('order');
                      void signOutUser().catch(() => {});
                    }}
                  />
                ) : (
                  <RestaurantPortal
                    restaurants={restaurants}
                    menuItems={menuItems}
                    orders={orders}
                    riders={riders}
                    businessPayouts={businessPayouts}
                    settlementHistory={settlementHistory}
                    adCampaigns={adCampaigns}
                    appSettings={appSettings}
                    businessCategories={businessCategories}
                    cancellationPolicies={cancellationPolicies}
                    onOpenPolicy={() => openPolicyModal('business')}
                    isAdmin={isOwner}
                    isGoogleSignedIn={isVerifiedUser}
                    onRequestGoogleSignIn={() => signInWithGoogle()}
                    lockedBusinessId={effectiveRole === 'business' ? sessionGrant.businessId : null}
                    activeStoreStaff={
                      effectiveRole === 'business' ? sessionGrant.storeStaffMember || null : null
                    }
                    platformCommissionPercent={appSettings.platformCommissionPercent ?? 10}
                    businessRegistrationEnabled={appSettings.businessRegistrationEnabled !== false}
                    defaultOpenRegisterForm={openBusinessRegisterForm}
                    soundMuted={soundMuted}
                    businessBellCountdown={businessBellCountdown}
                    onToggleMute={() => setSoundMuted((m) => !m)}
                    onAcceptOrderByBusiness={handleBusinessAcceptOrder}
                    onRejectOrderByBusiness={handleBusinessRejectOrder}
                    onUpdateOrderStatus={handleUpdateOrderStatus}
                    onVerifyRiderCardForOrder={handleVerifyRiderCardForOrder}
                    onAddMenuItem={handleAddMenuItem}
                    onUpdateMenuItem={handleUpdateMenuItem}
                    onAddRestaurant={handleAddRestaurant}
                    onUpdateBusinessDetails={handleUpdateBusinessDetails}
                    onCreateAdCampaign={handleCreateAdCampaign}
                    onCancelPendingAdCampaign={handleDeleteAdCampaign}
                    onNotify={(title, body) => pushNotification(title, body, 'status')}
                  />
                )
              )}

              {activeTab === 'rider' && (
                activeRiderSuspension ? (
                  <SuspendedAccountLockout
                    roleLabel="Delivery Rider"
                    accountName={activeRiderSuspension.accountName}
                    loginId={activeRiderSuspension.loginId}
                    suspendedUntil={activeRiderSuspension.suspendedUntil}
                    suspensionReason={activeRiderSuspension.suspensionReason}
                    onAutoUnlocked={() => {
                      setSessionNowMs(Date.now());
                      setRemotePassSuspension(null);
                    }}
                    onSwitchToCustomer={() => {
                      setSessionGrant({ role: 'customer' });
                      setActiveTab('order');
                    }}
                    onSignOut={() => {
                      setSessionGrant({ role: 'customer' });
                      setActiveTab('order');
                      void signOutUser().catch(() => {});
                    }}
                  />
                ) : (
                  <RiderNavigationView
                    orders={orders}
                    riders={riders}
                    restaurants={restaurants}
                    deliveryRates={deliveryRates}
                    selectedOrderId={selectedOrderId}
                    lockedRiderId={effectiveRole === 'rider' ? sessionGrant.riderId : null}
                    currentUserUid={user?.uid || null}
                    riderEmail={sessionGrant.customerEmail || user?.email || null}
                    riderLoginId={sessionGrant.loginId || null}
                    riderDisplayName={user?.displayName || null}
                    isGoogleSignedIn={isVerifiedUser}
                    onRequestGoogleSignIn={() => signInWithGoogle()}
                    riderBellCountdown={riderBellCountdown}
                    onAcceptOrder={handleAcceptOrderByRider}
                    onUpdateRiderLocation={handleUpdateRiderLocation}
                    onUpdateOrderDistance={handleUpdateOrderDistance}
                    onUpdateOrderStatus={handleUpdateOrderStatus}
                    onCompleteDeliveryWithProof={handleCompleteDeliveryWithProof}
                    onMarkPaidToOffice={handleMarkPaidToOffice}
                    onMarkWhatsAppAmountAlreadyPaid={handleMarkWhatsAppAmountAlreadyPaid}
                  />
                )
              )}

              {activeTab === 'dashboard' && (isOwner || effectiveRole === 'staff') && (
                <OperationsDashboard
                  orders={orders}
                  riders={riders}
                  restaurants={restaurants}
                  menuItems={menuItems}
                  staffMembers={staffMembers}
                  salaryRecords={salaryRecords}
                  businessPayouts={businessPayouts}
                  settlementHistory={settlementHistory}
                  adCampaigns={adCampaigns}
                  appSettings={appSettings}
                  isOwner={isOwner}
                  adminEmail={user?.email || undefined}
                  activeStaffMember={effectiveRole === 'staff' ? sessionGrant.staffMember : null}
                  highlightedWaOrderId={highlightedWaOrderId}
                  onClearHighlightedWaOrder={() => {
                    setHighlightedWaOrderId(null);
                    setWaLinkModalDismissed(true);
                    try {
                      const url = new URL(window.location.href);
                      url.searchParams.delete('waOrder');
                      url.searchParams.delete('waData');
                      window.history.replaceState({}, '', url.toString());
                    } catch {
                      // ignore history errors
                    }
                  }}
                  onConfirmWhatsAppOrder={handleConfirmWhatsAppOrder}
                  onRejectWhatsAppOrder={handleBusinessRejectOrder}
                  onUpdateOrderStatus={handleUpdateOrderStatus}
                  onMarkWhatsAppAmountAlreadyPaid={handleMarkWhatsAppAmountAlreadyPaid}
                  onImportWhatsAppOrderLink={handleImportWhatsAppOrderLink}
                  requestedSection={requestedDashSection}
                  onClearRequestedSection={() => setRequestedDashSection(null)}
                  onAddRider={handleAddRider}
                  onUpdateRiderApproval={handleUpdateRiderApproval}
                  onUpdateRiderStatus={handleUpdateRiderStatus}
                  onUpdateRiderCompensation={handleUpdateRiderCompensation}
                  onUpdateRiderDetails={handleUpdateRiderDetails}
                  onSuspendRider={handleSuspendRider}
                  onLiftRiderSuspension={handleLiftRiderSuspension}
                  onDeleteRider={handleDeleteRider}
                  onAssignRiderToOrder={handleAssignRiderToOrder}
                  onUpdateOrderRiderEarning={handleUpdateOrderRiderEarning}
                  onUpdateOrderPayment={handleUpdateOrderPayment}
                  onUpdateBusinessApproval={handleUpdateBusinessApproval}
                  onPublishAllStores={() => handlePublishAllStores(false)}
                  onAssignBusinessLoginId={handleAssignBusinessLoginId}
                  onSaveStoreStaffByAdmin={handleSaveStoreStaffByAdmin}
                  onRemoveStoreStaffByAdmin={handleRemoveStoreStaffByAdmin}
                  onUpdateBusinessDetails={handleUpdateBusinessDetails}
                  onSuspendBusiness={handleSuspendBusiness}
                  onLiftBusinessSuspension={handleLiftBusinessSuspension}
                  onDeleteBusiness={handleDeleteBusiness}
                  onUpdateMenuItem={handleUpdateMenuItem}
                  onAddStaffMember={handleAddStaffMember}
                  onUpdateStaffDetails={handleUpdateStaffDetails}
                  onUpdateStaffPermissions={handleUpdateStaffPermissions}
                  onToggleStaffActive={handleToggleStaffActive}
                  onDeleteStaffMember={handleDeleteStaffMember}
                  onSaveSalaryRecord={handleSaveSalaryRecord}
                  onSaveBusinessPayout={handleSaveBusinessPayout}
                  onRecordDailySettlement={handleRecordDailySettlement}
                  onCreateAdCampaign={handleCreateAdCampaign}
                  onUpdateAdCampaign={handleUpdateAdCampaign}
                  onDeleteAdCampaign={handleDeleteAdCampaign}
                  onUpdateAppSettings={handleUpdateAppSettings}
                  onRenameBusinessCategory={handleRenameBusinessCategory}
                  onOpenPolicyPreview={openPolicyModal}
                  deliveryProofs={deliveryProofs}
                  onLoadDeliveryProof={handleLoadDeliveryProof}
                  onOpenSupport={() => setSupportOpen(true)}
                  customerProfiles={allCustomerProfiles}
                  walletTransactions={walletTransactions}
                  supportMessages={supportMessages}
                  onCreditCustomerWallet={handleCreditCustomerWallet}
                  onDeleteOrder={isOwner ? handleDeleteOrder : undefined}
                  onClearAllOrderHistory={isOwner ? handleClearAllOrderHistory : undefined}
                  onMarkStoreClosingReportSent={handleMarkStoreClosingReportSent}
                />
              )}
            </Suspense>
            </motion.div>
          </main>

          {/* Legacy dark Customer Menu replaced by CustomerAccountSheet when effectiveRole === 'customer' */}
          {false && effectiveRole === 'customer' && (
            <section
              id="customer-bottom-menu"
              aria-label="Customer menu and settings"
              className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-6 no-print"
            >
              <div className="p-5 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-zinc-400 flex flex-wrap items-center gap-2">
                    <span className="text-yellow-400 font-bold inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {selectedCity.name}, Pakistan
                    </span>
                    <span aria-hidden="true" className="text-zinc-700">·</span>
                    <span className="text-white font-bold truncate max-w-[180px]">
                      {customerProfileName}
                    </span>
                    <LoyaltyBadge tier={loyaltyTier} completedOrders={completedOrdersCount} />
                  </div>

                  {isOwner && (
                    <div
                      role="group"
                      aria-label="HSP Admin Office Quick Role Switcher"
                      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-900 border border-amber-500/40"
                    >
                      {(
                        [
                          { role: 'admin', label: 'Admin Office' },
                          { role: 'customer', label: 'Customer' },
                          { role: 'business', label: 'Business' },
                          { role: 'rider', label: 'Rider' },
                        ] as Array<{ role: UserRoleMode; label: string }>
                      ).map(({ role, label }) => {
                        const active = effectiveRole === role;
                        return (
                          <button
                            key={role}
                            type="button"
                            onClick={() =>
                              handleSelectRole({ role, customerEmail: user?.email || undefined })
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-all whitespace-nowrap ${
                              active
                                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-sm'
                                : 'text-zinc-300 hover:text-yellow-300 hover:bg-zinc-800/80'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRolePromptReason('Switch Account Role & Login ID');
                      setRoleModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-amber-500/35 text-xs font-bold text-yellow-300 hover:border-yellow-400 transition-colors whitespace-nowrap"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-yellow-400" />
                    Role: {ROLE_LABELS[effectiveRole]}
                  </button>

                  <button
                    type="button"
                    onClick={() => setLanguage((l) => (l === 'en' ? 'ur' : 'en'))}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:border-amber-400/50 hover:text-yellow-300 transition-colors whitespace-nowrap"
                  >
                    <Globe className="w-3.5 h-3.5 text-yellow-400" />
                    {language === 'en' ? 'اردو' : 'English'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSoundMuted((m) => !m)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:border-amber-400/50 hover:text-yellow-300 transition-colors whitespace-nowrap"
                  >
                    {soundMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    <span>{soundMuted ? 'Muted' : 'Sound On'}</span>
                  </button>

                  <div ref={notificationsMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsOpen((v) => !v);
                        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:border-amber-400/50 hover:text-yellow-300 transition-colors whitespace-nowrap"
                    >
                      <Bell className="w-3.5 h-3.5 text-amber-400" />
                      <span>Alerts</span>
                      {unreadCount > 0 && (
                        <span className="font-mono-tabular font-bold text-yellow-400">
                          ({unreadCount})
                        </span>
                      )}
                    </button>

                    {notificationsOpen && (
                      <div className="absolute left-0 sm:right-0 sm:left-auto bottom-full mb-2 w-80 bg-[#0E0E14] border border-amber-500/35 rounded-2xl shadow-2xl z-40 overflow-hidden">
                        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/90">
                          <span className="text-xs font-bold text-white">Notifications</span>
                          <button
                            type="button"
                            onClick={() => playOrderReceivedSound(false)}
                            className="text-[11px] font-bold text-yellow-400 hover:underline"
                          >
                            Test Sound
                          </button>
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800">
                          {notifications.map((n) => (
                            <div key={n.id} className="p-3.5 space-y-0.5 hover:bg-zinc-900/50">
                              <p className="text-xs font-bold text-yellow-300">{n.title}</p>
                              <p className="text-xs font-medium text-zinc-300">{n.body}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {notifPermission === 'default' && !dismissedNotifBanner && (
                    <button
                      type="button"
                      onClick={handleEnableBackgroundAlerts}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/40 text-xs font-bold text-amber-200 hover:border-amber-400 whitespace-nowrap"
                    >
                      <BellRing className="w-3.5 h-3.5 text-yellow-400" />
                      Enable Order Alerts
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openPolicyModal('privacy')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-emerald-300 hover:border-emerald-400/50 transition-colors whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Privacy Policy
                  </button>

                  <button
                    type="button"
                    onClick={() => setSupportOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-yellow-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                  >
                    <Headphones className="w-3.5 h-3.5 text-yellow-400" />
                    {t.supportChat}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Direct App Download QR Code Section at End of App (hidden on Customer Home for clean mobile feed) */}
          {!isCustomerHomeView && (
            <QRDownloadFooter
              onOpenRoleSetup={() => {
                setRolePromptReason('Select Your Account Role & Login ID');
                setRoleModalOpen(true);
              }}
              onOpenPolicy={openPolicyModal}
            />
          )}

          {/* Customer Floating White Pill 5-Tab Navigation Bar + Account Slide-Up Sheet */}
          {effectiveRole === 'customer' && (
            <>
              <CustomerBottomNav
                activeTab={activeCustomerNavTab}
                cartCount={customerCartCount}
                onSelectHome={() => {
                  setCustomerAccountOpen(false);
                  setCustomerBusinessFilter('ALL');
                  setCustomerShowFavorites(false);
                  setCustomerNavFocus('home');
                  setGlobalSearchQuery('');
                  setCustomerResetSignal((n) => n + 1);
                  if (activeTab !== 'order') setActiveTab('order');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSelectGrocery={() => {
                  setCustomerAccountOpen(false);
                  setCustomerShowFavorites(false);
                  setCustomerBusinessFilter('Grocery & Superstore');
                  setCustomerNavFocus('grocery');
                  if (activeTab !== 'order') setActiveTab('order');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSelectSearch={() => {
                  setCustomerAccountOpen(false);
                  setCustomerNavFocus('search');
                  if (activeTab !== 'order') setActiveTab('order');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  window.setTimeout(() => {
                    customerSearchInputRef.current?.focus();
                  }, 180);
                }}
                onSelectCart={() => {
                  setCustomerAccountOpen(false);
                  setCheckoutOpen(true);
                }}
                onSelectAccount={() => {
                  setCustomerAccountOpen(true);
                }}
              />
              <CustomerAccountSheet
                open={customerAccountOpen}
                onClose={() => setCustomerAccountOpen(false)}
                customerName={customerProfileName}
                customerCode={customerCode}
                customerWalletBalancePkr={customerWalletBalancePkr}
                selectedCityName={selectedCity.name}
                loyaltyTier={loyaltyTier}
                completedOrdersCount={completedOrdersCount}
                favoritesCount={customerFavoriteCount}
                activeOrdersCount={customerActiveOrdersCount}
                language={language}
                soundMuted={soundMuted}
                notifications={notifications}
                unreadCount={unreadCount}
                notifPermission={notifPermission}
                dismissedNotifBanner={dismissedNotifBanner}
                isSignedIn={Boolean(user)}
                isOwner={isOwner}
                effectiveRole={effectiveRole}
                roleLabel={ROLE_LABELS[effectiveRole]}
                showWhatsAppOrder={appSettings.whatsappOrdersEnabled !== false}
                onOpenWallet={() => setWalletModalOpen(true)}
                onOpenTrack={() => setActiveTab('track')}
                onOpenHistory={() => {
                  if (activeTab !== 'order') setActiveTab('order');
                  window.setTimeout(() => {
                    document.getElementById('customer-order-history')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
                  }, 150);
                }}
                onOpenFavorites={() => {
                  setCustomerShowFavorites(true);
                  setCustomerBusinessFilter('ALL');
                  if (activeTab !== 'order') setActiveTab('order');
                  window.setTimeout(() => {
                    document.getElementById('customer-stores-section')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
                  }, 150);
                }}
                onOpenWhatsAppOrder={() => setWhatsappOrderModalOpen(true)}
                onToggleLanguage={() => setLanguage((l) => (l === 'en' ? 'ur' : 'en'))}
                onToggleSound={() => setSoundMuted((m) => !m)}
                onMarkNotificationsRead={() =>
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                }
                onTestSound={() => playOrderReceivedSound(false)}
                onEnableBackgroundAlerts={handleEnableBackgroundAlerts}
                onOpenRoleModal={() => {
                  setRolePromptReason('Switch Account Role & Login ID');
                  setRoleModalOpen(true);
                }}
                onSwitchOwnerRole={(role) =>
                  handleSelectRole({ role, customerEmail: user?.email || undefined })
                }
                onOpenBusinessPortal={() => {
                  if (!isOwner && appSettings.businessRegistrationEnabled === false) {
                    pushNotification(
                      'Business Registration Paused',
                      'New business onboarding is currently paused by the administrator. Please contact support.',
                      'status'
                    );
                    return;
                  }
                  setOpenBusinessRegisterForm(true);
                  setSessionGrant({ role: 'business' });
                  setActiveTab('restaurant');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenSupport={() => setSupportOpen(true)}
                onOpenPolicy={(tab) => openPolicyModal(tab)}
                onSignIn={() => {
                  void signInWithGoogle().catch((err: unknown) => {
                    const msg = err instanceof Error ? err.message : '';
                    if (
                      !msg.includes('popup-closed-by-user') &&
                      !msg.includes('cancelled-popup-request')
                    ) {
                      pushNotification(
                        'Sign-In Cancelled',
                        'Google sign-in popup was closed or blocked. Please allow popups and try again.',
                        'status'
                      );
                    }
                  });
                }}
                onSignOut={() => {
                  void signOutUser().catch(() => {
                    pushNotification(
                      'Sign Out Notice',
                      'Could not complete sign out. Please try again.',
                      'status'
                    );
                  });
                }}
                onInstalledRolePrompt={() => {
                  setRolePromptReason('Select Your Account Role');
                  setRoleModalOpen(true);
                }}
              />
            </>
          )}

          {/* Clean Black & Gold Fixed Bottom Tab Navigation (Partner / Staff / Admin Mobile & Tablet) */}
          <nav
            className={`${
              effectiveRole === 'customer' ? 'hidden' : 'lg:hidden'
            } fixed bottom-0 left-0 right-0 z-40 bg-[#0B0B10]/95 backdrop-blur-xl border-t border-amber-500/25 shadow-[0_-8px_25px_rgba(0,0,0,0.45)] pb-safe no-print`}
          >
            <div
              className={`max-w-3xl mx-auto grid h-16 items-center ${
                effectiveRole === 'customer'
                  ? 'grid-cols-3'
                  : visibleTabs.length === 2
                    ? 'grid-cols-2'
                    : visibleTabs.length === 3
                      ? 'grid-cols-3'
                      : visibleTabs.length === 4
                        ? 'grid-cols-4'
                        : 'grid-cols-5'
              }`}
            >
              {visibleTabs.map(({ id, mobileLabel, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSwitchTab(id)}
                    className={`relative flex flex-col items-center justify-center min-h-[48px] transition-colors ${
                      active ? 'text-yellow-400' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mobileBottomTabIndicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                      />
                    )}
                    <Icon
                      className={`w-5 h-5 transition-transform duration-150 ${
                        active ? 'scale-110' : 'scale-100'
                      }`}
                    />
                    <span className="text-[11px] font-display font-bold mt-1 truncate max-w-[72px]">
                      {mobileLabel}
                    </span>
                  </button>
                );
              })}

              {effectiveRole === 'customer' && (
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('customer-bottom-menu');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className="relative flex flex-col items-center justify-center min-h-[48px] text-zinc-400 hover:text-yellow-300 transition-colors"
                >
                  <Menu className="w-5 h-5" />
                  <span className="text-[11px] font-display font-bold mt-1">Menu</span>
                </button>
              )}
            </div>
          </nav>

          {/* Step 2: Urgent Repeating 15s Business Owner Incoming Order Overlay (Business / Admin Role) */}
          {pendingBusinessBellOrders.length > 0 &&
            (() => {
              const incomingOrder = pendingBusinessBellOrders[0];
              const itemCount = incomingOrder.items.reduce((s, i) => s + i.quantity, 0);
              const isRejectOpen = overlayRejectOrderId === incomingOrder.id;

              return (
                <div className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-[430px] z-50 bg-[#0E0E14] text-white p-5 rounded-2xl shadow-2xl border-2 border-yellow-400 space-y-3.5 no-print">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shrink-0 shadow-sm">
                        <BellRing className="w-5 h-5 stroke-[2.5] animate-bounce" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-yellow-400">
                          Business Alert · Ringing Every 15s
                          {businessBellCountdown !== null ? ` (${businessBellCountdown}s)` : ''}
                        </p>
                        <p className="text-sm font-extrabold text-white">
                          New Order {incomingOrder.orderCode} · {formatPkr(incomingOrder.totalPkr)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-[11px] font-bold text-amber-300 shrink-0">
                      {pendingBusinessBellOrders.length} waiting
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1 text-xs">
                    <p className="font-extrabold text-white">{incomingOrder.restaurantName}</p>
                    <p className="font-semibold text-zinc-300">
                      {incomingOrder.customerName} · {itemCount} {itemCount === 1 ? 'item' : 'items'} ·{' '}
                      {incomingOrder.paymentMethod}
                    </p>
                    <p className="text-zinc-400 truncate">
                      {incomingOrder.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </p>
                  </div>

                  {isRejectOpen ? (
                    <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/45 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-rose-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Rejection Reason (Required for Customer)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOverlayRejectOrderId(null);
                            setOverlayRejectReason('');
                            setOverlayRejectError('');
                          }}
                          className="text-zinc-400 hover:text-white p-1"
                          aria-label="Cancel reject"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REJECTION_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setOverlayRejectReason(preset);
                              setOverlayRejectError('');
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              overlayRejectReason === preset
                                ? 'bg-rose-500 text-white border-rose-300'
                                : 'bg-zinc-950 text-zinc-200 border-zinc-700 hover:border-rose-400'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        maxLength={280}
                        value={overlayRejectReason}
                        onChange={(e) => {
                          setOverlayRejectReason(e.target.value);
                          setOverlayRejectError('');
                        }}
                        placeholder="Write reason for customer..."
                        className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-zinc-950 border border-zinc-700 text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-400"
                      />
                      {overlayRejectError && (
                        <p className="text-[11px] font-bold text-rose-300">{overlayRejectError}</p>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const clean = overlayRejectReason.trim();
                          if (clean.length < 3) {
                            setOverlayRejectError('Please select or write a reason (at least 3 characters).');
                            return;
                          }
                          await handleBusinessRejectOrder(incomingOrder.id, clean);
                          setOverlayRejectOrderId(null);
                          setOverlayRejectReason('');
                          setOverlayRejectError('');
                        }}
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold transition-colors"
                      >
                        Confirm Reject &amp; Send Reason to Customer
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleBusinessAcceptOrder(incomingOrder.id)}
                        className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 inline-flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20"
                      >
                        <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                        Accept &amp; Alert Riders
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOverlayRejectOrderId(incomingOrder.id);
                          setOverlayRejectReason('');
                          setOverlayRejectError('');
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/45 text-rose-300 text-xs font-extrabold hover:bg-rose-500 hover:text-white transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

          {/* Step 3: Interactive 15s Repeating Rider Broadcast Notification (Only AFTER Business Accepts) */}
          {pendingBusinessBellOrders.length === 0 &&
            pendingRiderBellOrders.length > 0 &&
            (() => {
              const pendingOrder = pendingRiderBellOrders[0];
              if (!pendingOrder) return null;
              const pickupRest = restaurants.find((r) => r.id === pendingOrder.restaurantId);
              const availablePool = riders.filter((r) => r.status === 'available');
              const poolToShow = availablePool.length > 0 ? availablePool : riders;
              const chosenRider =
                (effectiveRole === 'rider' && sessionGrant.riderId
                  ? riders.find((r) => r.id === sessionGrant.riderId)
                  : undefined) ||
                poolToShow.find((r) => r.id === broadcastRiderId) ||
                poolToShow[0];
              const itemCount = pendingOrder.items.reduce((s, i) => s + i.quantity, 0);

              return (
                <div className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-[420px] z-50 bg-[#0E0E14] text-white p-5 rounded-2xl shadow-2xl border-2 border-amber-400/75 space-y-3.5 no-print">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shrink-0 shadow-sm">
                        <BellRing className="w-4 h-4 stroke-[2.5] animate-bounce" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-yellow-400">
                          Rider Dispatch · Ringing Every 15s
                          {riderBellCountdown !== null ? ` (${riderBellCountdown}s)` : ''} ·{' '}
                          {Math.max(1, availablePool.length)} Available Riders
                        </p>
                        <p className="text-sm font-bold text-white">
                          Store Accepted {pendingOrder.orderCode} ({itemCount}{' '}
                          {itemCount === 1 ? 'item' : 'items'}) · {formatPkr(pendingOrder.totalPkr)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5 text-xs">
                    <div className="flex items-start gap-2">
                      <Store className="w-3.5 h-3.5 text-yellow-400 shrink-0 mt-0.5" />
                      <p className="font-bold text-white">{pendingOrder.restaurantName}</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <p className="font-medium text-zinc-300">
                        Pickup: {pickupRest?.address || `${pendingOrder.restaurantName}, ${pendingOrder.city}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 pt-1">
                      <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                      Accept to notify customer &amp; store and unlock drop-off details
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    {!(effectiveRole === 'rider' && sessionGrant.riderId) && (
                      <select
                        value={chosenRider?.id || ''}
                        onChange={(e) => setBroadcastRiderId(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs font-semibold rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:outline-none focus:border-amber-400"
                      >
                        {poolToShow.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.city} · {r.vehiclePlate})
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => chosenRider && handleAcceptOrderByRider(pendingOrder.id, chosenRider)}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-md shadow-amber-500/20"
                    >
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      Accept Order
                    </button>
                  </div>
                </div>
              );
            })()}

          {/* Automated Push & Save Confirmation Notification Toast */}
          {activeToast && (() => {
            const titleLower = activeToast.title.toLowerCase();
            const isSuccessToast =
              titleLower.includes('saved') ||
              titleLower.includes('updated') ||
              titleLower.includes('published') ||
              titleLower.includes('approved') ||
              titleLower.includes('attached');
            const isWarningToast =
              titleLower.includes('restricted') ||
              titleLower.includes('required') ||
              titleLower.includes('needed') ||
              titleLower.includes('failed');

            return (
              <div
                key={activeToast.id}
                role="status"
                aria-live="polite"
                className={`toast-enter fixed top-20 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-[#0E0E14] text-white p-4 rounded-2xl shadow-2xl border flex items-start gap-3 no-print ${
                  isWarningToast
                    ? 'border-rose-500/55 shadow-rose-500/15'
                    : isSuccessToast
                      ? 'border-emerald-500/55 shadow-emerald-500/15'
                      : 'border-amber-500/45 shadow-amber-500/15'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isWarningToast
                      ? 'bg-gradient-to-br from-rose-500 to-rose-400'
                      : isSuccessToast
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-400'
                        : 'bg-gradient-to-br from-amber-500 to-yellow-400'
                  }`}
                >
                  {isWarningToast ? (
                    <AlertTriangle className="w-4 h-4 text-zinc-950" />
                  ) : isSuccessToast ? (
                    <CheckCircle2 className="w-4 h-4 text-zinc-950" />
                  ) : (
                    <Bell className="w-4 h-4 text-zinc-950" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p
                    className={`text-xs font-extrabold ${
                      isWarningToast
                        ? 'text-rose-300'
                        : isSuccessToast
                          ? 'text-emerald-300'
                          : 'text-yellow-300'
                    }`}
                  >
                    {activeToast.title}
                  </p>
                  <p className="text-xs font-medium text-zinc-300 leading-snug">
                    {activeToast.body}
                  </p>
                  {activeToast.actionLabel && activeToast.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        activeToast.onAction?.();
                        setActiveToast(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-[11px] font-extrabold hover:brightness-105 transition-all"
                    >
                      <MapPin className="w-3 h-3 stroke-[2.5]" />
                      {activeToast.actionLabel}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveToast(null)}
                  className="text-zinc-400 hover:text-yellow-300 p-1"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })()}

          {/* Checkout & Support Drawers (Lazy Mounted When Open) */}
          <Suspense fallback={null}>
            {checkoutOpen && (
              <CheckoutDrawer
                open={checkoutOpen}
                onClose={() => setCheckoutOpen(false)}
                restaurant={cartRestaurant}
                items={cartItems}
                cityConfig={selectedCity}
                defaultCustomerName={customerProfileName}
                loyaltyTier={loyaltyTier}
                completedOrdersCount={completedOrdersCount}
                isFirstOrder={isCustomerFirstOrder}
                deliveryRates={deliveryRates}
                cancellationPolicies={cancellationPolicies}
                appSettings={appSettings}
                savedAddresses={savedAddresses}
                defaultCustomerPhone={savedCustomerPhone}
                customerCode={customerCode}
                walletBalancePkr={customerWalletBalancePkr}
                onOpenPolicy={() => openPolicyModal('customer')}
                onUpdateQty={handleUpdateCartQty}
                onClearCart={handleClearCart}
                onPlaceOrder={handlePlaceOrder}
                isGoogleSignedIn={isVerifiedUser}
                onRequestGoogleSignIn={() => signInWithGoogle()}
              />
            )}

            {supportOpen && (
              <SupportChatDrawer
                open={supportOpen}
                onClose={() => setSupportOpen(false)}
                messages={supportMessages}
                activeOrderCode={orders[0]?.orderCode}
                customerCode={customerCode}
                customerName={customerProfileName}
                onSendMessage={handleSendSupportMessage}
              />
            )}

            <CustomerWalletModal
              isOpen={walletModalOpen}
              onClose={() => setWalletModalOpen(false)}
              customerCode={customerCode}
              customerName={customerProfileName}
              isSignedIn={Boolean(user)}
              walletBalancePkr={customerWalletBalancePkr}
              transactions={walletTransactions.filter((t) => !user || t.userId === user.uid)}
              onSignInRequest={() => {
                void signInWithGoogle().catch(() => {});
              }}
            />

            {whatsappOrderModalOpen && (
              <WhatsAppOrderModal
                open={whatsappOrderModalOpen}
                selectedCity={selectedCity}
                whatsappNumber={appSettings.whatsappNumber}
                defaultCustomerName={customerProfileName}
                deliveryRates={deliveryRates}
                cancellationPolicies={cancellationPolicies}
                onOpenPolicy={() => openPolicyModal('customer')}
                onClose={() => setWhatsappOrderModalOpen(false)}
                onSubmitWhatsAppOrder={handleCreateWhatsAppOrder}
                onTrackOrder={(orderId) => {
                  setSelectedOrderId(orderId);
                  setActiveTab('track');
                }}
              />
            )}
          </Suspense>

          {/* Order Cancellation & Platform Policies Modal (Customer, Business Owner, Privacy, Terms & Deletion) */}
          <CancellationPolicyModal
            open={policyModalOpen}
            initialTab={policyModalTab}
            policies={cancellationPolicies}
            whatsappNumber={appSettings.whatsappNumber}
            supportEmail={appSettings.playSupportEmail}
            appSettings={appSettings}
            signedInUserEmail={user?.email || null}
            onDeleteMyAccount={handleDeleteMyAccount}
            onClose={() => setPolicyModalOpen(false)}
          />

          {/* Role Selection / Login ID Onboarding Modal */}
          <RoleAccessModal
            open={roleModalOpen}
            currentRole={effectiveRole}
            isOwnerUser={isOwner}
            userEmail={user?.email || sessionGrant.customerEmail}
            riders={riders}
            restaurants={restaurants}
            staffMembers={staffMembers}
            welcomeTitle={appSettings.welcomeTitle}
            welcomeSubtitle={appSettings.welcomeSubtitle}
            reasonLabel={rolePromptReason}
            onSelectRole={handleSelectRole}
            onOpenBusinessRegister={() => {
              if (!isOwner && appSettings.businessRegistrationEnabled === false) {
                pushNotification(
                  'Business Registration Paused',
                  'New business onboarding is currently paused by the administrator. Please contact support.',
                  'status'
                );
                setRoleModalOpen(false);
                return;
              }
              setOpenBusinessRegisterForm(true);
              setSessionGrant({ role: 'business' });
              setActiveTab('restaurant');
              setRoleModalOpen(false);
            }}
            onOpenRiderRegister={() => {
              if (!isOwner && appSettings.riderSelfRegistrationEnabled === false) {
                pushNotification(
                  'Rider Registration Paused',
                  'Public Rider self-registration is currently paused by HSP Admin Office.',
                  'status'
                );
                return;
              }
              setRoleModalOpen(false);
              setRiderRegisterModalOpen(true);
            }}
            onRequestGoogleSignIn={() => signInWithGoogle()}
            onClose={() => setRoleModalOpen(false)}
          />

          {/* Rider Self-Registration & Admin Verification Modal (CNIC + Front/Back ID + Mandatory Rider Policy) */}
          <RiderRegistrationModal
            open={riderRegisterModalOpen}
            appSettings={appSettings}
            userEmail={user?.email || sessionGrant.customerEmail}
            isGoogleSignedIn={isVerifiedUser}
            onRequestGoogleSignIn={() => signInWithGoogle()}
            onOpenFullRiderPolicy={() => openPolicyModal('rider')}
            onSubmitApplication={handleApplyAsRider}
            onClose={() => setRiderRegisterModalOpen(false)}
          />

          {/* Instant Android / iOS App Install Screen (auto-opens on QR scan ?download=1) */}
          <InstantInstallModal
            onContinueToApp={(afterInstall) => {
              if (afterInstall) {
                setRolePromptReason('App Installed · Select Your Account Role');
                setRoleModalOpen(true);
                return;
              }
              let hasSavedGrant = false;
              try {
                hasSavedGrant = Boolean(window.localStorage.getItem(GRANT_STORAGE_KEY));
              } catch {
                hasSavedGrant = false;
              }
              if (!hasSavedGrant) {
                setRolePromptReason('Welcome to HSP delivery · Choose Your Role');
                setRoleModalOpen(true);
              }
            }}
          />

          {/* Instant WhatsApp Order Link Viewer (ensures ?waOrder= links never open blank) */}
          <WhatsAppOrderLinkModal
            open={
              Boolean(highlightedWaOrderId) &&
              !waLinkModalDismissed &&
              !(activeTab === 'dashboard' && (isOwner || effectiveRole === 'staff'))
            }
            orderId={highlightedWaOrderId}
            order={
              highlightedWaOrderId
                ? orders.find((o) => o.id === highlightedWaOrderId) ||
                  hydratedWaOrdersRef.current.get(highlightedWaOrderId) ||
                  null
                : null
            }
            loading={loadingWaOrderLink}
            canOpenAdminPanel={isOwner || effectiveRole === 'staff'}
            onOpenAdminPanel={() => {
              setActiveTab('dashboard');
              setRequestedDashSection('whatsapp');
            }}
            onOpenRoleSignIn={() => {
              setRolePromptReason('Sign in as Admin or Staff to handle this WhatsApp Order');
              setRoleModalOpen(true);
            }}
            onClose={() => {
              setWaLinkModalDismissed(true);
              setHighlightedWaOrderId(null);
              try {
                const url = new URL(window.location.href);
                url.searchParams.delete('waOrder');
                url.searchParams.delete('waData');
                window.history.replaceState({}, '', url.toString());
              } catch {
                // ignore history errors
              }
            }}
          />

          <OfflineIndicator />
        </div>
      </APIProvider>
    </ErrorBoundary>
  );
}
