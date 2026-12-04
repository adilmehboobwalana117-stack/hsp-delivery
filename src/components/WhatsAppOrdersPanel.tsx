import React, { useMemo, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  ExternalLink,
  Link2,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  Search,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { DeliveryRates, Order, OrderStatus, Rider } from '../types';
import { formatPkr } from '../data/pakistanData';
import {
  isFreeDeliveryOrder,
  resolveGuaranteedRiderDeliveryPayPkr,
} from '../utils/pricing';
import { formatWhatsAppUrl } from '../utils/hash';

interface WhatsAppOrdersPanelProps {
  orders: Order[];
  riders: Rider[];
  liveDeliveryRates: DeliveryRates;
  highlightedWaOrderId?: string | null;
  canManageOrders: boolean;
  onClearHighlightedWaOrder?: () => void;
  onConfirmWhatsAppOrder?: (orderId: string, itemPricePkr?: number) => Promise<void>;
  onRejectWhatsAppOrder?: (orderId: string, reason: string) => Promise<void>;
  onAssignRiderToOrder: (orderId: string, riderId: string) => Promise<void>;
  onUpdateOrderStatus?: (orderId: string, status: OrderStatus) => Promise<void>;
  onMarkWhatsAppAmountAlreadyPaid?: (orderId: string) => Promise<void>;
  onImportWhatsAppOrderLink?: (
    rawLinkOrId: string
  ) => Promise<{ ok: boolean; message: string; orderId?: string }>;
  onPrintOrderSlip: (order: Order) => void;
  onPreviewPhoto: (photoUrl: string) => void;
}

type WaFilterKey = 'all' | 'pending' | 'confirmed' | 'active' | 'delivered' | 'cancelled';

const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Pending Confirmation',
  confirmed: 'Confirmed · Awaiting Rider',
  preparing: 'Preparing',
  picked_up: 'Picked Up',
  on_the_way: 'On The Way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const WhatsAppOrdersPanel: React.FC<WhatsAppOrdersPanelProps> = ({
  orders,
  riders,
  liveDeliveryRates,
  highlightedWaOrderId = null,
  canManageOrders,
  onClearHighlightedWaOrder,
  onConfirmWhatsAppOrder,
  onRejectWhatsAppOrder,
  onAssignRiderToOrder,
  onUpdateOrderStatus,
  onMarkWhatsAppAmountAlreadyPaid,
  onImportWhatsAppOrderLink,
  onPrintOrderSlip,
  onPreviewPhoto,
}) => {
  const [filter, setFilter] = useState<WaFilterKey>('all');
  const [search, setSearch] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [linkStatus, setLinkStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [importingLink, setImportingLink] = useState(false);

  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [riderDrafts, setRiderDrafts] = useState<Record<string, string>>({});
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [markingPaidId, setMarkingPaidId] = useState<string | null>(null);

  const whatsappOrders = useMemo(() => {
    const waOnly = orders.filter(
      (o) =>
        o.orderSource === 'whatsapp' ||
        (highlightedWaOrderId !== null && o.id === highlightedWaOrderId)
    );
    return waOnly.sort((a, b) => {
      if (highlightedWaOrderId) {
        if (a.id === highlightedWaOrderId) return -1;
        if (b.id === highlightedWaOrderId) return 1;
      }
      if (a.status === 'placed' && b.status !== 'placed') return -1;
      if (b.status === 'placed' && a.status !== 'placed') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [orders, highlightedWaOrderId]);

  const counts = useMemo(() => {
    let pending = 0;
    let confirmed = 0;
    let active = 0;
    let delivered = 0;
    let cancelled = 0;
    for (const o of whatsappOrders) {
      if (o.status === 'placed') pending += 1;
      else if (o.status === 'confirmed') confirmed += 1;
      else if (o.status === 'preparing' || o.status === 'picked_up' || o.status === 'on_the_way') {
        active += 1;
      } else if (o.status === 'delivered') delivered += 1;
      else if (o.status === 'cancelled') cancelled += 1;
    }
    return {
      all: whatsappOrders.length,
      pending,
      confirmed,
      active,
      delivered,
      cancelled,
    };
  }, [whatsappOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return whatsappOrders.filter((o) => {
      if (highlightedWaOrderId && o.id === highlightedWaOrderId && !q && filter === 'all') {
        return true;
      }
      if (filter === 'pending' && o.status !== 'placed') return false;
      if (filter === 'confirmed' && o.status !== 'confirmed') return false;
      if (
        filter === 'active' &&
        o.status !== 'preparing' &&
        o.status !== 'picked_up' &&
        o.status !== 'on_the_way'
      ) {
        return false;
      }
      if (filter === 'delivered' && o.status !== 'delivered') return false;
      if (filter === 'cancelled' && o.status !== 'cancelled') return false;

      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone || '').toLowerCase().includes(q) ||
        o.deliveryAddress.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        (o.whatsappItemNote || '').toLowerCase().includes(q) ||
        (o.deliveryNotes || '').toLowerCase().includes(q)
      );
    });
  }, [whatsappOrders, filter, search, highlightedWaOrderId]);

  const highlightedOrderMissing = Boolean(
    highlightedWaOrderId && !whatsappOrders.some((o) => o.id === highlightedWaOrderId)
  );

  const handleOpenPastedLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onImportWhatsAppOrderLink || !linkInput.trim()) return;
    setImportingLink(true);
    setLinkStatus(null);
    try {
      const res = await onImportWhatsAppOrderLink(linkInput.trim());
      setLinkStatus({ ok: res.ok, text: res.message });
      if (res.ok) {
        setLinkInput('');
        setFilter('all');
        setSearch('');
      }
    } finally {
      setImportingLink(false);
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('en-PK', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <section className="space-y-5 no-print">
      {/* Top Workspace Header + 4 Tabular Metrics */}
      <div className="bg-[#0E0E14] border border-emerald-500/35 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
              <MessageCircle className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-white">
                WhatsApp Orders Desk
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                Review incoming WhatsApp order links, set optional item prices, confirm &amp; notify riders, and manage delivery completion.
              </p>
            </div>
          </div>

          {highlightedWaOrderId && onClearHighlightedWaOrder && (
            <button
              type="button"
              onClick={onClearHighlightedWaOrder}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:border-amber-400 hover:text-yellow-300 inline-flex items-center gap-1.5 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Clear Link Focus
            </button>
          )}
        </div>

        {/* Single-Elevation KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl bg-zinc-950/90 border border-emerald-500/30 p-3.5">
            <p className="text-xs font-medium text-zinc-400">Pending Confirmation</p>
            <p className="text-2xl font-mono-tabular font-extrabold text-emerald-400 mt-1">
              {counts.pending}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-950/90 border border-zinc-800 p-3.5">
            <p className="text-xs font-medium text-zinc-400">Confirmed · Awaiting Rider</p>
            <p className="text-2xl font-mono-tabular font-extrabold text-yellow-400 mt-1">
              {counts.confirmed}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-950/90 border border-zinc-800 p-3.5">
            <p className="text-xs font-medium text-zinc-400">Active / On Delivery</p>
            <p className="text-2xl font-mono-tabular font-extrabold text-sky-400 mt-1">
              {counts.active}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-950/90 border border-zinc-800 p-3.5">
            <p className="text-xs font-medium text-zinc-400">Delivered</p>
            <p className="text-2xl font-mono-tabular font-extrabold text-white mt-1">
              {counts.delivered}
            </p>
          </div>
        </div>

        {/* Paste / Open Any WhatsApp Order Link or Order Code */}
        {onImportWhatsAppOrderLink && (
          <form
            onSubmit={handleOpenPastedLink}
            className="pt-4 border-t border-zinc-800/80 space-y-2"
          >
            <label
              htmlFor="hsp-paste-wa-link"
              className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5 text-emerald-400" />
              Open a WhatsApp Order Link or Code Directly
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="hsp-paste-wa-link"
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="Paste WhatsApp order link (https://.../?waOrder=...) or code (HSP-WA-1234)"
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs sm:text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={importingLink || !linkInput.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
              >
                <MessageCircle className="w-4 h-4 stroke-[2.5]" />
                {importingLink ? 'Opening...' : 'Open WhatsApp Order'}
              </button>
            </div>
            {linkStatus && (
              <p
                className={`text-xs font-semibold ${
                  linkStatus.ok ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {linkStatus.text}
              </p>
            )}
          </form>
        )}
      </div>

      {/* Diagnostic Banner if a Linked Order ID Wasn't Found */}
      {highlightedOrderMissing && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/40 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-bold text-amber-300">
              WhatsApp Order Link Not Found in Live Sync ({highlightedWaOrderId})
            </p>
            <p className="text-xs text-zinc-300 leading-relaxed max-w-2xl">
              This link may have been created before self-contained WhatsApp links were enabled or by a guest without Google Sign-In. Ask the customer to generate a fresh WhatsApp order link, or paste the full WhatsApp message above.
            </p>
          </div>
          {onClearHighlightedWaOrder && (
            <button
              type="button"
              onClick={onClearHighlightedWaOrder}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:text-white"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Filter Tabs + Search Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'pending', label: `Pending (${counts.pending})` },
              { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
              { id: 'active', label: `On Delivery (${counts.active})` },
              { id: 'delivered', label: `Delivered (${counts.delivered})` },
              { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
            ] as Array<{ id: WaFilterKey; label: string }>
          ).map((item) => {
            const isActive = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                  isActive
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                    : 'bg-[#0E0E14] text-zinc-300 border-zinc-800 hover:border-emerald-500/50 hover:text-emerald-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search WhatsApp orders..."
            className="w-full min-h-[40px] pl-10 pr-8 py-2 rounded-xl bg-[#0E0E14] border border-zinc-800 text-xs font-semibold text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear WhatsApp order search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* WhatsApp Order List or Clean Empty State */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl bg-[#0E0E14] border border-zinc-800 p-8 sm:p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
            <MessageCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-display font-bold text-white">
            {whatsappOrders.length === 0
              ? 'No WhatsApp Orders Yet'
              : 'No WhatsApp Orders Match This Filter'}
          </h3>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto">
            {whatsappOrders.length === 0
              ? 'When customers submit a WhatsApp Custom Order or send you a WhatsApp order link, it will appear right here for instant confirmation and rider dispatch.'
              : 'Try switching to the All filter or clearing your search query.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredOrders.map((ord) => {
            const isHighlighted = highlightedWaOrderId === ord.id;
            const priceDraft =
              priceDrafts[ord.id] ?? (ord.subtotalPkr > 0 ? String(ord.subtotalPkr) : '');
            const isRejectOpen = rejectingId === ord.id;
            const mapsUrl = `https://www.google.com/maps?q=${ord.deliveryLat},${ord.deliveryLng}`;
            const replyUrl = ord.customerPhone
              ? formatWhatsAppUrl(
                  ord.customerPhone,
                  `Assalam-o-Alaikum ${ord.customerName}, update on your HSP delivery WhatsApp Order ${ord.orderCode}: `
                )
              : null;

            const availableRiders = [
              ...riders.filter((r) => r.status === 'available' && r.city === ord.city),
              ...riders.filter((r) => r.status === 'available' && r.city !== ord.city),
              ...riders.filter((r) => r.status !== 'available'),
            ];
            const selectedRiderId = riderDrafts[ord.id] ?? ord.riderId ?? availableRiders[0]?.id ?? '';

            const isActiveFlow =
              ord.status === 'confirmed' ||
              ord.status === 'preparing' ||
              ord.status === 'picked_up' ||
              ord.status === 'on_the_way';

            return (
              <article
                key={ord.id}
                className={`rounded-2xl bg-[#0E0E14] border p-5 space-y-4 transition-colors ${
                  isHighlighted
                    ? 'border-yellow-400 ring-2 ring-yellow-400/25'
                    : ord.status === 'placed'
                      ? 'border-emerald-500/45'
                      : 'border-zinc-800'
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-mono-tabular font-extrabold text-yellow-400">
                        {ord.orderCode}
                      </span>
                      <span className="text-zinc-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-bold ${
                          ord.status === 'placed'
                            ? 'text-emerald-400'
                            : ord.status === 'cancelled'
                              ? 'text-rose-400'
                              : ord.status === 'delivered'
                                ? 'text-zinc-300'
                                : 'text-amber-300'
                        }`}
                      >
                        {STATUS_LABELS[ord.status] || ord.status}
                      </span>
                      {isHighlighted && (
                        <>
                          <span className="text-zinc-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-bold text-yellow-300">Opened from Link</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-display font-bold text-white truncate">
                      {ord.customerName}
                    </h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {ord.customerPhone && (
                        <a
                          href={`tel:${ord.customerPhone.replace(/\s+/g, '')}`}
                          className="font-mono-tabular font-bold text-amber-300 hover:underline inline-flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {ord.customerPhone}
                        </a>
                      )}
                      {replyUrl && (
                        <a
                          href={replyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-emerald-400 hover:underline inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Reply on WhatsApp
                        </a>
                      )}
                      <span className="text-zinc-500 font-mono-tabular">
                        {formatTimestamp(ord.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-medium text-zinc-400">Delivery Fee</p>
                    <p className="text-base font-mono-tabular font-extrabold text-yellow-400">
                      {isFreeDeliveryOrder(ord) ? 'FREE' : formatPkr(ord.deliveryFeePkr)}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-zinc-400">
                      {(ord.distanceKm ?? 3).toFixed(1)} km · Rider{' '}
                      <span className="text-emerald-400 font-bold">
                        +{formatPkr(resolveGuaranteedRiderDeliveryPayPkr(ord, liveDeliveryRates))}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Item Photo, Customer Note & GPS Pin */}
                <div className="flex flex-col sm:flex-row gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800/90">
                  {ord.whatsappItemPhoto && (
                    <button
                      type="button"
                      onClick={() => onPreviewPhoto(ord.whatsappItemPhoto!)}
                      className="shrink-0 group relative rounded-lg overflow-hidden border border-emerald-500/45 hover:border-yellow-400 w-full sm:w-28 h-32 sm:h-28 bg-black/60 transition-colors"
                      title="Tap to open full-screen item photo"
                    >
                      <img
                        src={ord.whatsappItemPhoto}
                        alt="WhatsApp order attached item"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute bottom-1 right-1 px-2 py-0.5 rounded bg-zinc-950/90 border border-amber-400/50 text-[10px] font-extrabold text-yellow-300">
                        Open Photo
                      </span>
                    </button>
                  )}
                  <div className="space-y-1.5 text-xs min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-zinc-400">Customer Note</p>
                      {ord.whatsappItemPhoto && (
                        <button
                          type="button"
                          onClick={() => onPreviewPhoto(ord.whatsappItemPhoto!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/45 text-[11px] font-extrabold text-yellow-300 hover:bg-amber-500/25 transition-colors"
                        >
                          Open Attached Photo
                        </button>
                      )}
                    </div>
                    <p className="text-white font-medium leading-relaxed">
                      {ord.whatsappItemNote || ord.deliveryNotes || 'See attached item photo'}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-zinc-200 font-semibold">
                        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        {ord.deliveryAddress} ({ord.city})
                      </span>
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-yellow-400 hover:underline"
                      >
                        Open Map Pin
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Totals Summary Strip */}
                {(ord.subtotalPkr > 0 || ord.whatsappAmountAlreadyPaid) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-zinc-950/70 border border-zinc-800/70">
                    <span className="text-zinc-400 font-mono-tabular">
                      Item: <strong className="text-white">{formatPkr(ord.subtotalPkr)}</strong> · Total:{' '}
                      <strong className="text-yellow-400">{formatPkr(ord.totalPkr)}</strong>
                    </span>
                    {ord.whatsappAmountAlreadyPaid && (
                      <span className="font-bold text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Amount Already Paid (Rs. 0 Cash)
                      </span>
                    )}
                  </div>
                )}

                {/* Pending Actions: Price, Confirm & Notify Riders, Reject */}
                {canManageOrders && ord.status === 'placed' && (
                  isRejectOpen ? (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/40 space-y-2.5">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason for rejecting this WhatsApp order..."
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs font-semibold text-white focus:outline-none focus:border-rose-400"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!onRejectWhatsAppOrder || rejectReason.trim().length < 3) return;
                            await onRejectWhatsAppOrder(ord.id, rejectReason.trim());
                            setRejectingId(null);
                            setRejectReason('');
                          }}
                          disabled={rejectReason.trim().length < 3}
                          className="min-h-[38px] px-3.5 py-2 rounded-lg bg-rose-500 text-white text-xs font-extrabold disabled:opacity-50"
                        >
                          Send Rejection
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(null);
                            setRejectReason('');
                          }}
                          className="min-h-[38px] px-3 py-2 rounded-lg bg-zinc-900 text-zinc-300 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          htmlFor={`wa-price-${ord.id}`}
                          className="text-xs font-semibold text-zinc-400 shrink-0"
                        >
                          Item Price (optional PKR):
                        </label>
                        <input
                          id={`wa-price-${ord.id}`}
                          type="number"
                          min={0}
                          value={priceDraft}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [ord.id]: e.target.value,
                            }))
                          }
                          placeholder="0"
                          className="w-28 min-h-[38px] px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-xs font-mono-tabular font-bold text-white focus:outline-none focus:border-amber-400"
                        />
                        <span className="text-xs font-mono-tabular text-zinc-300">
                          Total:{' '}
                          <strong className="text-yellow-400">
                            {formatPkr(Math.max(0, Number(priceDraft) || 0) + ord.deliveryFeePkr)}
                          </strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={confirmingId === ord.id}
                          onClick={async () => {
                            if (!onConfirmWhatsAppOrder) return;
                            setConfirmingId(ord.id);
                            try {
                              const parsedItemPrice = Math.max(
                                0,
                                Math.round(Number(priceDraft) || 0)
                              );
                              await onConfirmWhatsAppOrder(ord.id, parsedItemPrice);
                            } finally {
                              setConfirmingId(null);
                            }
                          }}
                          className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md transition-colors whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                          {confirmingId === ord.id
                            ? 'Confirming...'
                            : 'Confirm Order & Notify Riders'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrintOrderSlip(ord)}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-amber-400 hover:text-yellow-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                        {onRejectWhatsAppOrder && (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(ord.id);
                              setRejectReason('');
                            }}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-xs font-bold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  )
                )}

                {/* Confirmed / Active Delivery Management (Assign Rider, Progress Status, Mark Paid) */}
                {canManageOrders && isActiveFlow && (
                  <div className="space-y-3 pt-2 border-t border-zinc-800/90">
                    {/* Direct Rider Assignment Row */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <Bike className="w-4 h-4 text-amber-400 shrink-0" />
                        <select
                          aria-label={`Assign rider for ${ord.orderCode}`}
                          value={selectedRiderId}
                          onChange={(e) =>
                            setRiderDrafts((prev) => ({
                              ...prev,
                              [ord.id]: e.target.value,
                            }))
                          }
                          className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold text-white focus:outline-none focus:border-amber-400"
                        >
                          {availableRiders.length === 0 ? (
                            <option value="">No riders registered</option>
                          ) : (
                            availableRiders.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({r.city} · {r.status.replace('_', ' ')})
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={!selectedRiderId || assigningId === ord.id}
                        onClick={async () => {
                          if (!selectedRiderId) return;
                          setAssigningId(ord.id);
                          try {
                            await onAssignRiderToOrder(ord.id, selectedRiderId);
                          } finally {
                            setAssigningId(null);
                          }
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-amber-400 hover:bg-yellow-300 text-zinc-950 text-xs font-extrabold whitespace-nowrap disabled:opacity-50 transition-colors"
                      >
                        {assigningId === ord.id
                          ? 'Assigning...'
                          : ord.riderId
                            ? 'Reassign Rider'
                            : 'Assign Rider'}
                      </button>
                    </div>

                    {/* Quick Status Progression + Already Paid + Print */}
                    <div className="flex flex-wrap items-center gap-2">
                      {onUpdateOrderStatus && ord.status !== 'on_the_way' && (
                        <button
                          type="button"
                          disabled={updatingStatusId === ord.id}
                          onClick={async () => {
                            setUpdatingStatusId(ord.id);
                            try {
                              await onUpdateOrderStatus(ord.id, 'on_the_way');
                            } finally {
                              setUpdatingStatusId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-300 hover:bg-sky-500/25 text-xs font-bold transition-colors"
                        >
                          Mark On The Way
                        </button>
                      )}
                      {onUpdateOrderStatus && (
                        <button
                          type="button"
                          disabled={updatingStatusId === ord.id}
                          onClick={async () => {
                            setUpdatingStatusId(ord.id);
                            try {
                              await onUpdateOrderStatus(ord.id, 'delivered');
                            } finally {
                              setUpdatingStatusId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold transition-colors"
                        >
                          Mark Delivered
                        </button>
                      )}
                      {onMarkWhatsAppAmountAlreadyPaid && !ord.whatsappAmountAlreadyPaid && (
                        <button
                          type="button"
                          disabled={markingPaidId === ord.id}
                          onClick={async () => {
                            setMarkingPaidId(ord.id);
                            try {
                              await onMarkWhatsAppAmountAlreadyPaid(ord.id);
                            } finally {
                              setMarkingPaidId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-emerald-400 hover:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          {markingPaidId === ord.id ? 'Saving...' : 'Mark Paid'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPrintOrderSlip(ord)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-amber-400 hover:text-yellow-300 text-xs font-bold inline-flex items-center gap-1.5 ml-auto"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print Invoice
                      </button>
                    </div>
                  </div>
                )}

                {/* Delivered / Cancelled Footer */}
                {(ord.status === 'delivered' || ord.status === 'cancelled') && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-xs">
                    <span
                      className={`font-semibold ${
                        ord.status === 'delivered' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {ord.status === 'delivered'
                        ? `Delivered${ord.riderName ? ` by ${ord.riderName}` : ''}`
                        : `Cancelled${ord.rejectionReason ? ` · ${ord.rejectionReason}` : ''}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPrintOrderSlip(ord)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-amber-400 hover:text-yellow-300 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Invoice
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
