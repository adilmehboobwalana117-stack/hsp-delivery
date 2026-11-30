import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Maximize2,
  Printer,
  ShoppingBag,
  Smartphone,
  Store,
  X,
} from 'lucide-react';
import { usePrintManager } from '../context/PrintManagerContext';
import { PrintableScreenshotsSheet } from './PrintableDocuments';

interface ScreenshotItem {
  id: 'customer' | 'business';
  roleLabel: string;
  title: string;
  subtitle: string;
  imageSrc: string;
  downloadFilename: string;
  highlights: string[];
  accentBorder: string;
  accentText: string;
}

const APP_SCREENSHOTS: ScreenshotItem[] = [
  {
    id: 'customer',
    roleLabel: 'Customer App View',
    title: 'Customer Ordering & Live GPS Tracking',
    subtitle:
      'Browse local Hasilpur & Pakistan restaurants, groceries, pharmacies, place 1-tap COD / JazzCash / EasyPaisa orders, and track riders live.',
    imageSrc: '/screenshots/customer-app.jpg',
    downloadFilename: 'hsp-delivery-customer-app-screenshot.jpg',
    highlights: [
      'Restaurants, Groceries, Pharmacy & Bakery',
      'Live Rider GPS Map & Real-Time ETA',
      'COD, JazzCash, EasyPaisa & WhatsApp Order',
    ],
    accentBorder: 'border-amber-500/40',
    accentText: 'text-yellow-400',
  },
  {
    id: 'business',
    roleLabel: 'Business Owner Portal',
    title: 'Merchant Orders, Menu & Daily Payouts',
    subtitle:
      'Receive instant 15-second ringing order alerts, accept or reject orders in one tap, edit live prices/items, and track delivered payouts.',
    imageSrc: '/screenshots/business-owner-app.jpg',
    downloadFilename: 'hsp-delivery-business-owner-screenshot.jpg',
    highlights: [
      'Live Incoming Order Alerts & 1-Tap Accept',
      'Menu Pricing, Varieties & Store Hours Control',
      'Daily Revenue, COD & Online Payout Ledger',
    ],
    accentBorder: 'border-emerald-500/40',
    accentText: 'text-emerald-400',
  },
];

interface AppScreenshotsGalleryProps {
  compact?: boolean;
  heading?: string;
  subheading?: string;
}

export function AppScreenshotsGallery({
  compact = false,
  heading = 'App Screenshots — Customer & Business Owner',
  subheading = 'Preview the mobile interface for Customers and Business Owners or download high-resolution 9:16 screenshots for Google Play Store listing.',
}: AppScreenshotsGalleryProps) {
  const { openPrintJob } = usePrintManager();
  const [lightboxItem, setLightboxItem] = useState<ScreenshotItem | null>(null);

  const handleDownload = async (item: ScreenshotItem) => {
    try {
      const response = await fetch(item.imageSrc);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = item.downloadFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const link = document.createElement('a');
      link.href = item.imageSrc;
      link.download = item.downloadFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handlePrintScreenshots = (items: ScreenshotItem[], sheetTitle?: string) => {
    const isSingle = items.length === 1;
    openPrintJob({
      title: isSingle
        ? `HSP-delivery-Screenshot-${items[0].id}`
        : 'HSP-delivery-App-Screenshots',
      subtitle: sheetTitle || (isSingle ? items[0].title : 'App Screenshots Preview Sheet'),
      category: 'screenshots',
      defaultSize: 'a4',
      content: (
        <PrintableScreenshotsSheet
          items={items}
          heading={sheetTitle || heading}
        />
      ),
    });
  };

  return (
    <>
      <section className="bg-[#0E0E14] border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl no-print">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-yellow-400 inline-flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              Play Store &amp; App Previews · 9:16 Mobile HD
            </p>
            <h3 className="text-base sm:text-lg font-display font-extrabold text-white">
              {heading}
            </h3>
            <p className="text-xs font-medium text-zinc-400 max-w-2xl leading-relaxed">
              {subheading}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handlePrintScreenshots(APP_SCREENSHOTS, heading)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400 hover:text-yellow-300 transition-colors shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            Print Screenshots
          </button>
        </div>

        <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-2'} gap-5`}>
          {APP_SCREENSHOTS.map((shot) => (
            <div
              key={shot.id}
              className={`rounded-2xl bg-[#09090E] border ${shot.accentBorder} p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5 items-center sm:items-stretch`}
            >
              {/* Mobile Frame Preview */}
              <button
                type="button"
                onClick={() => setLightboxItem(shot)}
                className="group relative w-[168px] sm:w-[178px] aspect-[9/16] shrink-0 rounded-[22px] overflow-hidden border-2 border-zinc-700 bg-zinc-950 shadow-2xl focus:outline-none focus:border-amber-400"
                title={`Enlarge ${shot.roleLabel} screenshot`}
              >
                <img
                  src={shot.imageSrc}
                  alt={shot.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-2.5 flex items-center justify-between opacity-95">
                  <span className="text-[10px] font-extrabold text-white">
                    Tap to Zoom
                  </span>
                  <Maximize2 className="w-3.5 h-3.5 text-yellow-300" />
                </div>
              </button>

              {/* Details & Download */}
              <div className="flex-1 flex flex-col justify-between gap-3.5 text-center sm:text-left min-w-0">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
                    {shot.id === 'customer' ? (
                      <ShoppingBag className={`w-3.5 h-3.5 ${shot.accentText}`} />
                    ) : (
                      <Store className={`w-3.5 h-3.5 ${shot.accentText}`} />
                    )}
                    <span className={shot.accentText}>{shot.roleLabel}</span>
                  </div>

                  <h4 className="text-sm sm:text-base font-extrabold text-white leading-snug">
                    {shot.title}
                  </h4>

                  <p className="text-xs font-medium text-zinc-400 leading-relaxed">
                    {shot.subtitle}
                  </p>

                  <ul className="space-y-1.5 pt-1 text-left">
                    {shot.highlights.map((hl) => (
                      <li
                        key={hl}
                        className="flex items-start gap-2 text-[11px] font-semibold text-zinc-300"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 no-print">
                  <button
                    type="button"
                    onClick={() => handleDownload(shot)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 transition-all shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintScreenshots([shot], shot.title)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400 hover:text-yellow-300 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5 text-amber-400" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxItem(shot)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400 hover:text-yellow-300 transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    Zoom
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Full-Size Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-w-md w-full bg-[#0E0E14] border border-amber-500/40 rounded-2xl p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className={`text-[11px] font-extrabold uppercase tracking-wider ${lightboxItem.accentText}`}>
                  {lightboxItem.roleLabel}
                </p>
                <h4 className="text-sm font-extrabold text-white">{lightboxItem.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white hover:border-amber-400"
                aria-label="Close screenshot preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mx-auto max-h-[70vh] aspect-[9/16] rounded-2xl overflow-hidden border border-zinc-700 bg-zinc-950">
              <img
                src={lightboxItem.imageSrc}
                alt={lightboxItem.title}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = lightboxItem;
                  setLightboxItem(null);
                  handlePrintScreenshots([target], target.title);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400 hover:text-yellow-300"
              >
                <Printer className="w-3.5 h-3.5 text-amber-400" />
                Print Screenshot
              </button>
              <button
                type="button"
                onClick={() => handleDownload(lightboxItem)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                Download HD JPG
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
