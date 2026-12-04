import React, { useState } from 'react';
import {
  ArrowRight,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Order } from '../types';
import { formatPkr } from '../data/pakistanData';
import { formatWhatsAppUrl } from '../utils/hash';

interface WhatsAppOrderLinkModalProps {
  open: boolean;
  orderId: string | null;
  order: Order | null;
  loading?: boolean;
  canOpenAdminPanel: boolean;
  onOpenAdminPanel: () => void;
  onOpenRoleSignIn: () => void;
  onClose: () => void;
}

/**
 * Shown immediately whenever a ?waOrder=<id> link is opened outside the Admin/Staff
 * WhatsApp Orders panel so opening a WhatsApp link NEVER displays a blank page.
 */
export const WhatsAppOrderLinkModal: React.FC<WhatsAppOrderLinkModalProps> = ({
  open,
  orderId,
  order,
  loading = false,
  canOpenAdminPanel,
  onOpenAdminPanel,
  onOpenRoleSignIn,
  onClose,
}) => {
  const [photoZoomed, setPhotoZoomed] = useState(false);

  if (!open || !orderId) return null;

  const mapsUrl = order
    ? `https://www.google.com/maps?q=${order.deliveryLat},${order.deliveryLng}`
    : null;
  const replyWaUrl =
    order && order.customerPhone
      ? formatWhatsAppUrl(
          order.customerPhone,
          `Assalam-o-Alaikum ${order.customerName}, regarding your HSP delivery WhatsApp Order ${order.orderCode}: `
        )
      : null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hsp-wa-link-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B0B11] border-t sm:border border-emerald-500/45 shadow-2xl text-white overflow-hidden">
        {/* Grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-zinc-800 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/25">
              <MessageCircle className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-400">
                WhatsApp Order Link Opened
              </p>
              <h2
                id="hsp-wa-link-modal-title"
                className="text-lg font-display font-extrabold text-white truncate"
              >
                {order ? order.orderCode : 'WhatsApp Custom Order'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp order preview"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 sm:px-6 py-5 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              <p className="text-sm font-semibold text-zinc-200">
                Loading WhatsApp order details...
              </p>
              <p className="text-xs font-mono-tabular text-zinc-500">{orderId}</p>
            </div>
          ) : order ? (
            <>
              {/* Status & Pricing Row */}
              <div className="flex items-start justify-between gap-3 p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                    <span className="font-mono-tabular font-bold text-yellow-400">
                      {order.orderCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-emerald-400 capitalize">
                      {order.status.replace(/_/g, ' ')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{order.city}</span>
                  </div>
                  <p className="text-base font-bold text-white truncate">{order.customerName}</p>
                  {order.customerPhone && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href={`tel:${order.customerPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-amber-300 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {order.customerPhone}
                      </a>
                      {replyWaUrl && (
                        <a
                          href={replyWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 hover:underline"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp Customer
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[11px] font-medium text-zinc-400">Delivery Fee</p>
                  <p className="text-base font-mono-tabular font-extrabold text-yellow-400">
                    {formatPkr(order.deliveryFeePkr)}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-zinc-400">
                    {(order.distanceKm ?? 3).toFixed(1)} km
                  </p>
                </div>
              </div>

              {/* Photo & Customer Note */}
              <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 p-4 space-y-3">
                {order.whatsappItemPhoto && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setPhotoZoomed(true)}
                      className="group relative w-full rounded-xl overflow-hidden bg-black/60 border border-emerald-500/40 hover:border-yellow-400 transition-colors block"
                      title="Tap to open full-screen item photo"
                    >
                      <img
                        src={order.whatsappItemPhoto}
                        alt="WhatsApp order attached item"
                        referrerPolicy="no-referrer"
                        className="w-full max-h-60 object-contain mx-auto"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950/90 border border-amber-400/50 text-[11px] font-bold text-amber-300">
                        <Maximize2 className="w-3 h-3" />
                        Tap to Open Full Photo
                      </span>
                    </button>
                  </div>
                )}
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-zinc-400">Customer Note</p>
                  <p className="text-sm text-white leading-relaxed">
                    {order.whatsappItemNote || order.deliveryNotes || 'Custom WhatsApp delivery order'}
                  </p>
                </div>
                <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-zinc-200 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    {order.deliveryAddress}
                  </span>
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-yellow-400 hover:underline shrink-0"
                    >
                      Open Map Pin
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-zinc-900/80 border border-amber-500/30 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Admin or Staff Sign-In Required to View This Order</span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                This WhatsApp order link (<span className="font-mono-tabular text-yellow-300">{orderId}</span>) is protected in the live HSP delivery database. Sign in as{' '}
                <strong className="text-white">Admin</strong> or{' '}
                <strong className="text-white">Staff / Manager</strong> below to open it directly in the WhatsApp Orders panel.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Thumb-Zone Actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-zinc-800 bg-[#0B0B11] space-y-2.5 shrink-0 pb-safe">
          {canOpenAdminPanel ? (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 inline-flex items-center justify-center gap-2 transition-all"
            >
              <MessageCircle className="w-4 h-4 stroke-[2.5]" />
              <span>Handle in WhatsApp Orders Panel</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenRoleSignIn}
              className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 inline-flex items-center justify-center gap-2 transition-all"
            >
              <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
              <span>Sign In as Admin / Staff to Handle Order</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] px-4 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-semibold hover:text-white transition-colors"
          >
            Dismiss
          </button>
        </div>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {photoZoomed && order?.whatsappItemPhoto && (
        <div
          className="fixed inset-0 z-[140] bg-black/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPhotoZoomed(false)}
        >
          <div
            className="relative max-w-2xl w-full bg-zinc-950 border border-amber-400/50 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-300 truncate">
                {order.orderCode} · Attached Item Photo
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={order.whatsappItemPhoto}
                  download={`${order.orderCode}-photo.jpg`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:border-amber-400 hover:text-yellow-300"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save
                </a>
                <button
                  type="button"
                  onClick={() => setPhotoZoomed(false)}
                  aria-label="Close full photo"
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:text-yellow-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <img
              src={order.whatsappItemPhoto}
              alt="WhatsApp order full item photo"
              referrerPolicy="no-referrer"
              className="w-full max-h-[78vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
