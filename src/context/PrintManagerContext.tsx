import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, FileText, Printer, Receipt, X } from 'lucide-react';

export type PrintPaperSize = 'a4' | 'a5' | 'letter' | '80mm' | '58mm';

export type PrintDocumentCategory = 'receipt' | 'report' | 'qr' | 'screenshots';

export interface PrintPaperSpec {
  id: PrintPaperSize;
  label: string;
  shortLabel: string;
  dimensions: string;
  pageSizeCss: string;
  marginCss: string;
  previewWidthPx: number;
  isThermal: boolean;
}

export const PRINT_PAPER_SPECS: PrintPaperSpec[] = [
  {
    id: 'a4',
    label: 'A4 Sheet',
    shortLabel: 'A4',
    dimensions: '210 × 297 mm',
    pageSizeCss: 'A4 portrait',
    marginCss: '10mm',
    previewWidthPx: 740,
    isThermal: false,
  },
  {
    id: 'a5',
    label: 'A5 Half Page',
    shortLabel: 'A5',
    dimensions: '148 × 210 mm',
    pageSizeCss: 'A5 portrait',
    marginCss: '8mm',
    previewWidthPx: 540,
    isThermal: false,
  },
  {
    id: 'letter',
    label: 'US Letter',
    shortLabel: 'Letter',
    dimensions: '8.5 × 11 in',
    pageSizeCss: 'letter portrait',
    marginCss: '10mm',
    previewWidthPx: 760,
    isThermal: false,
  },
  {
    id: '80mm',
    label: '80mm Thermal',
    shortLabel: '80mm POS',
    dimensions: '80 mm roll',
    pageSizeCss: '80mm auto',
    marginCss: '3mm',
    previewWidthPx: 320,
    isThermal: true,
  },
  {
    id: '58mm',
    label: '58mm Thermal',
    shortLabel: '58mm Mini',
    dimensions: '58 mm roll',
    pageSizeCss: '58mm auto',
    marginCss: '2mm',
    previewWidthPx: 236,
    isThermal: true,
  },
];

const SPEC_BY_ID: Record<PrintPaperSize, PrintPaperSpec> = PRINT_PAPER_SPECS.reduce(
  (acc, spec) => {
    acc[spec.id] = spec;
    return acc;
  },
  {} as Record<PrintPaperSize, PrintPaperSpec>
);

const DEFAULT_SIZE_BY_CATEGORY: Record<PrintDocumentCategory, PrintPaperSize> = {
  receipt: '80mm',
  report: 'a4',
  qr: 'a4',
  screenshots: 'a4',
};

const STORAGE_PREFIX = 'hsp_print_paper_size_v1_';

function readStoredPaperSize(
  category: PrintDocumentCategory,
  fallback?: PrintPaperSize
): PrintPaperSize {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${category}`);
    if (raw && raw in SPEC_BY_ID) {
      return raw as PrintPaperSize;
    }
  } catch {
    // Ignore storage failures
  }
  return fallback || DEFAULT_SIZE_BY_CATEGORY[category];
}

function saveStoredPaperSize(category: PrintDocumentCategory, size: PrintPaperSize): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${category}`, size);
  } catch {
    // Ignore storage failures
  }
}

export interface PrintJob {
  title: string;
  subtitle?: string;
  category: PrintDocumentCategory;
  defaultSize?: PrintPaperSize;
  content: React.ReactNode;
}

interface PrintManagerContextValue {
  openPrintJob: (job: PrintJob) => void;
  closePrintJob: () => void;
  activeJob: PrintJob | null;
}

const PrintManagerContext = createContext<PrintManagerContextValue>({
  openPrintJob: () => undefined,
  closePrintJob: () => undefined,
  activeJob: null,
});

export function usePrintManager(): PrintManagerContextValue {
  return useContext(PrintManagerContext);
}

const DYNAMIC_PAGE_STYLE_ID = 'hsp-dynamic-page-size';

