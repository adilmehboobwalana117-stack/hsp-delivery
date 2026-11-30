import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  ImageDown,
  Printer,
  Scale,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { usePrintManager } from '../context/PrintManagerContext';
import { PrintableQRPoster } from './PrintableDocuments';
import { PolicyModalTab } from './CancellationPolicyModal';
import { AppScreenshotsGallery } from './AppScreenshotsGallery';
import { BrandedHSPQRCode, downloadBrandedQRPng } from './BrandedHSPQRCode';
import { getPublicAppDownloadUrl } from '../utils/appDownload';

interface QRDownloadFooterProps {
  onOpenRoleSetup: () => void;
  onOpenPolicy?: (tab: PolicyModalTab) => void;
}

export function QRDownloadFooter({ onOpenRoleSetup, onOpenPolicy }: QRDownloadFooterProps) {
  const { isInstallable, isInstalled, install, openInstallModal } = usePWAInstall();
  const { openPrintJob } = usePrintManager();
  const qrSvgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedQrPng, setSavedQrPng] = useState(false);

  const downloadUrl = getPublicAppDownloadUrl();

  const handleDirectInstall = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        onOpenRoleSetup();
        return;
      }
    }
    openInstallModal('button');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(downloadUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadQRImage = async () => {
    const ok = await downloadBrandedQRPng(qrSvgRef.current, downloadUrl);
    if (ok) {
      setSavedQrPng(true);
      window.setTimeout(() => setSavedQrPng(false), 2400);
    }
  };

  const handlePrintQRPoster = () => {
    openPrintJob({
      title: 'HSP-delivery-QR-Download-Poster',
      subtitle: 'Standalone Branded HSP delivery QR Poster',
      category: 'qr',
      defaultSize: 'a4',
      content: <PrintableQRPoster downloadUrl={downloadUrl} />,
    });
  };

  return (
    <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-24 lg:pb-10 pt-2 space-y-4 no-print">
      <AppScreenshotsGallery
        compact
        heading="App Screenshots for Customers & Business Owners"
        subheading="See how Customers browse & track live deliveries and how Business Owners manage incoming orders, menus, and daily payouts."
      />
      <div className="rounded-2xl bg-[#0D0D14] border border-amber-500/25 p-5 sm:p-6 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-xl">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="p-2.5 rounded-2xl bg-white border-2 border-amber-400 shadow-md shrink-0">
            <BrandedHSPQRCode
              svgRef={qrSvgRef}
              value={downloadUrl}
              size={136}
              className="block"
            />
          </div>

          <div className="space-y-1.5 max-w-lg">
            <p className="text-xs font-semibold text-amber-400 inline-flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              Direct QR App Install · Android &amp; iOS
            </p>
            <h3 className="text-base sm:text-lg font-display font-extrabold text-white">
              Scan QR to Install HSP delivery
            </h3>
            <p className="text-xs font-medium text-zinc-400 leading-relaxed">
              Point any Android or iPhone camera at the HSP delivery QR code to open the Instant
              Install Screen directly — for{' '}
              <span className="text-amber-300 font-semibold">Customer</span>,{' '}
              <span className="text-amber-300 font-semibold">Rider</span>,{' '}
              <span className="text-amber-300 font-semibold">Staff / Manager</span>, or{' '}
              <span className="text-amber-300 font-semibold">Business Owner</span>.
            </p>
            <p className="text-[11px] font-mono-tabular text-zinc-500 break-all pt-0.5">
              {downloadUrl}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2 shrink-0 no-print">
          {!isInstalled && (
            <button
              type="button"
              onClick={handleDirectInstall}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 transition-all shadow-sm whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              Install App
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadQRImage}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400/60 hover:text-amber-200 transition-colors whitespace-nowrap"
          >
            {savedQrPng ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <ImageDown className="w-3.5 h-3.5 text-amber-400" />
            )}
            {savedQrPng ? 'QR Saved' : 'Save QR PNG'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400/60 hover:text-amber-200 transition-colors whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-amber-400" />
            )}
            {copied ? 'Link Copied' : 'Copy Link'}
          </button>
          <button
            type="button"
            onClick={handlePrintQRPoster}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400/60 hover:text-amber-200 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            Print QR Poster
          </button>
        </div>
      </div>

      {/* Platform Policies Strip (Customer Cancellation, Business Owner Policy & Privacy) */}
      {onOpenPolicy && (
        <div className="rounded-xl bg-[#0B0B11] border border-zinc-800/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
          <span className="text-[11px] font-semibold text-zinc-500">
            HSP delivery · Platform Policies &amp; Compliance
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPolicy('customer')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-amber-400/60 hover:text-yellow-300 font-bold text-[11px] transition-colors"
            >
              <FileText className="w-3 h-3 text-amber-400" />
              Customer Cancellation Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('business')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-amber-400/60 hover:text-yellow-300 font-bold text-[11px] transition-colors"
            >
              <Store className="w-3 h-3 text-amber-400" />
              Business Owner Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('privacy')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-amber-400/60 hover:text-yellow-300 font-bold text-[11px] transition-colors"
            >
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('terms')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-amber-400/60 hover:text-yellow-300 font-bold text-[11px] transition-colors"
            >
              <Scale className="w-3 h-3 text-amber-400" />
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('deletion')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-rose-500/35 text-rose-300 hover:border-rose-400 font-bold text-[11px] transition-colors"
            >
              <Trash2 className="w-3 h-3 text-rose-400" />
              Delete Account
            </button>
          </div>
        </div>
      )}
    </footer>
  );
}
