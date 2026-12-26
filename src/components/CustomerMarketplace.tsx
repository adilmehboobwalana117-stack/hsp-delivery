import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Heart,
  History,
  MapPin,
  MessageCircle,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import {
  AdCampaign,
  AppSettings,
  BusinessType,
  CityConfig,
  Language,
  MenuItem,
  MenuItemVariety,
  Order,
  OrderItem,
  Restaurant,
  DeliveryRates,
  RestaurantReview,
} from '../types';
import {
  BUSINESS_TYPES,
  FOOD_IMAGES,
  PAKISTAN_CITIES,
  TRANSLATIONS,
  formatPkr,
} from '../data/pakistanData';
import { LoyaltyTierInfo } from '../utils/loyalty';
import { downloadOrderReceipt } from '../utils/exportPrint';
import { resolveDeliveryRates, resolveRestaurantDeliveryPricing } from '../utils/pricing';
import { getStoreScheduleStatus } from '../utils/storeHours';
import { isAdCampaignCurrentlyLive } from '../utils/advertising';
import { FoodImage } from './FoodImage';
import { isAccountSuspended } from '../utils/suspension';
import { usePrintManager } from '../context/PrintManagerContext';
import { PrintableOrderReceipt } from './PrintableDocuments';

const FAVORITES_STORAGE_KEY = 'hsp_favorite_stores';

const STUDIO_CATEGORY_IMAGES = {
  offers: '/src/assets/images/cat_offers_badge_1798296520276.jpg',
  grocery: '/src/assets/images/cat_grocery_basket_1798296520146.jpg',
  pharmacy: '/src/assets/images/cat_pharmacy_care_1798296518494.jpg',
  fastFood: '/src/assets/images/cat_fast_food_1798296522215.jpg',
  pizza: '/src/assets/images/cat_pizza_slice_1798296520692.jpg',
  bbq: '/src/assets/images/cat_bbq_platter_1798296522236.jpg',
};

interface CustomerMarketplaceProps {
  language: Language;
  selectedCity: CityConfig;
  onSelectCity: (city: CityConfig) => void;
  restaurants: Restaurant[];
  menuItems: MenuItem[];
  reviews: RestaurantReview[];
  orders: Order[];
  cartItems: OrderItem[];
  cartRestaurantId: string | null;
  customerName: string;
  loyaltyTier: LoyaltyTierInfo;
  completedOrdersCount: number;
  isFirstOrder?: boolean;
  appSettings?: AppSettings;
  searchQuery: string;
  showWhatsAppButton?: boolean;
  whatsappNumber?: string;
  welcomeTitle?: string;
  welcomeSubtitle?: string;
  deliveryRates?: DeliveryRates;
  businessCategories?: string[];
  adCampaigns?: AdCampaign[];
  advertisingEnabled?: boolean;
  maxActiveBannerAds?: number;
  onSearchQueryChange: (q: string) => void;
  onAddToCart: (restaurant: Restaurant, item: MenuItem, variety?: MenuItemVariety) => void;
  onOpenCheckout: () => void;
  onOpenRestaurantPortal: () => void;
  onSubmitReview: (restaurantId: string, rating: number, comment: string) => Promise<void>;
  onReorder: (order: Order) => void;
  onTrackOrder: (orderId: string) => void;
  onOpenWhatsAppOrder?: () => void;
  onLoadStoreReviews?: (restaurantId: string) => void;
  hasMorePastOrders?: boolean;
  loadingMorePastOrders?: boolean;
  onLoadMorePastOrders?: () => void;
  onInstalledRolePrompt?: () => void;
  // Optional hooks for floating 5-tab customer bottom navigation
  externalBusinessFilter?: 'ALL' | BusinessType;
  onBusinessFilterChange?: (filter: 'ALL' | BusinessType) => void;
  externalShowFavorites?: boolean;
  onToggleFavoritesView?: (show: boolean) => void;
  externalResetSignal?: number;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onFavoriteCountChange?: (count: number) => void;
}

interface DealCardModel {
  id: string;
  restaurant: Restaurant;
  menuItem?: MenuItem;
  headline: string;
  subline: string;
  imageUrl?: string;
  discountPercent?: number;
  compareAtPricePkr?: number;
  pricePkr?: number;
  tone: 'navy' | 'teal' | 'sapphire';
  source: 'discount' | 'ad';
}

interface HeaderSlide {
  id: string;
  eyebrow: string;
  title: string;
  ctaLabel: string;
  imageUrl?: string;
  onAction: () => void;
}

function getEndOfDayPktMs(nowMs: number): number {
  // PKT is UTC+5 year-round (no DST)
  const pktOffsetMs = 5 * 60 * 60 * 1000;
  const pktNow = new Date(nowMs + pktOffsetMs);
  const endPktUtc = Date.UTC(
    pktNow.getUTCFullYear(),
    pktNow.getUTCMonth(),
    pktNow.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return endPktUtc - pktOffsetMs;
}

function formatCountdownParts(remainingMs: number): {
  showHours: boolean;
  hours: string;
  minutes: string;
  seconds: string;
} {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    showHours: h > 0,
    hours: pad(h),
    minutes: pad(m),
    seconds: pad(s),
  };
}

function readFavoriteIds(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
  } catch {
    return [];
  }
}

function getStoreTypeImage(bType: string): { src: string; isBlendWhite: boolean } {
  const lower = bType.toLowerCase();
  if (lower.includes('grocery') || lower.includes('mart') || lower.includes('superstore')) {
    return { src: STUDIO_CATEGORY_IMAGES.grocery, isBlendWhite: true };
  }
  if (lower.includes('pharmacy') || lower.includes('medical') || lower.includes('health')) {
    return { src: STUDIO_CATEGORY_IMAGES.pharmacy, isBlendWhite: true };
  }
  if (lower.includes('bakery') || lower.includes('sweet')) {
    return { src: FOOD_IMAGES.bakerySweets, isBlendWhite: false };
  }
  if (lower.includes('electronic') || lower.includes('mobile')) {
    return { src: FOOD_IMAGES.electronicsHub, isBlendWhite: false };
  }
  if (lower.includes('restaurant') || lower.includes('food')) {
    return { src: FOOD_IMAGES.heroFeast, isBlendWhite: false };
  }
  if (lower.includes('general')) {
    return { src: STUDIO_CATEGORY_IMAGES.grocery, isBlendWhite: true };
  }
  return { src: FOOD_IMAGES.chickenKarahi, isBlendWhite: false };
}

function getShortStoreTypeLabel(bType: string): string {
  if (bType === 'Grocery & Superstore') return 'Grocery';
  if (bType === 'Pharmacy & Medical') return 'Pharmacy';
  if (bType === 'Bakery & Sweets') return 'Bakery';
  if (bType === 'Electronics & Mobile') return 'Electronics';
  if (bType === 'Fashion & Boutique') return 'Fashion';
  if (bType === 'General Store') return 'General';
  if (bType === 'Restaurant') return 'Food';
  return bType;
}

const FOOD_CRAVING_CATEGORIES = [
  { id: 'fast food', label: 'Fast Food', image: STUDIO_CATEGORY_IMAGES.fastFood, blendWhite: true },
  { id: 'bbq', label: 'BBQ', image: STUDIO_CATEGORY_IMAGES.bbq, blendWhite: true },
  { id: 'pizza', label: 'Pizza', image: STUDIO_CATEGORY_IMAGES.pizza, blendWhite: true },
  { id: 'biryani', label: 'Biryani', image: FOOD_IMAGES.sindhiBiryani, blendWhite: false },
  { id: 'karahi', label: 'Karahi', image: FOOD_IMAGES.chickenKarahi, blendWhite: false },
  { id: 'nihari', label: 'Nihari', image: FOOD_IMAGES.nihariNaan, blendWhite: false },
  { id: 'kebab', label: 'Kebab', image: FOOD_IMAGES.seekhKebab, blendWhite: false },
];