export function PrintManagerProvider({ children }: { children: React.ReactNode }) {
  const [activeJob, setActiveJob] = useState<PrintJob | null>(null);
  const [selectedSize, setSelectedSize] = useState<PrintPaperSize>('a4');
  const [isPrinting, setIsPrinting] = useState(false);

  const openPrintJob = useCallback((job: PrintJob) => {
    const initialSize = readStoredPaperSize(job.category, job.defaultSize);
    setSelectedSize(initialSize);
    setActiveJob(job);
  }, []);

  const closePrintJob = useCallback(() => {
    setActiveJob(null);
    setIsPrinting(false);
  }, []);

  const handleSelectSize = useCallback(
    (size: PrintPaperSize) => {
      setSelectedSize(size);
      if (activeJob) {
        saveStoredPaperSize(activeJob.category, size);
      }
    },
    [activeJob]
  );

  // Keep body isolation class & dynamic @page size active whenever a print job is open
  // so even Ctrl+P / Cmd+P while previewing prints ONLY the isolated document at the selected size.
  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (!activeJob) {
      document.body.classList.remove('hsp-isolated-printing');
      const existingStyle = document.getElementById(DYNAMIC_PAGE_STYLE_ID);
      if (existingStyle) existingStyle.remove();
      return;
    }

    const spec = SPEC_BY_ID[selectedSize] || SPEC_BY_ID.a4;
    document.body.classList.add('hsp-isolated-printing');

    let styleEl = document.getElementById(DYNAMIC_PAGE_STYLE_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = DYNAMIC_PAGE_STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { @page { size: ${spec.pageSizeCss}; margin: ${spec.marginCss}; } }`;

    return () => {
      document.body.classList.remove('hsp-isolated-printing');
      const el = document.getElementById(DYNAMIC_PAGE_STYLE_ID);
      if (el) el.remove();
    };
  }, [activeJob, selectedSize]);

  // Escape key closes the print preview modal
  useEffect(() => {
    if (!activeJob) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePrintJob();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeJob, closePrintJob]);

  const handleTriggerPrint = useCallback(() => {
    if (!activeJob || typeof window === 'undefined') return;
    const prevTitle = document.title;
    const cleanTitle = activeJob.title.trim() || 'HSP-delivery-Document';
    document.title = cleanTitle;
    setIsPrinting(true);

    const restore = () => {
      document.title = prevTitle;
      setIsPrinting(false);
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);

    // Wait two frames so the isolated portal & dynamic @page stylesheet are fully committed
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
        // Fallback cleanup if browser does not fire afterprint
        window.setTimeout(() => {
          document.title = prevTitle;
          setIsPrinting(false);
          window.removeEventListener('afterprint', restore);
        }, 1200);
      });
    });
  }, [activeJob]);

  const activeSpec = SPEC_BY_ID[selectedSize] || SPEC_BY_ID.a4;

  const docClassName = useMemo(() => {
    return [
      'hsp-print-doc',
      `hsp-print-size-${activeSpec.id}`,
      activeSpec.isThermal ? 'hsp-print-thermal' : 'hsp-print-sheet',
    ].join(' ');
  }, [activeSpec]);

  const contextValue = useMemo(
    () => ({ openPrintJob, closePrintJob, activeJob }),
    [openPrintJob, closePrintJob, activeJob]
  );

  const canPortal = typeof document !== 'undefined' && Boolean(document.body);

  return (
    <PrintManagerContext.Provider value={contextValue}>
      {children}

      {/* 1. Dedicated Isolated Print Portal (Hidden on screen; the ONLY visible element during @media print) */}
      {canPortal &&
        activeJob &&
        createPortal(
          <div id="hsp-isolated-print-root" aria-hidden="true">
            <div className={docClassName}>{activeJob.content}</div>
          </div>,
          document.body
        )}

      {/* 2. On-Screen Print Size Picker & Live Isolated Preview Modal (Never printed itself) */}
      {canPortal &&
        activeJob &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 no-print"
            onClick={closePrintJob}
            role="dialog"
            aria-modal="true"
            aria-label="Print size and isolated preview"
          >
            <div
              className="w-full max-w-4xl max-h-[92vh] bg-[#0E0E14] border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-4 sm:px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0 bg-[#111119]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 text-yellow-400 flex items-center justify-center shrink-0">
                    {activeJob.category === 'receipt' ? (
                      <Receipt className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                      Print Setup &amp; Paper Size
                    </h2>
                    <p className="text-xs text-zinc-400 truncate">
                      {activeJob.subtitle || activeJob.title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closePrintJob}
                  className="p-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white hover:border-amber-400 shrink-0"
                  aria-label="Close print preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Paper Size Selector Strip */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-800 bg-[#0A0A10] shrink-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                    Select Paper Size
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Strict Single-Document Mode (Zero QR or Screenshot Attachment)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PRINT_PAPER_SPECS.map((spec) => {
                    const isSelected = spec.id === selectedSize;
                    return (
                      <button
                        key={spec.id}
                        type="button"
                        onClick={() => handleSelectSize(spec.id)}
                        className={`px-3 py-2 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-400 text-white shadow-sm'
                            : 'bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold">{spec.shortLabel}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-yellow-400 shrink-0" />}
                        </div>
                        <p className="text-[10px] font-mono-tabular text-zinc-400 mt-0.5">
                          {spec.dimensions}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Isolated Paper Preview Area */}
              <div className="flex-1 overflow-auto p-4 sm:p-6 bg-zinc-950/90">
                <div className="flex justify-center">
                  <div
                    style={{
                      width: '100%',
                      maxWidth: `${activeSpec.previewWidthPx}px`,
                    }}
                    className={`bg-white text-slate-900 rounded-lg border border-slate-300 shadow-2xl transition-all duration-200 ${
                      activeSpec.isThermal ? 'p-3' : 'p-5 sm:p-7'
                    }`}
                  >
                    <div className={docClassName}>{activeJob.content}</div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-4 sm:px-6 py-3.5 border-t border-zinc-800 bg-[#111119] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <p className="text-xs text-zinc-400">
                  Selected:{' '}
                  <strong className="text-white">
                    {activeSpec.label} ({activeSpec.dimensions})
                  </strong>
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closePrintJob}
                    className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-zinc-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isPrinting}
                    onClick={handleTriggerPrint}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-60 shadow-sm whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4 stroke-[2.5]" />
                    {isPrinting ? 'Opening Print Dialog...' : `Print Now (${activeSpec.shortLabel})`}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </PrintManagerContext.Provider>
  );
}
