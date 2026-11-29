import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Megaphone, Store } from 'lucide-react';
import { AdCampaign, MenuItem, Restaurant } from '../types';
import { formatPkr } from '../data/pakistanData';
import { isAdCampaignCurrentlyLive } from '../utils/advertising';

interface MarketplaceAdBannerProps {
  campaigns: AdCampaign[];
  restaurants: Restaurant[];
  menuItems: MenuItem[];
  cityName: string;
  maxSlides?: number;
  onOpenStore: (restaurantId: string) => void;
  onQuickAddItem?: (restaurant: Restaurant, item: MenuItem) => void;
}

export function MarketplaceAdBanner({
  campaigns,
  restaurants,
  menuItems,
  cityName,
  maxSlides = 5,
  onOpenStore,
  onQuickAddItem,
}: MarketplaceAdBannerProps) {
  const liveBanners = useMemo(() => {
    const nowMs = Date.now();
    const filtered = campaigns.filter(
      (c) =>
        c.placement === 'banner' &&
        isAdCampaignCurrentlyLive(c, nowMs) &&
        (!cityName || c.city.toLowerCase() === cityName.toLowerCase())
    );
    return filtered.slice(0, Math.max(1, maxSlides));
  }, [campaigns, cityName, maxSlides]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (activeIndex >= liveBanners.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, liveBanners.length]);

  useEffect(() => {
    if (liveBanners.length <= 1 || paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % liveBanners.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [liveBanners.length, paused]);

  if (liveBanners.length === 0) return null;

  const current = liveBanners[activeIndex] || liveBanners[0];
  const matchedStore = restaurants.find((r) => r.id === current.restaurantId);
  const matchedItem = current.targetMenuItemId
    ? menuItems.find((m) => m.id === current.targetMenuItemId)
    : undefined;
  const imgSrc =
    (!failedImages[current.id] && (current.bannerImageUrl || matchedItem?.imageUrl || matchedStore?.coverImage)) ||
    '';

  const handlePrimaryAction = () => {
    if (matchedStore && matchedItem && onQuickAddItem) {
      onOpenStore(matchedStore.id);
    } else if (matchedStore) {
      onOpenStore(matchedStore.id);
    }
  };

  return (
    <section
      aria-label="Sponsored Promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative rounded-2xl overflow-hidden border border-amber-500/35 bg-[#0E0E14] shadow-xl"
    >
      <div className="relative min-h-[200px] sm:min-h-[240px] flex items-end">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={current.headline}
            referrerPolicy="no-referrer"
            onError={() => setFailedImages((prev) => ({ ...prev, [current.id]: true }))}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/20 via-zinc-900 to-[#09090D] flex items-center justify-end pr-10">
            <Megaphone className="w-24 h-24 text-amber-400/15" />
          </div>
        )}

        {/* Measured Scrim for WCAG AA Legibility across all image luminances */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#07070A]/95 via-[#07070A]/75 to-[#07070A]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07070A]/90 via-transparent to-transparent" />

        <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
              <span>Sponsored</span>
              <span aria-hidden="true" className="text-zinc-500">·</span>
              <span className="text-zinc-200 inline-flex items-center gap-1">
                <Store className="w-3.5 h-3.5 text-yellow-400" />
                {current.restaurantName}
              </span>
              {matchedItem && (
                <>
                  <span aria-hidden="true" className="text-zinc-500">·</span>
                  <span className="text-yellow-300 font-mono-tabular">
                    {matchedItem.name} ({formatPkr(matchedItem.pricePkr)})
                  </span>
                </>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl lg:text-3xl font-display font-extrabold text-white leading-tight">
              {current.headline}
            </h2>

            {current.tagline && (
              <p className="text-xs sm:text-sm text-zinc-200 max-w-xl leading-relaxed">
                {current.tagline}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {matchedStore && matchedItem && onQuickAddItem && (
              <button
                type="button"
                onClick={() => onQuickAddItem(matchedStore, matchedItem)}
                className="px-4 py-2.5 min-h-[42px] rounded-xl bg-zinc-950/85 border border-amber-400/50 text-yellow-300 text-xs font-extrabold hover:bg-zinc-900 whitespace-nowrap shrink-0"
              >
                Add · {formatPkr(matchedItem.pricePkr)}
              </button>
            )}
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="btn-shimmer inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold shadow-sm shadow-amber-500/25 hover:brightness-105 whitespace-nowrap shrink-0"
            >
              <span>{current.ctaLabel || 'Visit Store'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Slide Controls */}
        {liveBanners.length > 1 && (
          <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + liveBanners.length) % liveBanners.length)
              }
              aria-label="Previous sponsored banner"
              className="w-8 h-8 rounded-lg bg-zinc-950/75 border border-zinc-700/80 text-zinc-200 hover:border-amber-400 hover:text-yellow-300 flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-mono-tabular text-zinc-200 bg-zinc-950/75 border border-zinc-800 px-2 py-1 rounded-lg">
              {activeIndex + 1}/{liveBanners.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % liveBanners.length)}
              aria-label="Next sponsored banner"
              className="w-8 h-8 rounded-lg bg-zinc-950/75 border border-zinc-700/80 text-zinc-200 hover:border-amber-400 hover:text-yellow-300 flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Slim Progress Indicator Bar */}
      {liveBanners.length > 1 && (
        <div className="flex items-center gap-1.5 px-5 py-2.5 bg-[#09090D] border-t border-zinc-800/80">
          {liveBanners.map((ad, idx) => (
            <button
              key={ad.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Show banner ${idx + 1}: ${ad.headline}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === activeIndex
                  ? 'w-8 bg-yellow-400'
                  : 'w-2.5 bg-zinc-700 hover:bg-zinc-500'
              }`}
            />
          ))}
          <span className="ml-auto text-[11px] text-zinc-400 truncate">
            {current.restaurantName} · {current.city}
          </span>
        </div>
      )}
    </section>
  );
}