export function CustomerMarketplace({
  language,
  selectedCity,
  onSelectCity,
  restaurants,
  menuItems,
  reviews,
  orders,
  cartItems,
  cartRestaurantId,
  customerName: _customerName,
  loyaltyTier: _loyaltyTier,
  completedOrdersCount: _completedOrdersCount,
  isFirstOrder = false,
  appSettings,
  searchQuery,
  showWhatsAppButton = false,
  welcomeTitle = 'Welcome to HSP delivery',
  welcomeSubtitle = 'Fast local delivery for Food, Grocery, Pharmacy & Stores.',
  deliveryRates,
  businessCategories,
  adCampaigns = [],
  advertisingEnabled = true,
  maxActiveBannerAds = 5,
  onSearchQueryChange,
  onAddToCart,
  onOpenCheckout,
  onOpenRestaurantPortal,
  onSubmitReview,
  onReorder,
  onTrackOrder,
  onOpenWhatsAppOrder,
  onLoadStoreReviews,
  hasMorePastOrders = false,
  loadingMorePastOrders = false,
  onLoadMorePastOrders,
  externalBusinessFilter,
  onBusinessFilterChange,
  externalShowFavorites,
  onToggleFavoritesView,
  externalResetSignal,
  searchInputRef,
  onFavoriteCountChange,
}: CustomerMarketplaceProps) {
  const t = TRANSLATIONS[language];
  const rates = resolveDeliveryRates(deliveryRates);
  const activeBusinessCategories =
    businessCategories && businessCategories.length > 0 ? businessCategories : BUSINESS_TYPES;

  const [internalBusinessFilter, setInternalBusinessFilter] = useState<'ALL' | BusinessType>('ALL');
  const businessFilter = externalBusinessFilter ?? internalBusinessFilter;
  const setBusinessFilter = (next: 'ALL' | BusinessType) => {
    setInternalBusinessFilter(next);
    onBusinessFilterChange?.(next);
  };

  const [internalShowFavorites, setInternalShowFavorites] = useState(false);
  const showFavoritesOnly = externalShowFavorites ?? internalShowFavorites;
  const setShowFavoritesOnly = (next: boolean) => {
    setInternalShowFavorites(next);
    onToggleFavoritesView?.(next);
  };

  const [offersOnly, setOffersOnly] = useState(false);
  const [cravingFilter, setCravingFilter] = useState<string | null>(null);
  const [activeRestaurantId, setActiveRestaurantId] = useState<string | null>(null);
  const [storeSearchQuery, setStoreSearchQuery] = useState('');
  const [activeStoreCategory, setActiveStoreCategory] = useState<string>('ALL');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'delivered' | 'active'>('all');
  const [showPreviousOrders, setShowPreviousOrders] = useState(false);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [flashDismissed, setFlashDismissed] = useState(false);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readFavoriteIds() : []
  );

  const cityMenuRef = useRef<HTMLDivElement | null>(null);
  const localSearchRef = useRef<HTMLInputElement | null>(null);
  const resolvedSearchRef = searchInputRef || localSearchRef;

  const { openPrintJob } = usePrintManager();
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [selectedVarieties, setSelectedVarieties] = useState<Record<string, string>>({});
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [marketNowMs, setMarketNowMs] = useState<number>(() => Date.now());
  const [countdownNowMs, setCountdownNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setMarketNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    onFavoriteCountChange?.(favoriteIds.length);
  }, [favoriteIds.length, onFavoriteCountChange]);

  const toggleFavorite = (restaurantId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setFavoriteIds((prev) => {
      const next = prev.includes(restaurantId)
        ? prev.filter((id) => id !== restaurantId)
        : [...prev, restaurantId];
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!cityMenuOpen) return;
    const handleClickOutside = (ev: MouseEvent) => {
      if (cityMenuRef.current && !cityMenuRef.current.contains(ev.target as Node)) {
        setCityMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [cityMenuOpen]);

  // Reset store view and filters when Home tab is triggered externally
  useEffect(() => {
    if (!externalResetSignal) return;
    setActiveRestaurantId(null);
    setOffersOnly(false);
    setCravingFilter(null);
    setShowAllProducts(false);
    setStoreSearchQuery('');
    setActiveStoreCategory('ALL');
  }, [externalResetSignal]);

  useEffect(() => {
    setActiveRestaurantId(null);
    setShowAllProducts(false);
    setCityMenuOpen(false);
  }, [selectedCity.name]);

  useEffect(() => {
    setStoreSearchQuery('');
    setActiveStoreCategory('ALL');
    if (activeRestaurantId && onLoadStoreReviews) {
      onLoadStoreReviews(activeRestaurantId);
    }
  }, [activeRestaurantId, onLoadStoreReviews]);

  const approvedRestaurants = useMemo(
    () =>
      restaurants.filter(
        (r) =>
          (!r.approvalStatus || r.approvalStatus === 'approved') &&
          !isAccountSuspended(r, marketNowMs)
      ),
    [restaurants, marketNowMs]
  );

  const cityRestaurants = useMemo(
    () => approvedRestaurants.filter((r) => r.city === selectedCity.name),
    [approvedRestaurants, selectedCity.name]
  );

  const cityRestaurantMap = useMemo(
    () => new Map(cityRestaurants.map((r) => [r.id, r])),
    [cityRestaurants]
  );

  const activeRestaurant = useMemo(
    () => approvedRestaurants.find((r) => r.id === activeRestaurantId) || null,
    [approvedRestaurants, activeRestaurantId]
  );

  const liveCityAds = useMemo(() => {
    if (!advertisingEnabled) return [];
    return adCampaigns.filter(
      (c) =>
        isAdCampaignCurrentlyLive(c, marketNowMs) &&
        c.city.toLowerCase() === selectedCity.name.toLowerCase()
    );
  }, [adCampaigns, advertisingEnabled, selectedCity.name, marketNowMs]);

  const sponsoredTopStoreIds = useMemo(() => {
    const ids = new Set<string>();
    liveCityAds.forEach((c) => {
      if (c.placement === 'top_store' || c.placement === 'banner') {
        ids.add(c.restaurantId);
      }
    });
    return ids;
  }, [liveCityAds]);

  const boostedProductIds = useMemo(() => {
    const ids = new Set<string>();
    liveCityAds.forEach((c) => {
      if (c.placement === 'product_boost' && c.targetMenuItemId) {
        ids.add(c.targetMenuItemId);
      }
    });
    return ids;
  }, [liveCityAds]);

  // Real store discounts (strictly items where compareAtPricePkr > pricePkr)
  const discountedCityItems = useMemo(() => {
    return menuItems
      .filter((m) => {
        if (!m.available) return false;
        if (!cityRestaurantMap.has(m.restaurantId)) return false;
        return typeof m.compareAtPricePkr === 'number' && m.compareAtPricePkr > m.pricePkr;
      })
      .map((item) => {
        const rest = cityRestaurantMap.get(item.restaurantId)!;
        const compareAt = item.compareAtPricePkr!;
        const discountPercent = Math.round(((compareAt - item.pricePkr) / compareAt) * 100);
        return { item, rest, compareAt, discountPercent };
      })
      .sort((a, b) => b.discountPercent - a.discountPercent);
  }, [menuItems, cityRestaurantMap]);

  const storesWithDiscounts = useMemo(() => {
    const ids = new Set<string>();
    discountedCityItems.forEach(({ rest }) => ids.add(rest.id));
    liveCityAds.forEach((c) => ids.add(c.restaurantId));
    return ids;
  }, [discountedCityItems, liveCityAds]);

  // Real Deals Carousel (strictly genuine discounts + live ads)
  const realDealCards = useMemo<DealCardModel[]>(() => {
    const tones: Array<'navy' | 'teal' | 'sapphire'> = ['navy', 'teal', 'sapphire'];
    const cards: DealCardModel[] = [];

    discountedCityItems.slice(0, 10).forEach((entry, idx) => {
      cards.push({
        id: `disc-${entry.item.id}`,
        restaurant: entry.rest,
        menuItem: entry.item,
        headline: entry.item.name,
        subline: entry.rest.name,
        imageUrl: entry.item.imageUrl || entry.rest.coverImage,
        discountPercent: entry.discountPercent,
        compareAtPricePkr: entry.compareAt,
        pricePkr: entry.item.pricePkr,
        tone: tones[idx % tones.length],
        source: 'discount',
      });
    });

    liveCityAds.forEach((ad, idx) => {
      const rest = cityRestaurantMap.get(ad.restaurantId);
      if (!rest) return;
      const linkedItem = ad.targetMenuItemId
        ? menuItems.find((m) => m.id === ad.targetMenuItemId && m.available)
        : undefined;
      if (linkedItem && cards.some((c) => c.menuItem?.id === linkedItem.id)) {
        return;
      }
      const hasDiscount =
        linkedItem &&
        typeof linkedItem.compareAtPricePkr === 'number' &&
        linkedItem.compareAtPricePkr > linkedItem.pricePkr;
      cards.push({
        id: `ad-${ad.id}`,
        restaurant: rest,
        menuItem: linkedItem,
        headline: ad.headline || linkedItem?.name || rest.name,
        subline: rest.name,
        imageUrl: ad.bannerImageUrl || linkedItem?.imageUrl || rest.coverImage,
        discountPercent: hasDiscount
          ? Math.round(
              ((linkedItem!.compareAtPricePkr! - linkedItem!.pricePkr) /
                linkedItem!.compareAtPricePkr!) *
                100
            )
          : undefined,
        compareAtPricePkr: hasDiscount ? linkedItem!.compareAtPricePkr : undefined,
        pricePkr: linkedItem?.pricePkr,
        tone: tones[(cards.length + idx) % tones.length],
        source: 'ad',
      });
    });

    return cards.slice(0, 12);
  }, [discountedCityItems, liveCityAds, cityRestaurantMap, menuItems]);

  const maxFlashDiscountPercent = useMemo(() => {
    let maxPct = 0;
    discountedCityItems.forEach((d) => {
      if (d.discountPercent > maxPct) maxPct = d.discountPercent;
    });
    return maxPct;
  }, [discountedCityItems]);

  const flashTargetMs = useMemo(() => {
    const futureEnds = liveCityAds
      .map((ad) => (ad.endsAt ? new Date(ad.endsAt).getTime() : NaN))
      .filter((ts) => Number.isFinite(ts) && ts > marketNowMs)
      .sort((a, b) => a - b);
    if (futureEnds.length > 0) return futureEnds[0];
    return getEndOfDayPktMs(marketNowMs);
  }, [liveCityAds, marketNowMs]);

  const showFlashDealsBar = realDealCards.length > 0 && !flashDismissed;

  useEffect(() => {
    if (!showFlashDealsBar) return;
    setCountdownNowMs(Date.now());
    const id = window.setInterval(() => setCountdownNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [showFlashDealsBar]);

  const isCityComingSoon = Boolean(selectedCity.comingSoon);
  const hasilpurCity = PAKISTAN_CITIES.find((c) => c.id === 'Hasilpur') || PAKISTAN_CITIES[0];

  const hasFreeDeliveryPromo =
    !isCityComingSoon &&
    Boolean(
      (appSettings?.firstOrderFreeDeliveryEnabled && isFirstOrder) ||
        appSettings?.globalFreeDeliveryEnabled
    );

  const freeDeliveryPromoHeadline =
    appSettings?.deliveryOfferBannerText?.trim() ||
    (appSettings?.firstOrderFreeDeliveryEnabled && isFirstOrder
      ? `FREE delivery on your 1st order${
          (appSettings.firstOrderFreeDeliveryMinOrderPkr ?? 0) > 0
            ? ` (min. Rs. ${appSettings.firstOrderFreeDeliveryMinOrderPkr})`
            : ''
        }`
      : `FREE delivery on all orders${
          (appSettings?.globalFreeDeliveryMinOrderPkr ?? 0) > 0
            ? ` of Rs. ${appSettings?.globalFreeDeliveryMinOrderPkr}+`
            : ''
        }`);

  // Header Embedded Promo Carousel slides (strictly live ads or real HSP delivery hero)
  const headerSlides = useMemo<HeaderSlide[]>(() => {
    const slides: HeaderSlide[] = [];
    const liveBanners = liveCityAds
      .filter((c) => c.placement === 'banner')
      .slice(0, Math.max(1, maxActiveBannerAds));

    liveBanners.forEach((ad) => {
      const rest = cityRestaurantMap.get(ad.restaurantId);
      if (!rest) return;
      slides.push({
        id: `banner-${ad.id}`,
        eyebrow: `${rest.name} · Sponsored`,
        title: ad.headline || welcomeTitle,
        ctaLabel: ad.ctaLabel || 'Shop now',
        imageUrl: ad.bannerImageUrl || rest.coverImage,
        onAction: () => {
          setActiveRestaurantId(rest.id);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      });
    });

    if (hasFreeDeliveryPromo || slides.length === 0) {
      slides.push({
        id: 'hsp-delivery-hero',
        eyebrow: isCityComingSoon
          ? `${selectedCity.name} · Launching Soon`
          : hasFreeDeliveryPromo
            ? `${selectedCity.name} · Free Delivery Active`
            : `${selectedCity.name} · From Rs. ${rates.customerBaseFeePkr}`,
        title: isCityComingSoon
          ? `HSP delivery is live now in Hasilpur`
          : hasFreeDeliveryPromo
            ? freeDeliveryPromoHeadline
            : welcomeTitle,
        ctaLabel: isCityComingSoon
          ? 'Switch to Hasilpur'
          : showWhatsAppButton && onOpenWhatsAppOrder
            ? 'Order on WhatsApp'
            : 'Browse stores',
        imageUrl: FOOD_IMAGES.heroFeast,
        onAction: () => {
          if (isCityComingSoon) {
            onSelectCity(hasilpurCity);
          } else if (showWhatsAppButton && onOpenWhatsAppOrder) {
            onOpenWhatsAppOrder();
          } else {
            document.getElementById('customer-stores-section')?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          }
        },
      });
    }

    if (discountedCityItems.length > 0 && slides.length < 3) {
      const top = discountedCityItems[0];
      slides.push({
        id: `deal-slide-${top.item.id}`,
        eyebrow: `${top.rest.name} · Up to ${maxFlashDiscountPercent}% Off`,
        title: `Save on ${top.item.name} — now ${formatPkr(top.item.pricePkr)}`,
        ctaLabel: 'Shop offer',
        imageUrl: top.item.imageUrl || top.rest.coverImage,
        onAction: () => {
          setOffersOnly(true);
          document.getElementById('customer-deals-section')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        },
      });
    }

    return slides;
  }, [
    liveCityAds,
    maxActiveBannerAds,
    cityRestaurantMap,
    hasFreeDeliveryPromo,
    isCityComingSoon,
    selectedCity.name,
    rates.customerBaseFeePkr,
    freeDeliveryPromoHeadline,
    welcomeTitle,
    showWhatsAppButton,
    onOpenWhatsAppOrder,
    onSelectCity,
    hasilpurCity,
    discountedCityItems,
    maxFlashDiscountPercent,
  ]);

  useEffect(() => {
    if (carouselIndex >= headerSlides.length) {
      setCarouselIndex(0);
    }
  }, [headerSlides.length, carouselIndex]);

  useEffect(() => {
    if (headerSlides.length <= 1 || carouselPaused) return;
    const timer = window.setInterval(() => {
      setCarouselIndex((i) => (i + 1) % headerSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [headerSlides.length, carouselPaused]);

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const craving = cravingFilter?.toLowerCase() || '';
    return cityRestaurants
      .filter((r) => {
        const bType = r.businessType || 'Restaurant';
        if (businessFilter !== 'ALL' && bType !== businessFilter) return false;
        if (showFavoritesOnly && !favoriteIds.includes(r.id)) return false;
        if (offersOnly && !storesWithDiscounts.has(r.id)) return false;

        if (craving) {
          const matchesStore =
            r.cuisine.toLowerCase().includes(craving) ||
            r.name.toLowerCase().includes(craving) ||
            bType.toLowerCase().includes(craving);
          const matchesMenu = menuItems.some(
            (m) =>
              m.restaurantId === r.id &&
              m.available &&
              (m.name.toLowerCase().includes(craving) ||
                m.category.toLowerCase().includes(craving) ||
                (m.description || '').toLowerCase().includes(craving))
          );
          if (!matchesStore && !matchesMenu) return false;
        }

        if (!q) return true;
        const hasMatchingProduct = menuItems.some(
          (m) =>
            m.restaurantId === r.id &&
            (m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
        );
        return (
          r.name.toLowerCase().includes(q) ||
          bType.toLowerCase().includes(q) ||
          r.cuisine.toLowerCase().includes(q) ||
          r.address.toLowerCase().includes(q) ||
          hasMatchingProduct
        );
      })
      .sort((a, b) => {
        const aSponsored = sponsoredTopStoreIds.has(a.id) ? 1 : 0;
        const bSponsored = sponsoredTopStoreIds.has(b.id) ? 1 : 0;
        if (aSponsored !== bSponsored) return bSponsored - aSponsored;
        return b.rating - a.rating;
      });
  }, [
    cityRestaurants,
    menuItems,
    businessFilter,
    showFavoritesOnly,
    favoriteIds,
    offersOnly,
    storesWithDiscounts,
    cravingFilter,
    searchQuery,
    sponsoredTopStoreIds,
  ]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const craving = cravingFilter?.toLowerCase() || '';
    const storeMap = new Map(filteredRestaurants.map((r) => [r.id, r]));
    return menuItems
      .filter((m) => {
        if (!m.available) return false;
        const parent = storeMap.get(m.restaurantId);
        if (!parent) return false;
        if (
          offersOnly &&
          !(typeof m.compareAtPricePkr === 'number' && m.compareAtPricePkr > m.pricePkr)
        ) {
          return false;
        }
        if (craving) {
          const hit =
            m.name.toLowerCase().includes(craving) ||
            m.category.toLowerCase().includes(craving) ||
            (m.description || '').toLowerCase().includes(craving) ||
            parent.cuisine.toLowerCase().includes(craving);
          if (!hit) return false;
        }
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          (m.description || '').toLowerCase().includes(q) ||
          parent.name.toLowerCase().includes(q) ||
          (parent.businessType || '').toLowerCase().includes(q)
        );
      })
      .map((item) => ({ item, rest: storeMap.get(item.restaurantId)! }))
      .sort((a, b) => {
        const aBoost = boostedProductIds.has(a.item.id) ? 1 : 0;
        const bBoost = boostedProductIds.has(b.item.id) ? 1 : 0;
        if (aBoost !== bBoost) return bBoost - aBoost;
        const aOffer =
          typeof a.item.compareAtPricePkr === 'number' && a.item.compareAtPricePkr > a.item.pricePkr
            ? 1
            : 0;
        const bOffer =
          typeof b.item.compareAtPricePkr === 'number' && b.item.compareAtPricePkr > b.item.pricePkr
            ? 1
            : 0;
        if (aOffer !== bOffer) return bOffer - aOffer;
        return b.rest.rating - a.rest.rating;
      });
  }, [menuItems, filteredRestaurants, offersOnly, cravingFilter, searchQuery, boostedProductIds]);

  const activeMenu = useMemo(
    () =>
      menuItems
        .filter((m) => m.restaurantId === activeRestaurantId && m.available)
        .sort((a, b) => {
          const aBoost = boostedProductIds.has(a.id) ? 1 : 0;
          const bBoost = boostedProductIds.has(b.id) ? 1 : 0;
          return bBoost - aBoost;
        }),
    [menuItems, activeRestaurantId, boostedProductIds]
  );

  const storeCategories = useMemo(() => {
    const counts = new Map<string, number>();
    activeMenu.forEach((item) => {
      const cat = (item.category || '').trim() || 'General';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [activeMenu]);

  const filteredActiveMenu = useMemo(() => {
    const q = storeSearchQuery.trim().toLowerCase();
    return activeMenu.filter((item) => {
      const cat = (item.category || '').trim() || 'General';
      if (activeStoreCategory !== 'ALL' && cat !== activeStoreCategory) {
        return false;
      }
      if (!q) return true;
      const varietyMatch = (item.varieties || []).some((v) =>
        (v.label || '').toLowerCase().includes(q)
      );
      return (
        item.name.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        varietyMatch
      );
    });
  }, [activeMenu, activeStoreCategory, storeSearchQuery]);

  const activeReviews = useMemo(
    () => reviews.filter((rev) => rev.restaurantId === activeRestaurantId),
    [reviews, activeRestaurantId]
  );

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = cartItems.reduce((sum, i) => sum + i.pricePkr * i.quantity, 0);

  const handlePrintHistoryOrder = (order: Order) => {
    openPrintJob({
      title: `HSP-delivery-Receipt-${order.orderCode}`,
      subtitle: `Order Receipt · ${order.orderCode} (${order.restaurantName})`,
      category: 'receipt',
      defaultSize: '80mm',
      content: <PrintableOrderReceipt order={order} />,
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await onSubmitReview(activeRestaurant.id, reviewRating, reviewComment.trim());
      setReviewComment('');
      setReviewRating(5);
    } finally {
      setSubmittingReview(false);
    }
  };

  const clearAllFilters = () => {
    onSearchQueryChange('');
    setBusinessFilter('ALL');
    setCravingFilter(null);
    setOffersOnly(false);
    setShowFavoritesOnly(false);
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    businessFilter !== 'ALL' ||
    Boolean(cravingFilter) ||
    offersOnly ||
    showFavoritesOnly;

  // Unique recent orders for the compact Order Again strip
  const orderAgainList = useMemo(() => {
    const seen = new Set<string>();
    const list: Order[] = [];
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      if (seen.has(o.restaurantId)) continue;
      seen.add(o.restaurantId);
      list.push(o);
      if (list.length >= 6) break;
    }
    return list;
  }, [orders]);

  // ---------------------------------------------------------------------------
  // STORE / RESTAURANT DETAIL VIEW (Midnight Blue Sticky Bar + Clean White Body)
  // ---------------------------------------------------------------------------
  if (activeRestaurant) {
    const isFav = favoriteIds.includes(activeRestaurant.id);
    const sched = getStoreScheduleStatus(activeRestaurant);
    const restPricing = resolveRestaurantDeliveryPricing(activeRestaurant, rates);

    return (
      <div className="min-h-screen bg-white text-[#061229] pb-32">
        {/* Sticky Midnight Blue In-Store Bar: Back + Search + Cart + All Categories */}
        <div className="sticky top-0 z-30 bg-[#061229] text-white shadow-lg no-print">
          <div className="h-1 w-full bg-gradient-to-r from-[#003893] via-[#00A8CC] to-[#E2B743]" />
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-3 space-y-2.5">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveRestaurantId(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label="Back to stores"
                className="inline-flex items-center gap-1.5 px-3 min-h-[44px] min-w-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                <span className="hidden sm:inline">Back</span>
              </button>

              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={storeSearchQuery}
                  onChange={(e) => setStoreSearchQuery(e.target.value)}
                  placeholder={`Search in ${activeRestaurant.name}...`}
                  className="w-full min-h-[44px] pl-10 pr-9 py-2 text-xs sm:text-sm font-semibold rounded-full bg-white text-[#061229] placeholder:text-[#64748B] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#F2CA52]"
                />
                {storeSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setStoreSearchQuery('')}
                    aria-label="Clear store search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#061229] p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => toggleFavorite(activeRestaurant.id, e)}
                aria-label={isFav ? 'Remove from favorites' : 'Save store to favorites'}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Heart
                  className={`w-5 h-5 ${
                    isFav ? 'fill-[#F2CA52] text-[#F2CA52]' : 'text-white'
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={onOpenCheckout}
                aria-label={`Open cart with ${cartCount} items`}
                className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 min-h-[44px] rounded-full text-xs sm:text-sm font-extrabold transition-all shrink-0 cursor-pointer whitespace-nowrap ${
                  cartCount > 0
                    ? 'bg-[#F2CA52] text-[#061229] shadow-md hover:brightness-105'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <ShoppingBag className="w-4 h-4 stroke-[2.4]" />
                <span className="font-mono-tabular">
                  {cartCount > 0 ? `${cartCount} · ${formatPkr(cartTotal)}` : '0'}
                </span>
              </button>
            </div>

            {/* All Store Categories directly under the Search Bar */}
            {activeMenu.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-0.5 px-0.5">
                <button
                  type="button"
                  onClick={() => setActiveStoreCategory('ALL')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    activeStoreCategory === 'ALL'
                      ? 'bg-[#F2CA52] text-[#061229]'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <span>All</span>
                  <span className="font-mono-tabular opacity-80">{activeMenu.length}</span>
                </button>
                {storeCategories.map((cat) => {
                  const isActive = activeStoreCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setActiveStoreCategory(cat.name)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#F2CA52] text-[#061229]'
                          : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      <span>{cat.name}</span>
                      <span className="font-mono-tabular opacity-80">{cat.count}</span>
                    </button>
                  );
                })}
                {(activeStoreCategory !== 'ALL' || storeSearchQuery.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStoreCategory('ALL');
                      setStoreSearchQuery('');
                    }}
                    className="px-2.5 py-1.5 text-[11px] font-bold text-[#F2CA52] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8">
          {/* Store Hero Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white border border-[#E2E8F0] rounded-3xl overflow-hidden shadow-sm">
            <div className="lg:col-span-5 h-56 lg:h-auto min-h-[220px] bg-[#F1F5F9]">
              <FoodImage
                src={activeRestaurant.coverImage}
                alt={activeRestaurant.name}
                className="w-full h-full object-cover"
                priority
              />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[#007494] flex flex-wrap items-center gap-1.5">
                  <span>{activeRestaurant.businessType || 'Restaurant'}</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="text-[#475569]">{activeRestaurant.cuisine}</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="text-[#047857]">Cash on Delivery</span>
                </p>
                <div className="flex flex-wrap items-baseline gap-3">
                  <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#061229] tracking-tight">
                    {activeRestaurant.name}
                  </h1>
                  {activeRestaurant.urduName && (
                    <span className="font-urdu text-lg text-[#007494]">
                      {activeRestaurant.urduName}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-medium text-[#475569] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#007494] shrink-0" />
                  {activeRestaurant.address}, {activeRestaurant.city}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-4 border-t border-[#F1F5F9] text-xs sm:text-sm">
                <span className="inline-flex items-center gap-1 font-mono-tabular font-extrabold text-[#061229]">
                  <Star className="w-4 h-4 text-[#B45309] fill-[#F2CA52]" />
                  {activeRestaurant.rating.toFixed(1)}
                  <span className="text-[#64748B] font-semibold">
                    ({activeRestaurant.reviewCount + activeReviews.length})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#334155] font-semibold font-mono-tabular">
                  <Clock className="w-4 h-4 text-[#007494]" />
                  {activeRestaurant.deliveryTimeMin} min
                </span>
                {restPricing.freeDelivery ? (
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#047857]">
                    <Truck className="w-4 h-4" />
                    FREE Delivery
                    {restPricing.freeDeliveryMinOrderPkr > 0
                      ? ` on Rs. ${restPricing.freeDeliveryMinOrderPkr}+`
                      : ''}
                  </span>
                ) : (
                  <span className="font-semibold text-[#334155] font-mono-tabular">
                    Delivery from Rs. {restPricing.baseFeePkr}
                  </span>
                )}
              </div>

              {(sched.businessRange || sched.deliveryRange) && (
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#475569]">
                  {sched.businessRange && (
                    <span className="inline-flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-[#061229]" />
                      Shop: <span className="font-mono-tabular text-[#061229]">{sched.businessRange}</span>
                      <span
                        className={`font-extrabold ${
                          sched.isBusinessOpenNow ? 'text-[#047857]' : 'text-[#BE123C]'
                        }`}
                      >
                        · {sched.isBusinessOpenNow ? 'Open' : 'Closed'}
                      </span>
                    </span>
                  )}
                  {sched.deliveryRange && (
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#007494]" />
                      Delivery:{' '}
                      <span className="font-mono-tabular text-[#061229]">{sched.deliveryRange}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Store Products Grid */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-[#061229] tracking-tight">
                Menu &amp; Products
              </h2>
              <span className="text-xs font-mono-tabular font-bold text-[#64748B]">
                {filteredActiveMenu.length !== activeMenu.length
                  ? `${filteredActiveMenu.length} of ${activeMenu.length}`
                  : `${activeMenu.length} items`}
              </span>
            </div>

            {activeMenu.length === 0 ? (
              <div className="p-10 text-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-sm font-medium text-[#475569]">
                No products added yet for this store.
              </div>
            ) : filteredActiveMenu.length === 0 ? (
              <div className="p-10 text-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl space-y-3">
                <p className="text-sm font-bold text-[#061229]">
                  No products found matching your search or category.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveStoreCategory('ALL');
                    setStoreSearchQuery('');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-full bg-[#061229] text-[#F2CA52] text-xs font-extrabold cursor-pointer"
                >
                  Show All Products
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredActiveMenu.map((item) => {
                  const varieties = (item.varieties || []).filter(
                    (v) => v.label.trim() && v.pricePkr > 0
                  );
                  const hasVarieties = varieties.length > 0;
                  const chosenVariety = hasVarieties
                    ? varieties.find((v) => v.id === selectedVarieties[item.id]) || varieties[0]
                    : undefined;

                  const effectivePrice = chosenVariety ? chosenVariety.pricePkr : item.pricePkr;
                  const targetCartId = chosenVariety ? `${item.id}::${chosenVariety.id}` : item.id;
                  const activeVarQty =
                    cartRestaurantId === activeRestaurant.id
                      ? cartItems.find((c) => c.menuItemId === targetCartId)?.quantity || 0
                      : 0;
                  const totalItemInCart =
                    cartRestaurantId === activeRestaurant.id
                      ? cartItems
                          .filter(
                            (c) =>
                              c.menuItemId === item.id || c.menuItemId.startsWith(`${item.id}::`)
                          )
                          .reduce((s, c) => s + c.quantity, 0)
                      : 0;

                  const isBoostedItem = boostedProductIds.has(item.id);
                  const compareAtPrice =
                    !chosenVariety &&
                    typeof item.compareAtPricePkr === 'number' &&
                    item.compareAtPricePkr > effectivePrice
                      ? item.compareAtPricePkr
                      : null;
                  const discountPercent = compareAtPrice
                    ? Math.round(((compareAtPrice - effectivePrice) / compareAtPrice) * 100)
                    : 0;
                  const savingsPkr = compareAtPrice ? compareAtPrice - effectivePrice : 0;

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-[#E2E8F0] hover:border-[#061229]/30 rounded-2xl overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-all"
                    >
                      <div className="aspect-[4/3] bg-[#F1F5F9] overflow-hidden relative">
                        <FoodImage src={item.imageUrl} alt={item.name} />
                        {discountPercent > 0 && (
                          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#061229] text-[#F2CA52] text-[10px] font-extrabold font-mono-tabular shadow-sm">
                            {discountPercent}% OFF
                          </span>
                        )}
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold text-[#007494] uppercase tracking-wide flex items-center gap-1.5">
                            <span>{item.category}</span>
                            {isBoostedItem && (
                              <>
                                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                                <span className="text-[#B45309]">Sponsored</span>
                              </>
                            )}
                          </p>
                          <h3 className="text-base font-extrabold text-[#061229]">{item.name}</h3>
                          {item.description && (
                            <p className="text-xs font-medium text-[#475569] line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          )}

                          {hasVarieties && (
                            <div className="space-y-1.5 pt-2">
                              {varieties.map((v) => {
                                const isChosen = chosenVariety?.id === v.id;
                                const vQty =
                                  cartRestaurantId === activeRestaurant.id
                                    ? cartItems.find((c) => c.menuItemId === `${item.id}::${v.id}`)
                                        ?.quantity || 0
                                    : 0;
                                return (
                                  <div
                                    key={v.id}
                                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-colors ${
                                      isChosen
                                        ? 'bg-[#061229]/5 border-[#061229] text-[#061229]'
                                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedVarieties((prev) => ({
                                          ...prev,
                                          [item.id]: v.id,
                                        }))
                                      }
                                      className="flex-1 flex items-center justify-between gap-2 text-left font-bold cursor-pointer"
                                    >
                                      <span className="truncate">{v.label}</span>
                                      <span className="font-mono-tabular font-extrabold text-[#061229] shrink-0">
                                        {formatPkr(v.pricePkr)}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedVarieties((prev) => ({
                                          ...prev,
                                          [item.id]: v.id,
                                        }));
                                        onAddToCart(activeRestaurant, item, v);
                                      }}
                                      className="px-2.5 py-1 rounded-full bg-[#061229] text-[#F2CA52] text-[10px] font-extrabold shrink-0 inline-flex items-center gap-0.5 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3 stroke-[3]" />
                                      {vQty > 0 ? vQty : 'Add'}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9] gap-2">
                          <div>
                            <div className="flex items-baseline gap-2 flex-wrap">
                              <span className="text-base font-extrabold font-mono-tabular text-[#061229]">
                                {formatPkr(effectivePrice)}
                              </span>
                              {compareAtPrice && (
                                <span className="text-xs font-mono-tabular font-semibold text-[#64748B] line-through">
                                  {formatPkr(compareAtPrice)}
                                </span>
                              )}
                            </div>
                            {compareAtPrice && savingsPkr > 0 && (
                              <p className="text-[11px] font-bold text-[#047857] font-mono-tabular">
                                Save {formatPkr(savingsPkr)}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddToCart(activeRestaurant, item, chosenVariety)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-full bg-[#061229] hover:bg-[#0B1D40] text-[#F2CA52] text-xs font-extrabold transition-colors shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            {activeVarQty > 0
                              ? `Add (${activeVarQty})`
                              : totalItemInCart > 0
                                ? `Add (${totalItemInCart})`
                                : t.addToCart}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Store Reviews */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 border-t border-[#E2E8F0]">
            <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#061229]" />
                <h3 className="text-lg font-extrabold text-[#061229]">Rate &amp; Review Store</h3>
              </div>
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-2">Your Rating</label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-1.5 rounded-lg hover:bg-white transition-colors cursor-pointer"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= reviewRating
                              ? 'text-[#B45309] fill-[#F2CA52]'
                              : 'text-[#CBD5E1]'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-sm font-mono-tabular font-bold text-[#061229]">
                      {reviewRating}.0 / 5.0
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1.5">
                    Share your experience
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="How was product quality, packaging, and delivery speed?"
                    className="w-full px-3.5 py-2.5 text-sm font-medium rounded-xl bg-white border border-[#CBD5E1] text-[#061229] placeholder:text-[#64748B] focus:outline-none focus:border-[#061229]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full min-h-[46px] px-4 rounded-full bg-[#061229] hover:bg-[#0B1D40] text-[#F2CA52] text-sm font-extrabold disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submittingReview ? 'Posting Review...' : 'Submit Review'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="text-lg font-extrabold text-[#061229]">
                Customer Reviews ({activeReviews.length})
              </h3>
              {activeReviews.length === 0 ? (
                <div className="p-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-sm text-[#475569]">
                  Be the first to review {activeRestaurant.name}.
                </div>
              ) : (
                <div className="space-y-3">
                  {activeReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 bg-white border border-[#E2E8F0] rounded-2xl space-y-1.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-[#061229]">
                          {rev.customerName}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-extrabold text-[#061229]">
                          <Star className="w-3.5 h-3.5 text-[#B45309] fill-[#F2CA52]" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#334155] leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Floating Checkout Bar above bottom pill nav */}
        {cartCount > 0 && (
          <div className="fixed bottom-[86px] left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-40 no-print">
            <button
              type="button"
              onClick={onOpenCheckout}
              className="w-full px-5 py-3.5 min-h-[52px] rounded-full bg-[#061229] text-[#F2CA52] shadow-[0_12px_32px_rgba(6,18,41,0.3)] hover:bg-[#0B1D40] active:scale-[0.98] transition-all flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-sm font-extrabold">
                <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
                View Cart ({cartCount})
              </span>
              <span className="font-mono-tabular font-extrabold text-sm">
                {formatPkr(cartTotal)}
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // CUSTOMER HOME MARKETPLACE (Midnight Blue Header + Clean White Body)
  // ---------------------------------------------------------------------------
  const currentSlide = headerSlides[carouselIndex] || headerSlides[0];
  const countdownParts = formatCountdownParts(flashTargetMs - countdownNowMs);
  const displayedProducts = showAllProducts ? filteredProducts : filteredProducts.slice(0, 12);

  // Build Row 1 (Store Type Categories with studio-on-white photos)
  const storeTypeTiles: Array<{
    key: string;
    label: string;
    image?: string;
    blendWhite?: boolean;
    isOffers?: boolean;
    isFavorites?: boolean;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'offers',
      label: 'Offers',
      image: STUDIO_CATEGORY_IMAGES.offers,
      blendWhite: true,
      isOffers: true,
      active: offersOnly,
      onClick: () => {
        setOffersOnly((v) => !v);
        setShowFavoritesOnly(false);
      },
    },
    ...activeBusinessCategories.map((bType) => {
      const visual = getStoreTypeImage(bType);
      return {
        key: `bt-${bType}`,
        label: getShortStoreTypeLabel(bType),
        image: visual.src,
        blendWhite: visual.isBlendWhite,
        active: businessFilter === bType && !offersOnly && !showFavoritesOnly,
        onClick: () => {
          setOffersOnly(false);
          setShowFavoritesOnly(false);
          setBusinessFilter(businessFilter === bType ? 'ALL' : bType);
        },
      };
    }),
    {
      key: 'favorites',
      label: 'Saved',
      isFavorites: true,
      active: showFavoritesOnly,
      onClick: () => {
        setOffersOnly(false);
        setBusinessFilter('ALL');
        setShowFavoritesOnly(!showFavoritesOnly);
      },
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#061229] pb-32">
      {/* 1. ROYAL MIDNIGHT BLUE HEADER + SEARCH + EMBEDDED PROMO CAROUSEL */}
      <header className="relative bg-gradient-to-b from-[#061229] via-[#081734] to-[#0B1D40] text-white rounded-b-[28px] shadow-[0_12px_32px_rgba(6,18,41,0.18)] no-print">
        <div className="h-1 w-full bg-gradient-to-r from-[#003893] via-[#00A8CC] to-[#E2B743]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 pb-5 space-y-3.5">
          {/* Top Row: Location Dropdown + Favorites Heart */}
          <div className="flex items-center justify-between gap-3">
            <div ref={cityMenuRef} className="relative min-w-0">
              <button
                type="button"
                onClick={() => setCityMenuOpen((v) => !v)}
                aria-expanded={cityMenuOpen}
                aria-label={`Change delivery city, currently ${selectedCity.name}`}
                className="inline-flex items-center gap-1.5 min-h-[44px] pr-2 text-left text-white hover:text-[#F2CA52] transition-colors cursor-pointer max-w-full"
              >
                <MapPin className="w-4 h-4 text-[#F2CA52] shrink-0" />
                <span className="truncate">
                  <span className="block text-[10px] font-semibold text-white/70 leading-tight">
                    Delivering to
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm sm:text-base font-extrabold leading-tight">
                    {selectedCity.name}
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        cityMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </span>
              </button>

              {cityMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-64 bg-white text-[#061229] border border-[#E2E8F0] rounded-2xl shadow-2xl z-40 overflow-hidden py-1.5">
                  <p className="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                    Select Delivery City
                  </p>
                  <div className="max-h-64 overflow-y-auto">
                    {PAKISTAN_CITIES.map((city) => {
                      const isSelected = city.id === selectedCity.id;
                      return (
                        <button
                          key={city.id}
                          type="button"
                          onClick={() => {
                            onSelectCity(city);
                            setCityMenuOpen(false);
                          }}
                          className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#061229] text-[#F2CA52]'
                              : 'text-[#061229] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <span className="truncate">
                            {city.name}{' '}
                            {city.urduName && (
                              <span className="font-urdu opacity-75 ml-1">{city.urduName}</span>
                            )}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold shrink-0 ${
                              city.comingSoon
                                ? isSelected
                                  ? 'text-white/75'
                                  : 'text-[#64748B]'
                                : isSelected
                                  ? 'text-[#F2CA52]'
                                  : 'text-[#047857]'
                            }`}
                          >
                            {city.comingSoon ? 'Soon' : 'Live'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOffersOnly(false);
                setBusinessFilter('ALL');
                setShowFavoritesOnly(!showFavoritesOnly);
                document.getElementById('customer-stores-section')?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
              }}
              aria-label={`Favorite stores (${favoriteIds.length})`}
              className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                showFavoritesOnly
                  ? 'bg-[#F2CA52] text-[#061229]'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Heart
                className={`w-5 h-5 ${
                  showFavoritesOnly
                    ? 'fill-[#061229]'
                    : favoriteIds.length > 0
                      ? 'fill-[#F2CA52] text-[#F2CA52]'
                      : ''
                }`}
              />
              {favoriteIds.length > 0 && !showFavoritesOnly && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#F2CA52] text-[#061229] text-[10px] font-extrabold font-mono-tabular flex items-center justify-center">
                  {favoriteIds.length}
                </span>
              )}
            </button>
          </div>

          {/* Crisp White Pill Search Bar */}
          <div className="relative">
            <Search className="w-[18px] h-[18px] text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={resolvedSearchRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search shops, dishes & groceries"
              className="w-full min-h-[48px] pl-11 pr-10 py-2.5 text-sm font-semibold rounded-full bg-white text-[#061229] placeholder:text-[#64748B] shadow-[0_6px_18px_rgba(0,0,0,0.2)] focus:outline-none focus:ring-2 focus:ring-[#F2CA52]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#061229] p-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Embedded Promo Banner Carousel inside Header Block */}
          {currentSlide && (
            <div className="relative pt-1">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-[11px] font-bold text-[#F2CA52] truncate">
                    {currentSlide.eyebrow}
                  </p>
                  <h1 className="text-lg sm:text-2xl font-display font-extrabold text-white leading-snug tracking-tight line-clamp-2">
                    {currentSlide.title}
                  </h1>
                  <button
                    type="button"
                    onClick={currentSlide.onAction}
                    className="inline-flex items-center gap-1 pt-0.5 text-xs sm:text-sm font-extrabold text-white hover:text-[#F2CA52] transition-colors cursor-pointer"
                  >
                    <span>{currentSlide.ctaLabel}</span>
                    <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                  </button>
                </div>

                {currentSlide.imageUrl && (
                  <div className="w-[104px] h-[104px] sm:w-[132px] sm:h-[112px] rounded-2xl overflow-hidden bg-white/10 border border-white/15 shrink-0 shadow-lg">
                    <FoodImage
                      src={currentSlide.imageUrl}
                      alt={currentSlide.title}
                      className="w-full h-full object-cover"
                      priority
                    />
                  </div>
                )}
              </div>

              {headerSlides.length > 1 && (
                <div className="flex items-center justify-between pt-3">
                  <span className="w-8" aria-hidden="true" />
                  <div className="flex items-center gap-1.5">
                    {headerSlides.map((slide, idx) => {
                      const active = idx === carouselIndex;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setCarouselIndex(idx)}
                          aria-label={`Show banner ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            active ? 'w-6 bg-[#F2CA52]' : 'w-1.5 bg-white/40 hover:bg-white/70'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCarouselPaused((p) => !p)}
                    aria-label={carouselPaused ? 'Play banner carousel' : 'Pause banner carousel'}
                    className="w-8 h-8 rounded-full bg-white text-[#061229] flex items-center justify-center shadow-sm hover:bg-[#F2CA52] transition-colors cursor-pointer"
                  >
                    {carouselPaused ? (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 2. CLEAN WHITE MARKETPLACE BODY */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Category Row 1: Store Types & Offers (Isolated Studio Photos on White) */}
        <section aria-label="Store categories" className="no-print">
          <div className="flex items-start gap-3 sm:gap-5 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            {storeTypeTiles.map((tile) => (
              <button
                key={tile.key}
                type="button"
                onClick={tile.onClick}
                className="group flex flex-col items-center gap-1.5 w-[72px] sm:w-[84px] shrink-0 cursor-pointer"
              >
                <span
                  className={`w-[64px] h-[64px] sm:w-[74px] sm:h-[74px] rounded-2xl bg-white flex items-center justify-center overflow-hidden transition-all border-2 ${
                    tile.active
                      ? 'border-[#061229] shadow-md scale-[1.03]'
                      : 'border-transparent group-hover:border-[#E2E8F0]'
                  }`}
                >
                  {tile.isFavorites ? (
                    <span className="w-full h-full rounded-2xl bg-[#FFF1F2] flex items-center justify-center">
                      <Heart
                        className={`w-7 h-7 ${
                          tile.active || favoriteIds.length > 0
                            ? 'fill-[#BE123C] text-[#BE123C]'
                            : 'text-[#BE123C]'
                        }`}
                      />
                    </span>
                  ) : (
                    <img
                      src={tile.image}
                      alt={tile.label}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-contain p-1 ${
                        tile.blendWhite ? 'mix-blend-multiply' : 'rounded-xl object-cover p-0.5'
                      }`}
                    />
                  )}
                </span>
                <span
                  className={`text-[11px] sm:text-xs leading-tight text-center line-clamp-2 ${
                    tile.active ? 'font-extrabold text-[#061229]' : 'font-bold text-[#1E293B]'
                  }`}
                >
                  {tile.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Category Row 2: Food & Dish Cravings (Isolated Studio Photos on White) */}
        <section
          aria-label="Popular food categories"
          className="pt-2 border-t border-[#F1F5F9] no-print"
        >
          <div className="flex items-start gap-3 sm:gap-5 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            {FOOD_CRAVING_CATEGORIES.map((cat) => {
              const active = cravingFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCravingFilter((prev) => (prev === cat.id ? null : cat.id));
                    document.getElementById('customer-stores-section')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'nearest',
                    });
                  }}
                  className="group flex flex-col items-center gap-1.5 w-[72px] sm:w-[84px] shrink-0 cursor-pointer"
                >
                  <span
                    className={`w-[64px] h-[64px] sm:w-[74px] sm:h-[74px] rounded-2xl bg-white flex items-center justify-center overflow-hidden transition-all border-2 ${
                      active
                        ? 'border-[#061229] shadow-md scale-[1.03]'
                        : 'border-transparent group-hover:border-[#E2E8F0]'
                    }`}
                  >
                    <img
                      src={cat.image}
                      alt={cat.label}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full ${
                        cat.blendWhite
                          ? 'object-contain p-1 mix-blend-multiply'
                          : 'object-cover rounded-xl p-0.5'
                      }`}
                    />
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs leading-tight text-center whitespace-nowrap ${
                      active ? 'font-extrabold text-[#061229]' : 'font-bold text-[#1E293B]'
                    }`}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Filter Summary Strip */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] no-print">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#061229]">
              <span>Showing:</span>
              {businessFilter !== 'ALL' && (
                <span className="text-[#007494]">{getShortStoreTypeLabel(businessFilter)}</span>
              )}
              {offersOnly && <span className="text-[#B45309]">Live Offers</span>}
              {showFavoritesOnly && <span className="text-[#BE123C]">Saved Favorites</span>}
              {cravingFilter && <span className="capitalize text-[#061229]">{cravingFilter}</span>}
              {searchQuery.trim() && (
                <span className="text-[#334155]">“{searchQuery.trim()}”</span>
              )}
            </div>
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-extrabold text-[#007494] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}

        {/* 3. REAL DEALS CAROUSEL (Strictly real discounts & active ads) */}
        {!isCityComingSoon && realDealCards.length > 0 && !hasActiveFilters && (
          <section id="customer-deals-section" aria-label="Live deals" className="space-y-3 no-print">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#061229] tracking-tight">
                Live Deals &amp; Offers
              </h2>
              <button
                type="button"
                onClick={() => setOffersOnly(true)}
                className="text-xs font-extrabold text-[#007494] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                See all
              </button>
            </div>

            <div className="flex gap-3.5 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
              {realDealCards.map((deal) => {
                const bgClass =
                  deal.tone === 'teal'
                    ? 'bg-gradient-to-b from-[#005A75] to-[#063247]'
                    : deal.tone === 'sapphire'
                      ? 'bg-gradient-to-b from-[#0A265E] to-[#061229]'
                      : 'bg-gradient-to-b from-[#0B1D40] to-[#061229]';

                return (
                  <button
                    key={deal.id}
                    type="button"
                    onClick={() => {
                      if (deal.menuItem) {
                        onAddToCart(deal.restaurant, deal.menuItem);
                        setActiveRestaurantId(deal.restaurant.id);
                      } else {
                        setActiveRestaurantId(deal.restaurant.id);
                      }
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`relative w-[178px] sm:w-[200px] h-[226px] rounded-2xl overflow-hidden shrink-0 text-left flex flex-col justify-between p-3 shadow-md hover:-translate-y-0.5 transition-transform cursor-pointer ${bgClass}`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#F2CA52] truncate">
                          {deal.discountPercent
                            ? `${deal.discountPercent}% OFF`
                            : deal.source === 'ad'
                              ? 'Featured'
                              : 'Offer'}
                        </span>
                        <span className="text-[10px] font-bold text-white/75 truncate max-w-[90px]">
                          {deal.subline}
                        </span>
                      </div>
                      <p className="text-sm font-display font-extrabold text-white leading-snug line-clamp-2">
                        {deal.headline}
                      </p>
                    </div>

                    <div className="relative h-[104px] rounded-xl overflow-hidden bg-white/10 my-1">
                      <FoodImage
                        src={deal.imageUrl}
                        alt={deal.headline}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {deal.pricePkr !== undefined ? (
                      <div className="bg-white rounded-lg px-2.5 py-1 flex items-center justify-center gap-2 font-mono-tabular shadow-sm">
                        {deal.compareAtPricePkr && deal.compareAtPricePkr > deal.pricePkr && (
                          <span className="text-[11px] font-semibold text-[#64748B] line-through">
                            Rs.{deal.compareAtPricePkr.toLocaleString()}
                          </span>
                        )}
                        <span className="text-xs font-extrabold text-[#061229]">
                          Rs.{deal.pricePkr.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <div className="bg-[#F2CA52] rounded-lg px-2.5 py-1 text-center text-[11px] font-extrabold text-[#061229]">
                        View Store
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. DISMISSIBLE FLASH DEALS COUNTDOWN BAR (Strictly when live deals exist) */}
        {!isCityComingSoon && showFlashDealsBar && !hasActiveFilters && (
          <section
            aria-label="Flash deals countdown"
            className="relative flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[#FFF7E6] border border-[#F2CA52]/70 shadow-sm no-print"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-[#061229] text-[#F2CA52] flex items-center justify-center shrink-0">
                <AlarmClock className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-display font-extrabold text-[#061229] leading-tight truncate">
                  {maxFlashDiscountPercent > 0
                    ? `Save up to ${maxFlashDiscountPercent}%`
                    : 'Live Store Offers'}
                </p>
                <p className="text-xs font-bold text-[#92400E] truncate">
                  Flash Deals: limited time offers
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pr-5">
              <div className="flex items-center gap-1 font-mono-tabular text-xs font-extrabold">
                {countdownParts.showHours && (
                  <>
                    <span className="min-w-[28px] h-[26px] px-1 rounded-md bg-[#061229] text-[#F2CA52] flex items-center justify-center">
                      {countdownParts.hours}
                    </span>
                    <span className="text-[#061229]">:</span>
                  </>
                )}
                <span className="min-w-[28px] h-[26px] px-1 rounded-md bg-[#061229] text-[#F2CA52] flex items-center justify-center">
                  {countdownParts.minutes}
                </span>
                <span className="text-[#061229]">:</span>
                <span className="min-w-[28px] h-[26px] px-1 rounded-md bg-[#061229] text-[#F2CA52] flex items-center justify-center">
                  {countdownParts.seconds}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFlashDismissed(true)}
              aria-label="Dismiss flash deals bar"
              className="absolute top-2 right-2 p-1 text-[#64748B] hover:text-[#061229] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </section>
        )}

        {/* 5. ORDER AGAIN STRIP (Only when customer has past orders) */}
        {!hasActiveFilters && orderAgainList.length > 0 && (
          <section aria-label="Order again" className="space-y-3 no-print">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#061229] tracking-tight">
                Order again
              </h2>
              <button
                type="button"
                onClick={() => {
                  document.getElementById('customer-order-history')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }}
                className="text-xs font-extrabold text-[#007494] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                All orders
              </button>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
              {orderAgainList.map((ord) => {
                const matchedRest = approvedRestaurants.find((r) => r.id === ord.restaurantId);
                const isActive = ord.status !== 'delivered' && ord.status !== 'cancelled';
                return (
                  <div
                    key={ord.id}
                    className="w-[240px] shrink-0 bg-white border border-[#E2E8F0] rounded-2xl p-3 flex flex-col justify-between gap-2.5 shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F1F5F9] shrink-0">
                        <FoodImage
                          src={matchedRest?.coverImage}
                          alt={ord.restaurantName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#061229] truncate">
                          {ord.restaurantName}
                        </p>
                        <p className="text-[11px] font-semibold text-[#64748B] font-mono-tabular truncate">
                          {ord.orderCode} · {formatPkr(ord.totalPkr)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onReorder(ord)}
                        className="flex-1 min-h-[34px] px-3 rounded-full bg-[#061229] text-[#F2CA52] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Re-order
                      </button>
                      {isActive && (
                        <button
                          type="button"
                          onClick={() => onTrackOrder(ord.id)}
                          className="min-h-[34px] px-3 rounded-full bg-[#F1F5F9] text-[#061229] text-[11px] font-extrabold cursor-pointer"
                        >
                          Track
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 6. CITY STORES GRID */}
        <section id="customer-stores-section" className="space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#061229] tracking-tight">
              {showFavoritesOnly
                ? `Saved Stores in ${selectedCity.name}`
                : offersOnly
                  ? `Stores with Offers in ${selectedCity.name}`
                  : businessFilter === 'ALL'
                    ? `Stores in ${selectedCity.name}`
                    : `${businessFilter} in ${selectedCity.name}`}
            </h2>
            <span className="text-xs font-mono-tabular font-bold text-[#64748B] shrink-0">
              {filteredRestaurants.length}{' '}
              {filteredRestaurants.length === 1 ? 'store' : 'stores'}
            </span>
          </div>

          {isCityComingSoon ? (
            <div className="p-8 sm:p-10 rounded-3xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-3">
              <h3 className="text-lg sm:text-xl font-display font-extrabold text-[#061229]">
                {selectedCity.name} — Coming Soon
              </h3>
              <p className="text-xs sm:text-sm font-medium text-[#475569] max-w-md mx-auto">
                HSP delivery is live now in <strong>Hasilpur</strong> and launching soon in{' '}
                {selectedCity.name}.
              </p>
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                  onSelectCity(hasilpurCity);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[#061229] text-[#F2CA52] text-xs font-extrabold cursor-pointer"
              >
                Switch to Hasilpur (Live Now)
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : filteredRestaurants.length === 0 ? (
            <div className="p-8 sm:p-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-3xl text-center space-y-3.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#061229] text-[#F2CA52] flex items-center justify-center">
                {showFavoritesOnly ? (
                  <Heart className="w-6 h-6" />
                ) : (
                  <Store className="w-6 h-6" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-display font-extrabold text-[#061229]">
                  {showFavoritesOnly
                    ? 'No Saved Stores Yet'
                    : cityRestaurants.length === 0
                      ? `No Live Stores in ${selectedCity.name} Yet`
                      : `No Matching Stores Found`}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-[#475569] max-w-md mx-auto">
                  {showFavoritesOnly
                    ? 'Tap the heart icon on any store to save it here for quick ordering.'
                    : cityRestaurants.length === 0
                      ? `Register your restaurant, grocery mart, pharmacy, or shop to go live in ${selectedCity.name}.`
                      : 'Try clearing your search or category filter to view all live stores.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-5 py-2.5 min-h-[42px] rounded-full bg-white border border-[#CBD5E1] text-[#061229] text-xs font-extrabold hover:border-[#061229] cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenRestaurantPortal}
                  className="px-5 py-2.5 min-h-[42px] rounded-full bg-[#061229] text-[#F2CA52] text-xs font-extrabold cursor-pointer"
                >
                  Bring your business online
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredRestaurants.map((rest) => {
                const sched = getStoreScheduleStatus(rest);
                const isSponsoredStore = sponsoredTopStoreIds.has(rest.id);
                const isFav = favoriteIds.includes(rest.id);
                const restPricing = resolveRestaurantDeliveryPricing(rest, rates);
                const hasOffer = storesWithDiscounts.has(rest.id);

                return (
                  <div
                    key={rest.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveRestaurantId(rest.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveRestaurantId(rest.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="group bg-white border border-[#E2E8F0] hover:border-[#061229]/30 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col cursor-pointer"
                  >
                    <div className="aspect-[16/10] w-full bg-[#F1F5F9] overflow-hidden relative">
                      <FoodImage
                        src={rest.coverImage}
                        alt={rest.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#061229]/85 backdrop-blur-sm text-white text-[10px] font-bold">
                        {getShortStoreTypeLabel(rest.businessType || 'Restaurant')}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => toggleFavorite(rest.id, e)}
                        aria-label={isFav ? `Remove ${rest.name} from saved` : `Save ${rest.name}`}
                        className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/95 shadow-md flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isFav ? 'fill-[#BE123C] text-[#BE123C]' : 'text-[#061229]'
                          }`}
                        />
                      </button>

                      {!sched.isBusinessOpenNow && (
                        <div className="absolute inset-0 bg-[#061229]/45 flex items-center justify-center">
                          <span className="px-3 py-1 rounded-full bg-white text-[#061229] text-xs font-extrabold">
                            Closed right now
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-extrabold text-[#061229] group-hover:text-[#007494] transition-colors leading-snug truncate">
                            {rest.name}
                          </h3>
                          <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-extrabold text-[#061229] shrink-0">
                            <Star className="w-3.5 h-3.5 text-[#B45309] fill-[#F2CA52]" />
                            {rest.rating.toFixed(1)}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#475569] truncate">
                          {isSponsoredStore ? 'Sponsored · ' : ''}
                          {rest.cuisine} · {rest.address}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9] text-xs font-mono-tabular">
                        <span className="text-[#334155] font-semibold">
                          {rest.deliveryTimeMin} min
                          <span className="text-[#CBD5E1] mx-1.5">·</span>
                          {restPricing.freeDelivery ? (
                            <span className="text-[#047857] font-extrabold">Free delivery</span>
                          ) : (
                            <span>From Rs. {restPricing.baseFeePkr}</span>
                          )}
                        </span>
                        {hasOffer && (
                          <span className="text-[11px] font-extrabold text-[#B45309] shrink-0">
                            Deal
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 7. PRODUCTS GRID (Search results, craving filter, or popular items) */}
        {!isCityComingSoon && filteredProducts.length > 0 && (
          <section className="space-y-4 pt-2 border-t border-[#F1F5F9]">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#061229] tracking-tight">
                {offersOnly
                  ? 'Discounted Items'
                  : cravingFilter
                    ? `${cravingFilter.charAt(0).toUpperCase() + cravingFilter.slice(1)} Picks`
                    : searchQuery.trim()
                      ? 'Matching Products'
                      : 'Popular Near You'}
              </h2>
              <span className="text-xs font-mono-tabular font-bold text-[#64748B]">
                {filteredProducts.length} items
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {displayedProducts.map(({ item, rest }) => {
                const compareAtPrice =
                  typeof item.compareAtPricePkr === 'number' &&
                  item.compareAtPricePkr > item.pricePkr
                    ? item.compareAtPricePkr
                    : null;
                const discountPercent = compareAtPrice
                  ? Math.round(((compareAtPrice - item.pricePkr) / compareAtPrice) * 100)
                  : 0;
                const inCartQty =
                  cartRestaurantId === rest.id
                    ? cartItems
                        .filter(
                          (c) =>
                            c.menuItemId === item.id || c.menuItemId.startsWith(`${item.id}::`)
                        )
                        .reduce((s, c) => s + c.quantity, 0)
                    : 0;

                return (
                  <div
                    key={item.id}
                    className="bg-white border border-[#E2E8F0] hover:border-[#061229]/30 rounded-2xl overflow-hidden flex flex-col shadow-sm transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRestaurantId(rest.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="aspect-[4/3] w-full bg-[#F1F5F9] overflow-hidden relative cursor-pointer"
                    >
                      <FoodImage src={item.imageUrl} alt={item.name} />
                      {discountPercent > 0 && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#061229] text-[#F2CA52] text-[10px] font-extrabold font-mono-tabular">
                          {discountPercent}% OFF
                        </span>
                      )}
                    </button>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <p className="text-[10px] font-bold text-[#007494] truncate">{rest.name}</p>
                        <h3 className="text-xs sm:text-sm font-extrabold text-[#061229] line-clamp-2 leading-snug mt-0.5">
                          {item.name}
                        </h3>
                      </div>

                      <div className="flex items-end justify-between gap-1.5">
                        <div className="min-w-0 font-mono-tabular">
                          {compareAtPrice && (
                            <span className="block text-[10px] text-[#64748B] line-through">
                              {formatPkr(compareAtPrice)}
                            </span>
                          )}
                          <span className="block text-xs sm:text-sm font-extrabold text-[#061229]">
                            {formatPkr(item.pricePkr)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddToCart(rest, item)}
                          aria-label={`Add ${item.name} to cart`}
                          className="h-9 min-w-[36px] px-2.5 rounded-full bg-[#061229] hover:bg-[#0B1D40] text-[#F2CA52] text-xs font-extrabold inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          {inCartQty > 0 && <span className="font-mono-tabular">{inCartQty}</span>}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredProducts.length > 12 && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowAllProducts((v) => !v)}
                  className="px-6 py-2.5 min-h-[42px] rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#061229] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  {showAllProducts
                    ? 'Show Less'
                    : `Show All ${filteredProducts.length} Products`}
                </button>
              </div>
            )}
          </section>
        )}

        {/* 8. FULL ORDER HISTORY (Clean White Cards) */}
        <section
          id="customer-order-history"
          className="space-y-4 pt-6 border-t border-[#E2E8F0]"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#061229] tracking-tight flex items-center gap-2">
                <History className="w-5 h-5 text-[#061229]" />
                Order History
              </h2>
              <p className="text-xs font-medium text-[#64748B] mt-0.5">
                Track active deliveries, download receipts, or re-order in one tap.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-full">
              {(
                [
                  { id: 'all', label: `All (${orders.length})` },
                  {
                    id: 'delivered',
                    label: `Delivered (${orders.filter((o) => o.status === 'delivered').length})`,
                  },
                  {
                    id: 'active',
                    label: `Active (${orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                    historyFilter === tab.id
                      ? 'bg-[#061229] text-[#F2CA52]'
                      : 'text-[#475569] hover:text-[#061229]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const visibleOrders = orders.filter((ord) => {
              if (historyFilter === 'delivered') return ord.status === 'delivered';
              if (historyFilter === 'active')
                return ord.status !== 'delivered' && ord.status !== 'cancelled';
              return true;
            });

            if (visibleOrders.length === 0) {
              return (
                <div className="p-8 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-center text-xs sm:text-sm font-medium text-[#475569]">
                  No orders in this filter yet. Place your first order above to track it here.
                </div>
              );
            }

            const recentTwoOrders = visibleOrders.slice(0, 2);
            const olderOrders = visibleOrders.slice(2);
            const displayedOrders = showPreviousOrders ? visibleOrders : recentTwoOrders;

            return (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {displayedOrders.map((ord) => {
                    const isDelivered = ord.status === 'delivered';
                    const formattedDate = new Date(ord.createdAt).toLocaleDateString('en-PK', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    });

                    return (
                      <div
                        key={ord.id}
                        className="p-4 sm:p-5 bg-white border border-[#E2E8F0] rounded-2xl flex flex-col justify-between gap-3.5 shadow-sm"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-[#64748B] font-mono-tabular truncate">
                                <span className="text-[#061229] font-extrabold">
                                  {ord.orderCode}
                                </span>{' '}
                                · {ord.city} · {formattedDate}
                              </p>
                              <h3 className="text-sm sm:text-base font-extrabold text-[#061229] mt-0.5 truncate">
                                {ord.restaurantName}
                              </h3>
                            </div>
                            <span
                              className={`text-[11px] font-extrabold capitalize shrink-0 ${
                                isDelivered
                                  ? 'text-[#047857]'
                                  : ord.status === 'cancelled'
                                    ? 'text-[#BE123C]'
                                    : 'text-[#B45309]'
                              }`}
                            >
                              {ord.status.replace(/_/g, ' ')}
                            </span>
                          </div>

                          <ul className="space-y-1 py-2 border-y border-[#F1F5F9] text-xs font-medium text-[#334155]">
                            {ord.items.map((item, idx) => (
                              <li key={idx} className="flex items-center justify-between gap-2">
                                <span className="truncate">
                                  {item.quantity}× {item.name}
                                </span>
                                <span className="font-mono-tabular font-bold text-[#061229] shrink-0">
                                  {formatPkr(item.pricePkr * item.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>

                          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                            <span>{ord.paymentMethod}</span>
                            <span className="font-mono-tabular text-sm font-extrabold text-[#061229]">
                              {formatPkr(ord.totalPkr)}
                            </span>
                          </div>

                          {ord.status === 'cancelled' &&
                            (ord.cancellationReason || ord.rejectionReason) && (
                              <div className="p-2.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-xs">
                                <p className="font-extrabold text-[#BE123C]">
                                  {ord.cancelledBy === 'customer'
                                    ? 'Cancelled by Customer'
                                    : ord.cancelledBy === 'admin'
                                      ? 'Cancelled by HSP Operations'
                                      : 'Order Rejected by Store'}
                                </p>
                                <p className="font-medium text-[#881337]">
                                  Reason: {ord.cancellationReason || ord.rejectionReason}
                                </p>
                              </div>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 no-print">
                          <button
                            type="button"
                            onClick={() => onReorder(ord)}
                            className="flex-1 min-h-[38px] px-3.5 rounded-full bg-[#061229] text-[#F2CA52] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Re-order
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintHistoryOrder(ord)}
                            className="min-h-[38px] px-3 rounded-full bg-[#F1F5F9] text-[#061229] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadOrderReceipt(ord)}
                            className="min-h-[38px] px-3 rounded-full bg-[#F1F5F9] text-[#061229] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                          {!isDelivered && ord.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => onTrackOrder(ord.id)}
                              className="min-h-[38px] px-3.5 rounded-full bg-[#FFF7E6] border border-[#F2CA52] text-[#061229] text-xs font-extrabold cursor-pointer"
                            >
                              Track Live
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {(olderOrders.length > 0 || hasMorePastOrders) && (
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] no-print">
                    <span className="text-xs font-bold text-[#334155] truncate font-mono-tabular">
                      Previous Orders ({olderOrders.length > 0 ? olderOrders.length : 'more'})
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {showPreviousOrders && hasMorePastOrders && onLoadMorePastOrders && (
                        <button
                          type="button"
                          disabled={loadingMorePastOrders}
                          onClick={onLoadMorePastOrders}
                          className="px-3 py-1.5 rounded-full bg-white border border-[#CBD5E1] text-[#061229] text-xs font-bold disabled:opacity-50 cursor-pointer"
                        >
                          {loadingMorePastOrders ? 'Loading...' : 'Load More'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !showPreviousOrders &&
                            olderOrders.length === 0 &&
                            hasMorePastOrders &&
                            onLoadMorePastOrders
                          ) {
                            onLoadMorePastOrders();
                          }
                          setShowPreviousOrders((v) => !v);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#061229] text-[#F2CA52] text-xs font-extrabold cursor-pointer"
                      >
                        {showPreviousOrders ? 'Show Last 2' : 'View All'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>

        {/* Partner Onboarding Card (Compact) */}
        <section className="no-print">
          <button
            type="button"
            onClick={onOpenRestaurantPortal}
            className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#061229]/35 flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#061229] text-[#F2CA52] flex items-center justify-center shrink-0">
                <Store className="w-4 h-4" />
              </span>
              <span className="text-left min-w-0">
                <span className="block text-xs sm:text-sm font-extrabold text-[#061229] truncate">
                  Bring your business online with HSP delivery
                </span>
                <span className="block text-[11px] font-medium text-[#64748B] truncate">
                  {welcomeSubtitle}
                </span>
              </span>
            </span>
            <ArrowRight className="w-4 h-4 text-[#061229] shrink-0" />
          </button>
        </section>

        {/* Quick WhatsApp Order Card (when enabled) */}
        {showWhatsAppButton && onOpenWhatsAppOrder && (
          <section className="no-print">
            <button
              type="button"
              onClick={onOpenWhatsAppOrder}
              className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] hover:border-[#047857] flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </span>
                <span className="text-left min-w-0">
                  <span className="block text-xs sm:text-sm font-extrabold text-[#064E3B] truncate">
                    Need something else? Order on WhatsApp
                  </span>
                  <span className="block text-[11px] font-semibold text-[#047857] truncate">
                    Send your custom list directly to HSP delivery
                  </span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#047857] shrink-0" />
            </button>
          </section>
        )}
      </div>

      {/* Floating Checkout CTA Bar above floating 5-tab pill nav */}
      {cartCount > 0 && (
        <div className="fixed bottom-[86px] left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-40 no-print">
          <button
            type="button"
            onClick={onOpenCheckout}
            className="w-full px-5 py-3.5 min-h-[52px] rounded-full bg-[#061229] text-[#F2CA52] shadow-[0_12px_32px_rgba(6,18,41,0.3)] hover:bg-[#0B1D40] active:scale-[0.98] transition-all flex items-center justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-sm font-extrabold">
              <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
              Checkout ({cartCount} {cartCount === 1 ? 'item' : 'items'})
            </span>
            <span className="font-mono-tabular font-extrabold text-sm">
              {formatPkr(cartTotal)}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
