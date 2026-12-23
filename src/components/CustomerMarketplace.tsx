import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Download,
  History,
  MapPin,
  MessageCircle,
  MessageSquare,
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
import { LoyaltyBadge } from './LoyaltyBadge';
import { isAccountSuspended } from '../utils/suspension';
import { MarketplaceAdBanner } from './MarketplaceAdBanner';
import { usePrintManager } from '../context/PrintManagerContext';
import { PrintableOrderReceipt } from './PrintableDocuments';
import { PWAInstallButton } from './PWAInstallButton';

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
}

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
  customerName,
  loyaltyTier,
  completedOrdersCount,
  isFirstOrder = false,
  appSettings,
  searchQuery,
  showWhatsAppButton = false,
  whatsappNumber = '+92 300 7741209',
  welcomeTitle = 'Welcome to HSP delivery',
  welcomeSubtitle = 'Hasilpur’s Live Express Delivery for Food, Grocery, Pharmacy & Local Stores — Other Cities Coming Soon.',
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
  onInstalledRolePrompt,
}: CustomerMarketplaceProps) {
  const t = TRANSLATIONS[language];
  const rates = resolveDeliveryRates(deliveryRates);
  const activeBusinessCategories =
    businessCategories && businessCategories.length > 0 ? businessCategories : BUSINESS_TYPES;
  const [businessFilter, setBusinessFilter] = useState<'ALL' | BusinessType>('ALL');
  const [activeRestaurantId, setActiveRestaurantId] = useState<string | null>(null);
  const [storeSearchQuery, setStoreSearchQuery] = useState('');
  const [activeStoreCategory, setActiveStoreCategory] = useState<string>('ALL');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'delivered' | 'active'>('all');
  const [showPreviousOrders, setShowPreviousOrders] = useState(false);

  const { openPrintJob } = usePrintManager();
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [selectedVarieties, setSelectedVarieties] = useState<Record<string, string>>({});
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [marketNowMs, setMarketNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setMarketNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const approvedRestaurants = useMemo(
    () =>
      restaurants.filter(
        (r) =>
          (!r.approvalStatus || r.approvalStatus === 'approved') &&
          !isAccountSuspended(r, marketNowMs)
      ),
    [restaurants, marketNowMs]
  );

  const handlePrintHistoryOrder = (order: Order) => {
    openPrintJob({
      title: `HSP-delivery-Receipt-${order.orderCode}`,
      subtitle: `Order Receipt · ${order.orderCode} (${order.restaurantName})`,
      category: 'receipt',
      defaultSize: '80mm',
      content: <PrintableOrderReceipt order={order} />,
    });
  };

  useEffect(() => {
    setActiveRestaurantId(null);
    setShowAllProducts(false);
  }, [selectedCity.name]);

  useEffect(() => {
    setStoreSearchQuery('');
    setActiveStoreCategory('ALL');
    if (activeRestaurantId && onLoadStoreReviews) {
      onLoadStoreReviews(activeRestaurantId);
    }
  }, [activeRestaurantId, onLoadStoreReviews]);

  const activeRestaurant = useMemo(
    () => approvedRestaurants.find((r) => r.id === activeRestaurantId) || null,
    [approvedRestaurants, activeRestaurantId]
  );

  const liveCityAds = useMemo(() => {
    if (!advertisingEnabled) return [];
    const nowMs = Date.now();
    return adCampaigns.filter(
      (c) =>
        isAdCampaignCurrentlyLive(c, nowMs) &&
        c.city.toLowerCase() === selectedCity.name.toLowerCase()
    );
  }, [adCampaigns, advertisingEnabled, selectedCity.name]);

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

  const hasLiveBannerAds = useMemo(
    () => advertisingEnabled && liveCityAds.some((c) => c.placement === 'banner'),
    [advertisingEnabled, liveCityAds]
  );

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedRestaurants
      .filter((r) => {
        if (r.city !== selectedCity.name) return false;
        const bType = r.businessType || 'Restaurant';
        if (businessFilter !== 'ALL' && bType !== businessFilter) return false;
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
    approvedRestaurants,
    menuItems,
    selectedCity.name,
    businessFilter,
    searchQuery,
    sponsoredTopStoreIds,
  ]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const storeMap = new Map(filteredRestaurants.map((r) => [r.id, r]));
    return menuItems
      .filter((m) => {
        if (!m.available) return false;
        const parent = storeMap.get(m.restaurantId);
        if (!parent) return false;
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
  }, [menuItems, filteredRestaurants, searchQuery, boostedProductIds]);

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

  // Store / Restaurant Detail View (Products/Menu + Reviews)
  if (activeRestaurant) {
    return (
      <div className="space-y-8 pb-28 view-enter">
        {/* Sticky Store Top Bar: Back + In-Store Search + Cart Button + Categories */}
        <div className="sticky top-[68px] sm:top-[76px] z-20 p-3 sm:p-3.5 rounded-2xl bg-[#0E0E14]/95 backdrop-blur-xl border border-amber-500/45 shadow-[0_10px_30px_rgba(0,0,0,0.45)] space-y-2.5">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveRestaurantId(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="Back to Menu"
              className="group inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2.5 min-h-[44px] rounded-xl bg-zinc-900 border border-amber-500/40 text-yellow-300 text-xs sm:text-sm font-extrabold hover:bg-amber-500/15 hover:border-yellow-400 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.8] transition-transform duration-150 group-hover:-translate-x-0.5" />
              <span className="hidden sm:inline">Back</span>
            </button>

            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-yellow-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={storeSearchQuery}
                onChange={(e) => setStoreSearchQuery(e.target.value)}
                placeholder={`Search in ${activeRestaurant.name}...`}
                className="w-full min-h-[44px] pl-9 pr-8 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-amber-500/35 bg-[#09090D] text-white placeholder:text-zinc-500 focus:outline-none focus:border-yellow-400 transition-colors"
              />
              {storeSearchQuery && (
                <button
                  type="button"
                  onClick={() => setStoreSearchQuery('')}
                  aria-label="Clear store search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-yellow-300 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenCheckout}
              aria-label={`Open cart with ${cartCount} items`}
              className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold transition-all shrink-0 cursor-pointer ${
                cartCount > 0
                  ? 'btn-shimmer bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 shadow-md shadow-amber-500/30 hover:brightness-105'
                  : 'bg-zinc-900 border border-amber-500/40 text-yellow-300 hover:bg-amber-500/15 hover:border-yellow-400'
              }`}
            >
              <div className="relative flex items-center">
                <ShoppingBag className="w-4 h-4 stroke-[2.6]" />
                {cartCount > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-md bg-zinc-950/20 text-[10px] font-mono-tabular font-extrabold">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline font-mono-tabular">
                {cartCount > 0 ? formatPkr(cartTotal) : 'Cart (0)'}
              </span>
            </button>
          </div>

          {/* All Store Categories directly under the Search Bar */}
          {activeMenu.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-0.5 px-0.5">
              <button
                type="button"
                onClick={() => setActiveStoreCategory('ALL')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg text-[11px] font-extrabold border whitespace-nowrap shrink-0 transition-all ${
                  activeStoreCategory === 'ALL'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300 shadow-sm shadow-amber-500/20'
                    : 'bg-[#12121A] text-zinc-200 border-amber-500/25 hover:border-yellow-400 hover:text-yellow-300'
                }`}
              >
                <span>All</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-extrabold ${
                    activeStoreCategory === 'ALL'
                      ? 'bg-zinc-950/15 text-zinc-950'
                      : 'bg-amber-500/15 text-yellow-300'
                  }`}
                >
                  {activeMenu.length}
                </span>
              </button>
              {storeCategories.map((cat) => {
                const isActive = activeStoreCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setActiveStoreCategory(cat.name)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg text-[11px] font-extrabold border whitespace-nowrap shrink-0 transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300 shadow-sm shadow-amber-500/20'
                        : 'bg-[#12121A] text-zinc-200 border-amber-500/25 hover:border-yellow-400 hover:text-yellow-300'
                    }`}
                  >
                    <span>{cat.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-extrabold ${
                        isActive
                          ? 'bg-zinc-950/15 text-zinc-950'
                          : 'bg-amber-500/15 text-yellow-300'
                      }`}
                    >
                      {cat.count}
                    </span>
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
                  className="px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:text-yellow-200 underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>

        {/* Store / Business Hero Banner */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch bg-[#0E0E14] border border-amber-500/30 rounded-3xl overflow-hidden shadow-2xl">
          <div className="lg:col-span-5 h-60 lg:h-auto min-h-[240px] bg-zinc-900">
            <FoodImage
              src={activeRestaurant.coverImage}
              alt={activeRestaurant.name}
              className="w-full h-full object-cover"
              priority
            />
          </div>
          <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-400">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-yellow-300">
                  {activeRestaurant.businessType || 'Restaurant'}
                </span>
                <span>{activeRestaurant.cuisine}</span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="text-zinc-300">{activeRestaurant.city}</span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="text-emerald-400">Cash on Delivery</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                  {activeRestaurant.name}
                </h1>
                {activeRestaurant.urduName && (
                  <span className="font-urdu text-xl text-yellow-400">
                    {activeRestaurant.urduName}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-zinc-400 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-yellow-400 shrink-0" />
                {activeRestaurant.address}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-7 pt-5 border-t border-zinc-800 text-sm">
              <div className="flex items-center gap-1.5">
                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                <span className="font-mono-tabular font-bold text-white">
                  {activeRestaurant.rating.toFixed(1)}
                </span>
                <span className="text-zinc-400 font-semibold">
                  ({activeRestaurant.reviewCount + activeReviews.length} reviews)
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-300">
                <Clock className="w-4 h-4 text-amber-400" />
                <span className="font-mono-tabular">{activeRestaurant.deliveryTimeMin} mins</span>
              </div>
              {(() => {
                const restPricing = resolveRestaurantDeliveryPricing(activeRestaurant, rates);
                if (restPricing.freeDelivery) {
                  return (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-extrabold text-xs">
                      <Truck className="w-3.5 h-3.5" />
                      <span>
                        FREE DELIVERY
                        {restPricing.freeDeliveryMinOrderPkr > 0
                          ? ` on Rs. ${restPricing.freeDeliveryMinOrderPkr}+`
                          : ''}
                      </span>
                    </div>
                  );
                }
                return (
                  <div className="text-zinc-400">
                    Delivery from{' '}
                    <span className="font-mono-tabular font-bold text-yellow-400">
                      Rs. {restPricing.baseFeePkr}
                    </span>{' '}
                    <span className="text-xs text-zinc-500">
                      (≤ {restPricing.baseKm} km · +Rs. {restPricing.extraPerKmPkr}/km)
                    </span>
                  </div>
                );
              })()}
            </div>

            {(() => {
              const sched = getStoreScheduleStatus(activeRestaurant);
              if (!sched.businessRange && !sched.deliveryRange) return null;
              return (
                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-zinc-800/80 text-xs">
                  {sched.businessRange && (
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border font-bold ${
                        sched.isBusinessOpenNow
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                          : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                      }`}
                    >
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Business Hours:{' '}
                        <span className="font-mono-tabular text-white">{sched.businessRange}</span>
                      </span>
                      <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/40">
                        {sched.isBusinessOpenNow ? 'Open' : 'Closed'}
                      </span>
                    </div>
                  )}
                  {sched.deliveryRange && (
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border font-bold ${
                        sched.isDeliveryOpenNow
                          ? 'bg-amber-500/10 border-amber-500/35 text-yellow-300'
                          : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                      }`}
                    >
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Delivery Hours:{' '}
                        <span className="font-mono-tabular text-white">{sched.deliveryRange}</span>
                      </span>
                      <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/40">
                        {sched.isDeliveryOpenNow ? 'Active' : 'Closed'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Store Products / Menu Items Grid */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-extrabold text-white tracking-tight">
              Store Products &amp; Menu
            </h2>
            <span className="text-xs text-amber-400 font-mono-tabular font-bold">
              {filteredActiveMenu.length !== activeMenu.length
                ? `${filteredActiveMenu.length} of ${activeMenu.length} items`
                : `${activeMenu.length} ${activeMenu.length === 1 ? 'item' : 'items'} available`}
            </span>
          </div>

          {activeMenu.length === 0 ? (
            <div className="p-10 text-center bg-[#0E0E14] border border-zinc-800 rounded-2xl text-sm text-zinc-400">
              No products added yet for this business. Use the Business Portal tab to upload products and photos.
            </div>
          ) : filteredActiveMenu.length === 0 ? (
            <div className="p-10 text-center bg-[#0E0E14] border border-amber-500/30 rounded-2xl space-y-3">
              <p className="text-sm font-bold text-zinc-200">
                No products found matching your search or selected category.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveStoreCategory('ALL');
                  setStoreSearchQuery('');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105"
              >
                Show All Store Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                          (c) => c.menuItemId === item.id || c.menuItemId.startsWith(`${item.id}::`)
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
                    className={`bg-[#0E0E14] border rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 shadow-xl ${
                      isBoostedItem
                        ? 'border-amber-400/70'
                        : 'border-zinc-800 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-zinc-900 overflow-hidden relative">
                      <FoodImage src={item.imageUrl} alt={item.name} />
                      {discountPercent > 0 && (
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-500 text-zinc-950 text-[10px] font-extrabold font-mono-tabular shadow-md">
                          {discountPercent}% OFF
                        </span>
                      )}
                      {hasVarieties && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-amber-500/40 text-[10px] font-extrabold text-yellow-300">
                          {varieties.length} Varieties
                        </span>
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                            <span>{item.category}</span>
                            {isBoostedItem && (
                              <>
                                <span aria-hidden="true" className="text-zinc-600">·</span>
                                <span className="text-yellow-300">Sponsored</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-base font-extrabold text-white">{item.name}</h3>
                          <p className="text-xs font-medium text-zinc-400 line-clamp-2 leading-relaxed mt-0.5">
                            {item.description}
                          </p>
                        </div>

                        {hasVarieties && (
                          <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                              Select Variety &amp; Price:
                            </p>
                            <div className="grid grid-cols-1 gap-1.5">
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
                                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-all ${
                                      isChosen
                                        ? 'bg-amber-500/15 border-amber-400 text-white'
                                        : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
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
                                      className="flex-1 flex items-center justify-between gap-2 text-left font-bold"
                                    >
                                      <span className="truncate">{v.label}</span>
                                      <span className="font-mono-tabular font-extrabold text-yellow-400 shrink-0">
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
                                      title={`Add ${v.label} to cart`}
                                      className="px-2 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-[10px] font-extrabold hover:brightness-105 shrink-0 inline-flex items-center gap-0.5"
                                    >
                                      <Plus className="w-3 h-3 stroke-[3]" />
                                      {vQty > 0 ? vQty : 'Add'}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-zinc-800 gap-2">
                        <div>
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="text-lg font-extrabold font-mono-tabular text-yellow-400">
                              {formatPkr(effectivePrice)}
                            </span>
                            {compareAtPrice && (
                              <span className="text-xs font-mono-tabular font-semibold text-zinc-500 line-through">
                                {formatPkr(compareAtPrice)}
                              </span>
                            )}
                          </div>
                          {compareAtPrice && savingsPkr > 0 && (
                            <p className="text-[10px] font-extrabold text-emerald-400 font-mono-tabular">
                              Offer Price · Save {formatPkr(savingsPkr)}
                            </p>
                          )}
                          {chosenVariety && (
                            <p className="text-[10px] font-bold text-amber-300 truncate max-w-[140px]">
                              {chosenVariety.label}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddToCart(activeRestaurant, item, chosenVariety)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 active:scale-[0.98] transition-all shadow-sm shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          {activeVarQty > 0
                            ? `${t.addToCart} (${activeVarQty})`
                            : totalItemInCart > 0
                              ? `${t.addToCart} (${totalItemInCart} in cart)`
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

        {/* Store Reviews & Feedback Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 border-t border-zinc-800">
          <div className="lg:col-span-5 bg-[#0E0E14] border border-amber-500/25 rounded-2xl p-6 space-y-5 shadow-xl">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-5 h-5 text-yellow-400" />
              <h3 className="text-lg font-extrabold text-white">Rate &amp; Review Store</h3>
            </div>
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-2">Your Rating</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-1.5 rounded-lg hover:bg-zinc-900 transition-colors"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= reviewRating
                            ? 'text-yellow-400 fill-yellow-400'
                            : 'text-zinc-600'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm font-mono-tabular font-bold text-yellow-400">
                    {reviewRating}.0 / 5.0
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                  Share your shopping &amp; delivery experience
                </label>
                <textarea
                  rows={3}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="How was product quality, packaging, and delivery speed?"
                  className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl bg-zinc-900 border border-zinc-700 text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 disabled:opacity-50 transition-all"
              >
                {submittingReview ? 'Posting Review...' : 'Submit Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-lg font-extrabold text-white">
              Customer Reviews ({activeReviews.length})
            </h3>
            {activeReviews.length === 0 ? (
              <div className="p-6 bg-[#0E0E14] border border-zinc-800 rounded-2xl text-sm text-zinc-400">
                Be the first to review {activeRestaurant.name}.
              </div>
            ) : (
              <div className="space-y-3">
                {activeReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-5 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-white">{rev.customerName}</span>
                      <div className="flex items-center gap-1 text-xs font-mono-tabular text-yellow-400 font-bold">
                        <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                        {rev.rating.toFixed(1)}
                      </div>
                    </div>
                    <p className="text-sm font-medium text-zinc-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Bottom Quick Return to Main Menu */}
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => {
              setActiveRestaurantId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="group inline-flex items-center gap-2.5 px-6 py-3 min-h-[48px] rounded-2xl bg-[#0E0E14] border-2 border-amber-400/70 text-yellow-300 text-sm font-extrabold hover:bg-amber-500/15 shadow-lg"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.6] transition-transform duration-150 group-hover:-translate-x-1" />
            Back to All {selectedCity.name} Shops &amp; Menu
          </button>
        </div>

        {/* Floating Gold Cart Bar */}
        {cartCount > 0 && (
          <div className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-8 sm:w-96 z-40">
            <button
              type="button"
              onClick={onOpenCheckout}
              className="btn-shimmer w-full px-5 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 shadow-[0_12px_36px_rgba(250,204,21,0.35)] hover:brightness-105 flex items-center justify-between"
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

  // Clean Customer Front Layout: Business Categories -> Search Bar -> Advertising Banner -> Stores & Products -> Secondary Menu Down Below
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
  const displayedProducts = showAllProducts ? filteredProducts : filteredProducts.slice(0, 12);

  return (
    <div className="space-y-6 pb-24">
      <div className="space-y-6">
        {/* 1. Business Categories Up Top + Search Bar */}
        <section aria-label="Business categories and search" className="space-y-3 no-print">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            <button
              type="button"
              onClick={() => setBusinessFilter('ALL')}
              className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-extrabold transition-all whitespace-nowrap shrink-0 ${
                businessFilter === 'ALL'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-sm shadow-amber-500/20'
                  : 'bg-[#0E0E14] text-zinc-300 border border-zinc-800 hover:border-amber-400/50 hover:text-yellow-300'
              }`}
            >
              All Businesses
            </button>
            {activeBusinessCategories.map((bType) => {
              const active = businessFilter === bType;
              return (
                <button
                  key={bType}
                  type="button"
                  onClick={() => setBusinessFilter(bType)}
                  className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-extrabold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-sm shadow-amber-500/20'
                      : 'bg-[#0E0E14] text-zinc-300 border border-zinc-800 hover:border-amber-400/50 hover:text-yellow-300'
                  }`}
                >
                  {bType}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-yellow-400 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[46px] pl-10 sm:pl-11 pr-9 py-2.5 text-sm font-semibold rounded-2xl border border-zinc-800 bg-[#0E0E14] text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchQueryChange('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-yellow-300 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <PWAInstallButton
              onInstalledRolePrompt={onInstalledRolePrompt}
              className="min-h-[46px] px-3.5 sm:px-4 py-2.5 rounded-2xl"
            />
          </div>

          <button
            type="button"
            onClick={onOpenRestaurantPortal}
            className="group w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0E0E14] border border-amber-500/35 hover:border-amber-400/75 hover:bg-amber-500/10 flex items-center justify-between gap-3 transition-colors whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Store className="w-4 h-4 text-yellow-400 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-amber-300 group-hover:text-yellow-200 truncate">
                Bring your business online with us
              </span>
            </span>
            <ArrowRight className="w-4 h-4 text-yellow-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>
        </section>

        {/* 2. Single Clean Advertising Banner */}
        {isCityComingSoon ? (
          <section className="rounded-2xl bg-[#0E0E14] border border-amber-500/35 p-6 text-center space-y-3 shadow-lg no-print">
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white">
              {selectedCity.name} — Coming Soon
            </h2>
            <p className="text-xs sm:text-sm font-medium text-zinc-300 max-w-xl mx-auto">
              HSP delivery is live now in <strong className="text-yellow-300">Hasilpur</strong> and launching soon in {selectedCity.name}.
            </p>
            <button
              type="button"
              onClick={() => onSelectCity(hasilpurCity)}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105"
            >
              Switch to Hasilpur
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        ) : (
          <div className="space-y-2.5 no-print">
            {hasLiveBannerAds ? (
              <MarketplaceAdBanner
                campaigns={adCampaigns}
                restaurants={approvedRestaurants}
                menuItems={menuItems}
                cityName={selectedCity.name}
                maxSlides={maxActiveBannerAds}
                onOpenStore={(restId) => {
                  setActiveRestaurantId(restId);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onQuickAddItem={(rest, item) => {
                  onAddToCart(rest, item);
                  onOpenCheckout();
                }}
              />
            ) : (
              <section
                aria-label="Featured delivery banner"
                className="rounded-2xl bg-gradient-to-r from-[#161105] via-[#12100B] to-[#0E0E14] border border-amber-500/35 px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg"
              >
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs font-bold text-amber-400">
                    {selectedCity.name} ·{' '}
                    {hasFreeDeliveryPromo
                      ? 'Free Delivery Offer Active'
                      : `Delivery from Rs. ${rates.customerBaseFeePkr}`}
                  </p>
                  <h1 className="text-lg sm:text-2xl font-display font-extrabold text-white tracking-tight text-balance">
                    {hasFreeDeliveryPromo ? freeDeliveryPromoHeadline : welcomeTitle}
                  </h1>
                  <p className="text-xs sm:text-sm font-medium text-zinc-300">
                    {hasFreeDeliveryPromo
                      ? 'Applied automatically at checkout across participating local shops.'
                      : welcomeSubtitle}
                  </p>
                </div>
                {showWhatsAppButton && (
                  <button
                    type="button"
                    onClick={() => onOpenWhatsAppOrder?.()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4 stroke-[2.5]" />
                    Order Anything on WhatsApp
                  </button>
                )}
              </section>
            )}

            {hasLiveBannerAds && hasFreeDeliveryPromo && (
              <div className="rounded-xl bg-emerald-950/75 border border-emerald-500/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-200 inline-flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
                  {freeDeliveryPromoHeadline}
                </span>
                <span className="text-[11px] font-extrabold text-emerald-400">
                  Auto-applied at checkout
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3. Stores Section (Starts Immediately Below Banner) */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white tracking-tight">
              {businessFilter === 'ALL'
                ? `Stores in ${selectedCity.name}`
                : `${businessFilter} in ${selectedCity.name}`}
              {isCityComingSoon ? ' (Coming Soon)' : ''}
            </h2>
            <span className="text-xs font-mono-tabular font-bold text-zinc-400 shrink-0">
              {filteredRestaurants.length} {filteredRestaurants.length === 1 ? 'store' : 'stores'}
            </span>
          </div>

          {filteredRestaurants.length === 0 ? (
            <div className="p-10 sm:p-12 bg-[#0E0E14] border border-zinc-800 rounded-2xl text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/35 text-yellow-400 flex items-center justify-center">
                <Store className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-display font-extrabold text-white">
                  {isCityComingSoon
                    ? `${selectedCity.name} — Coming Soon`
                    : approvedRestaurants.filter((r) => r.city === selectedCity.name).length === 0
                      ? `No Live Stores in ${selectedCity.name} Yet`
                      : `No Matching Stores in ${selectedCity.name}`}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-zinc-400 max-w-md mx-auto">
                  {isCityComingSoon
                    ? `${selectedCity.name} is launching soon! Explore live shops and fast delivery in Hasilpur today.`
                    : approvedRestaurants.filter((r) => r.city === selectedCity.name).length === 0
                      ? `Register your restaurant, grocery mart, pharmacy, or shop to go live instantly in ${selectedCity.name}.`
                      : `Try clearing your search or category filter to view all live stores in ${selectedCity.name}.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {isCityComingSoon ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchQueryChange('');
                      setBusinessFilter('ALL');
                      onSelectCity(hasilpurCity);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105"
                  >
                    Switch to Hasilpur (Live Now)
                  </button>
                ) : (searchQuery.trim() || businessFilter !== 'ALL') ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchQueryChange('');
                      setBusinessFilter('ALL');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400"
                  >
                    Reset Filters in {selectedCity.name}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onOpenRestaurantPortal}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 transition-all shadow-md shadow-amber-500/20 whitespace-nowrap"
                >
                  Bring your business online with us
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredRestaurants.map((rest) => {
                const sched = getStoreScheduleStatus(rest);
                const isSponsoredStore = sponsoredTopStoreIds.has(rest.id);
                return (
                  <button
                    key={rest.id}
                    type="button"
                    onClick={() => setActiveRestaurantId(rest.id)}
                    className={`group text-left bg-[#0E0E14] border rounded-2xl overflow-hidden hover:-translate-y-1 transition-all duration-200 flex flex-col shadow-xl ${
                      isSponsoredStore
                        ? 'border-amber-400/70'
                        : 'border-zinc-800 hover:border-amber-400/60'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full bg-zinc-900 overflow-hidden relative">
                      <FoodImage
                        src={rest.coverImage}
                        alt={rest.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/85 to-transparent" />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-amber-500/35 text-[11px] font-bold text-yellow-300">
                        {rest.businessType || 'Restaurant'}
                      </span>
                      <span
                        className={`absolute top-3 right-3 px-2 py-0.5 rounded-lg backdrop-blur-md border text-[10px] font-extrabold ${
                          sched.isBusinessOpenNow
                            ? 'bg-emerald-950/85 border-emerald-500/45 text-emerald-300'
                            : 'bg-rose-950/85 border-rose-500/45 text-rose-300'
                        }`}
                      >
                        {sched.isBusinessOpenNow ? 'Open Now' : 'Closed'}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4 w-full">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                          {isSponsoredStore && (
                            <>
                              <span className="text-yellow-300 shrink-0">Sponsored</span>
                              <span aria-hidden="true" className="text-zinc-600">·</span>
                            </>
                          )}
                          <span className="truncate">{rest.cuisine}</span>
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span className="text-yellow-300 shrink-0">{rest.city}</span>
                        </div>
                        <h3 className="text-lg font-extrabold text-white group-hover:text-yellow-300 transition-colors">
                          {rest.name}
                        </h3>
                        <p className="text-xs font-medium text-zinc-400 truncate">{rest.address}</p>
                        {(sched.businessRange || sched.deliveryRange) && (
                          <div className="pt-1.5 space-y-1 text-[11px] font-semibold">
                            {sched.businessRange && (
                              <p className="text-zinc-300 flex items-center gap-1.5">
                                <Clock className="w-3 h-3 text-emerald-400 shrink-0" />
                                <span className="text-zinc-400">Shop:</span>
                                <span className="font-mono-tabular text-white">
                                  {sched.businessRange}
                                </span>
                              </p>
                            )}
                            {sched.deliveryRange && (
                              <p className="text-zinc-300 flex items-center gap-1.5">
                                <Truck className="w-3 h-3 text-amber-400 shrink-0" />
                                <span className="text-zinc-400">Delivery:</span>
                                <span className="font-mono-tabular text-yellow-300">
                                  {sched.deliveryRange}
                                </span>
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-3.5 border-t border-zinc-800 text-xs">
                        <span className="inline-flex items-center gap-1 font-mono-tabular font-extrabold text-white">
                          <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                          {rest.rating.toFixed(1)}
                          <span className="text-zinc-400 font-semibold">({rest.reviewCount})</span>
                        </span>
                        {(() => {
                          const restPricing = resolveRestaurantDeliveryPricing(rest, rates);
                          if (restPricing.freeDelivery) {
                            return (
                              <span className="inline-flex items-center gap-1 font-mono-tabular font-extrabold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 rounded-lg">
                                {rest.deliveryTimeMin} min · FREE Delivery
                                {restPricing.freeDeliveryMinOrderPkr > 0
                                  ? ` (${restPricing.freeDeliveryMinOrderPkr}+)`
                                  : ''}
                              </span>
                            );
                          }
                          return (
                            <span className="font-mono-tabular font-bold text-amber-400">
                              {rest.deliveryTimeMin} min · from Rs. {restPricing.baseFeePkr}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. Products Section (Directly After Stores) */}
        {!isCityComingSoon && filteredProducts.length > 0 && (
          <section className="space-y-4 pt-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white tracking-tight">
                Products in {selectedCity.name}
              </h2>
              <span className="text-xs font-mono-tabular font-bold text-zinc-400 shrink-0">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedProducts.map(({ item, rest }) => {
                const varieties = (item.varieties || []).filter(
                  (v) => v.label.trim() && v.pricePkr > 0
                );
                const hasVarieties = varieties.length > 0;
                const isBoosted = boostedProductIds.has(item.id);
                const compareAtPrice =
                  !hasVarieties &&
                  typeof item.compareAtPricePkr === 'number' &&
                  item.compareAtPricePkr > item.pricePkr
                    ? item.compareAtPricePkr
                    : null;
                const discountPercent = compareAtPrice
                  ? Math.round(((compareAtPrice - item.pricePkr) / compareAtPrice) * 100)
                  : 0;
                const itemQtyInCart =
                  cartRestaurantId === rest.id
                    ? cartItems
                        .filter(
                          (c) => c.menuItemId === item.id || c.menuItemId.startsWith(`${item.id}::`)
                        )
                        .reduce((s, c) => s + c.quantity, 0)
                    : 0;

                return (
                  <div
                    key={item.id}
                    className={`bg-[#0E0E14] border rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${
                      isBoosted
                        ? 'border-amber-400/65'
                        : 'border-zinc-800 hover:border-amber-400/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRestaurantId(rest.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="aspect-[4/3] w-full bg-zinc-900 overflow-hidden relative block text-left"
                    >
                      <FoodImage src={item.imageUrl} alt={item.name} />
                      {discountPercent > 0 && (
                        <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-emerald-500 text-zinc-950 text-[10px] font-extrabold font-mono-tabular">
                          {discountPercent}% OFF
                        </span>
                      )}
                    </button>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveRestaurantId(rest.id);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="text-amber-400 hover:text-yellow-300 truncate"
                          >
                            {rest.name}
                          </button>
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span className="truncate">{item.category}</span>
                          {isBoosted && (
                            <>
                              <span aria-hidden="true" className="text-zinc-600">·</span>
                              <span className="text-yellow-300 shrink-0">Sponsored</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-extrabold text-white truncate">{item.name}</h3>
                        {item.description && (
                          <p className="text-xs text-zinc-400 line-clamp-1">{item.description}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800/90">
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="text-base font-extrabold font-mono-tabular text-yellow-400">
                            {formatPkr(hasVarieties ? varieties[0].pricePkr : item.pricePkr)}
                          </span>
                          {compareAtPrice && (
                            <span className="text-xs font-mono-tabular text-zinc-500 line-through">
                              {formatPkr(compareAtPrice)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (hasVarieties) {
                              setActiveRestaurantId(rest.id);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            } else {
                              onAddToCart(rest, item);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          {hasVarieties
                            ? 'Options'
                            : itemQtyInCart > 0
                              ? `Added (${itemQtyInCart})`
                              : 'Add'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredProducts.length > 12 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllProducts((v) => !v)}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#0E0E14] border border-zinc-700 hover:border-amber-400 text-xs font-extrabold text-zinc-200 hover:text-yellow-300 transition-colors"
                >
                  {showAllProducts
                    ? 'Show Fewer Products'
                    : `Show All ${filteredProducts.length} Products`}
                </button>
              </div>
            )}
          </section>
        )}

        {/* 5. Secondary Customer Extras Moved Down Below Stores & Products */}
        {!isCityComingSoon && showWhatsAppButton && hasLiveBannerAds && (
          <section className="rounded-2xl bg-[#0E0E14] border border-zinc-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-400">
                Custom City Delivery · {selectedCity.name} · {whatsappNumber}
              </p>
              <h3 className="text-base font-extrabold text-white">
                Need something from any other local shop?
              </h3>
              <p className="text-xs text-zinc-400">
                Attach a photo or item list, pin your location, and pay item price + delivery from Rs. {rates.customerBaseFeePkr}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWhatsAppOrder?.()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4 stroke-[2.5]" />
              Order on WhatsApp
            </button>
          </section>
        )}

        {/* Customer Order History & Loyalty Tier Section */}
        <section className="space-y-6 pt-6 border-t border-zinc-800">
          {/* Customer Loyalty Tier Status Card */}
          <div className="p-5 bg-[#0E0E14] border border-amber-500/30 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-base font-extrabold text-white">{customerName}</span>
                <LoyaltyBadge
                  tier={loyaltyTier}
                  completedOrders={completedOrdersCount}
                  size="md"
                />
              </div>
              <p className="text-xs font-semibold text-zinc-400">
                {loyaltyTier.perk} ·{' '}
                <span className="font-mono-tabular font-bold text-amber-300">
                  {completedOrdersCount} completed{' '}
                  {completedOrdersCount === 1 ? 'order' : 'orders'}
                </span>
              </p>
            </div>

            <div className="w-full md:w-72 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-zinc-400">
                  {loyaltyTier.nextTierLabel
                    ? `${loyaltyTier.ordersToNext} more completed ${loyaltyTier.ordersToNext === 1 ? 'order' : 'orders'} to ${loyaltyTier.nextTierLabel}`
                    : 'Top Loyalty Tier Unlocked'}
                </span>
                <span className="font-mono-tabular text-yellow-400">
                  {loyaltyTier.progressPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-yellow-300 transition-all duration-500"
                  style={{ width: `${loyaltyTier.progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono-tabular text-zinc-500">
                <span>Bronze (0+)</span>
                <span>Silver (3+)</span>
                <span>Gold (6+)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
                <History className="w-6 h-6 text-yellow-400" />
                Order History
              </h2>
              <p className="text-sm font-semibold text-zinc-400 mt-1">
                Review all your past deliveries and quickly re-order from your favorite shops and kitchens.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0E0E14] border border-zinc-800 rounded-xl">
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${
                    historyFilter === tab.id
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950'
                      : 'text-zinc-400 hover:text-amber-300'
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
                <div className="p-10 bg-[#0E0E14] border border-zinc-800 rounded-2xl text-center text-sm font-semibold text-zinc-400">
                  No orders found in this filter yet. Place your first order above to see it here.
                </div>
              );
            }

            const recentTwoOrders = visibleOrders.slice(0, 2);
            const olderOrders = visibleOrders.slice(2);
            const displayedOrders = showPreviousOrders ? visibleOrders : recentTwoOrders;

            return (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                        className="p-5 bg-[#0E0E14] border border-zinc-800 hover:border-amber-500/45 rounded-2xl flex flex-col justify-between gap-4 shadow-xl transition-colors"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-amber-400">
                                <span className="font-mono-tabular font-extrabold text-yellow-400">
                                  {ord.orderCode}
                                </span>
                                <span aria-hidden="true" className="text-zinc-600">
                                  ·
                                </span>
                                <span>{ord.city}</span>
                                <span aria-hidden="true" className="text-zinc-600">
                                  ·
                                </span>
                                <span className="text-zinc-400">{formattedDate}</span>
                              </div>
                              <h3 className="text-base font-extrabold text-white mt-1 truncate">
                                {ord.restaurantName}
                              </h3>
                            </div>

                            <span
                              className={`text-xs font-extrabold capitalize shrink-0 ${
                                isDelivered ? 'text-emerald-400' : 'text-yellow-400'
                              }`}
                            >
                              {ord.status.replace(/_/g, ' ')}
                            </span>
                          </div>

                          <ul className="space-y-1.5 py-2.5 border-y border-zinc-800 text-xs font-semibold text-zinc-300">
                            {ord.items.map((item, idx) => (
                              <li key={idx} className="flex items-center justify-between gap-2">
                                <span className="truncate">
                                  {item.quantity}× {item.name}
                                </span>
                                <span className="font-mono-tabular font-bold text-zinc-200 shrink-0">
                                  {formatPkr(item.pricePkr * item.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>

                          <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
                            <span>
                              {ord.paymentMethod}
                              {ord.tipPkr ? ` · Tip ${formatPkr(ord.tipPkr)}` : ''}
                              {ord.driverRating ? ` · Rated ${ord.driverRating.toFixed(1)} ★` : ''}
                            </span>
                            <span className="font-mono-tabular text-base font-extrabold text-yellow-400">
                              {formatPkr(ord.totalPkr)}
                            </span>
                          </div>

                          {ord.status === 'cancelled' && (ord.cancellationReason || ord.rejectionReason) && (
                            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs space-y-0.5">
                              <p className="font-extrabold text-rose-300">
                                {ord.cancelledBy === 'customer'
                                  ? 'Cancelled by Customer'
                                  : ord.cancelledBy === 'admin'
                                    ? 'Cancelled by HSP Operations'
                                    : 'Order Rejected by Store'}
                              </p>
                              <p className="font-semibold text-white">
                                Reason: {ord.cancellationReason || ord.rejectionReason}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
                          <button
                            type="button"
                            onClick={() => onReorder(ord)}
                            className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 active:scale-[0.98] inline-flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition-all"
                          >
                            <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
                            Re-order Items
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintHistoryOrder(ord)}
                            title="Print order receipt"
                            className="min-h-[42px] px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-extrabold hover:border-amber-400 hover:text-yellow-300 inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadOrderReceipt(ord)}
                            title="Download order receipt"
                            className="min-h-[42px] px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-extrabold hover:border-amber-400 hover:text-yellow-300 inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                          {!isDelivered && ord.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => onTrackOrder(ord.id)}
                              className="min-h-[42px] px-4 py-2 rounded-xl bg-zinc-900 border border-amber-500/40 text-amber-300 text-xs font-extrabold hover:border-yellow-400 hover:text-yellow-200 transition-colors whitespace-nowrap"
                            >
                              Track Live
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Single-line Previous Orders section so customer screen stays clean (last 2 orders shown by default) */}
                {(olderOrders.length > 0 || hasMorePastOrders) && (
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#0E0E14] border border-zinc-800 no-print">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300 min-w-0 truncate">
                      <History className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="truncate">
                        Previous Orders{' '}
                        <span className="text-zinc-400 font-mono-tabular">
                          ({olderOrders.length > 0 ? `${olderOrders.length} older` : 'more available'})
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {showPreviousOrders && hasMorePastOrders && onLoadMorePastOrders && (
                        <button
                          type="button"
                          disabled={loadingMorePastOrders}
                          onClick={onLoadMorePastOrders}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-amber-400 text-zinc-200 hover:text-yellow-300 text-xs font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          {loadingMorePastOrders ? 'Loading...' : 'Load More'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!showPreviousOrders && olderOrders.length === 0 && hasMorePastOrders && onLoadMorePastOrders) {
                            onLoadMorePastOrders();
                          }
                          setShowPreviousOrders((v) => !v);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-amber-300 hover:bg-amber-500/25 text-xs font-extrabold transition-colors whitespace-nowrap"
                      >
                        {showPreviousOrders ? 'Show Last 2 Only' : 'View Previous Orders'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      </div>

      {/* Floating Gold Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-8 sm:w-96 z-40 no-print">
          <button
            type="button"
            onClick={onOpenCheckout}
            className="w-full px-5 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 shadow-[0_12px_36px_rgba(250,204,21,0.35)] hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-between"
          >
            <span className="inline-flex items-center gap-2 text-sm font-extrabold">
              <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
              Checkout ({cartCount} items)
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
