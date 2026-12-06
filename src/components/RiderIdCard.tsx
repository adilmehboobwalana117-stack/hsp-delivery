import React, { useState } from 'react';
import {
  Download,
  ShieldCheck,
  User,
  Phone,
  CreditCard,
  Hash,
  Package,
  Bike,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import type { Rider } from '../types';

export interface RiderIdCardSubject {
  id?: string;
  name: string;
  phone?: string;
  loginId?: string;
  cnic?: string;
  selfiePhoto?: string;
  vehicleType?: Rider['vehicleType'] | string;
  vehiclePlate?: string;
  city?: string;
  status?: Rider['status'];
}

interface RiderIdCardProps {
  rider: RiderIdCardSubject;
  activeOrderCode?: string | null;
  /** Strictly true ONLY for Admin (`isOwner`). Riders and Store Owners can view but never download. */
  canDownload?: boolean;
  compact?: boolean;
  showOrderHighlight?: boolean;
  verifiedByStore?: boolean;
  verifiedAt?: string;
  className?: string;
}

const loadImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

export const downloadRiderIdCardPng = async (
  rider: RiderIdCardSubject,
  activeOrderCode?: string | null
) => {
  const width = 1080;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background royal midnight blue gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#040d21');
  bg.addColorStop(0.55, '#081a3d');
  bg.addColorStop(1, '#051026');
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, 0, 0, width, height, 36);
  ctx.fill();

  // Outer gold frame
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 18, 18, width - 36, height - 36, 28);
  ctx.stroke();

  // Subtle inner gold hairline
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 22);
  ctx.stroke();

  // Header band
  const headerGrad = ctx.createLinearGradient(34, 34, width - 34, 150);
  headerGrad.addColorStop(0, 'rgba(212, 175, 55, 0.24)');
  headerGrad.addColorStop(1, 'rgba(250, 204, 21, 0.08)');
  ctx.fillStyle = headerGrad;
  drawRoundedRect(ctx, 36, 36, width - 72, 118, 20);
  ctx.fill();

  // Header emblem box
  ctx.fillStyle = '#facc15';
  drawRoundedRect(ctx, 62, 58, 74, 74, 18);
  ctx.fill();
  ctx.fillStyle = '#061229';
  ctx.font = 'bold 34px Calibri, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HSP', 99, 97);

  // Header text
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 36px Calibri, sans-serif';
  ctx.fillText('HSP DELIVERY — OFFICIAL RIDER ID CARD', 158, 92);
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 20px Calibri, sans-serif';
  ctx.fillText('VERIFIED MULTAN FLEET PARTNER · SHOW TO STORE OWNER BEFORE ORDER HANDOVER', 158, 128);

  // Photo container on left
  const photoX = 64;
  const photoY = 186;
  const photoW = 280;
  const photoH = 330;

  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 24);
  ctx.fillStyle = '#0b204a';
  ctx.fill();
  ctx.clip();

  const img = rider.selfiePhoto ? await loadImage(rider.selfiePhoto) : null;
  if (img) {
    // Cover-crop photo into portrait frame
    const scale = Math.max(photoW / img.width, photoH / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = photoX + (photoW - drawW) / 2;
    const dy = photoY + (photoH - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    ctx.fillStyle = '#10295c';
    ctx.fillRect(photoX, photoY, photoW, photoH);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px Calibri, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NO PHOTO', photoX + photoW / 2, photoY + photoH / 2);
  }
  ctx.restore();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 24);
  ctx.stroke();

  // Photo footer tag
  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
  drawRoundedRect(ctx, photoX, photoY + photoH + 18, photoW, 56, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px Calibri, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${(rider.vehicleType || 'BIKE').toString().toUpperCase()}${rider.vehiclePlate ? ` · ${rider.vehiclePlate}` : ''}`,
    photoX + photoW / 2,
    photoY + photoH + 54
  );

  // Right side rider details
  const infoX = 384;
  ctx.textAlign = 'left';

  // Rider Full Name
  ctx.fillStyle = '#fde047';
  ctx.font = '600 18px Calibri, sans-serif';
  ctx.fillText('RIDER FULL NAME', infoX, 214);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px Calibri, sans-serif';
  ctx.fillText((rider.name || 'HSP Rider').slice(0, 28), infoX, 258);

  // 2-column detail grid
  const drawField = (label: string, value: string, x: number, y: number, w: number) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    drawRoundedRect(ctx, x, y, w, 92, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '600 17px Calibri, sans-serif';
    ctx.fillText(label, x + 20, y + 30);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Calibri, sans-serif';
    ctx.fillText(value || 'Not Provided', x + 20, y + 70);
  };

  drawField('HSP APP ID NUMBER', rider.loginId || 'PENDING', infoX, 282, 304);
  drawField('MOBILE NUMBER', rider.phone || 'Not Provided', infoX + 324, 282, 304);
  drawField('CNIC NUMBER', rider.cnic || 'Not Provided', infoX, 392, 304);
  drawField('CITY / ZONE', rider.city || 'Multan', infoX + 324, 392, 304);

  // Dynamic Active Order Number Banner
  const orderY = 506;
  const orderGrad = ctx.createLinearGradient(infoX, orderY, infoX + 628, orderY + 96);
  orderGrad.addColorStop(0, '#facc15');
  orderGrad.addColorStop(1, '#d4af37');
  ctx.fillStyle = orderGrad;
  drawRoundedRect(ctx, infoX, orderY, 628, 96, 18);
  ctx.fill();

  ctx.fillStyle = '#061229';
  ctx.font = 'bold 18px Calibri, sans-serif';
  ctx.fillText('CURRENT ACCEPTED ORDER NUMBER (LIVE SYNC)', infoX + 24, orderY + 34);
  ctx.font = 'bold 38px Calibri, sans-serif';
  ctx.fillText(activeOrderCode ? `#${activeOrderCode}` : 'STANDBY — NO ACTIVE ORDER', infoX + 24, orderY + 78);

  // Footer note
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 16px Calibri, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Issued by HSP Delivery Admin · Exported ${new Date().toLocaleDateString()} · Strictly Official Identification`,
    width / 2,
    height - 34
  );

  const safeId = (rider.loginId || rider.name || 'rider').replace(/[^a-zA-Z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.download = `HSP-Rider-Card-${safeId}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
};

export const RiderIdCard: React.FC<RiderIdCardProps> = ({
  rider,
  activeOrderCode,
  canDownload = false,
  compact = false,
  showOrderHighlight = true,
  verifiedByStore = false,
  verifiedAt,
  className = '',
}) => {
  const [downloading, setDownloading] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState(false);

  const handleDownload = async () => {
    if (!canDownload || downloading) return;
    setDownloading(true);
    try {
      await downloadRiderIdCardPng(rider, activeOrderCode);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[#d4af37]/50 bg-gradient-to-br from-[#040d21] via-[#081a3d] to-[#051026] shadow-xl ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      } ${className}`}
    >
      {/* Top Official Banner */}
      <div className="flex items-center justify-between gap-2 border-b border-[#d4af37]/25 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-yellow-400 to-[#d4af37] text-xs font-black tracking-tight text-zinc-950 shadow">
            HSP
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-yellow-300">
              Official HSP Rider Card
            </p>
            <p className="truncate text-[11px] text-[#fde68a]/85">
              Verified Delivery Partner · Show at Store Handover
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {verifiedByStore && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-yellow-400/50 bg-yellow-400/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-yellow-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-yellow-300" />
              Card Checked
            </span>
          )}
          {canDownload && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-yellow-400 to-[#d4af37] px-3 py-1.5 text-xs font-bold text-zinc-950 shadow hover:brightness-105 disabled:opacity-60 cursor-pointer"
              title="Admin Only: Download official Rider ID Card as PNG"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Download Card</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Card Body */}
      <div className={`mt-3.5 flex flex-col sm:flex-row gap-4 ${compact ? 'items-start' : 'items-center sm:items-stretch'}`}>
        {/* Rider Selfie Portrait */}
        <div className="shrink-0 flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => rider.selfiePhoto && setZoomPhoto(true)}
            className={`relative overflow-hidden rounded-2xl border-2 border-yellow-400/70 bg-[#0b204a] shadow-lg ${
              compact ? 'h-24 w-24' : 'h-32 w-28 sm:h-36 sm:w-32'
            } ${rider.selfiePhoto ? 'cursor-zoom-in' : 'cursor-default'}`}
          >
            {rider.selfiePhoto ? (
              <img
                src={rider.selfiePhoto}
                alt={`${rider.name} selfie`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-yellow-300/70">
                <User className="h-8 w-8" />
                <span className="text-[10px] font-semibold uppercase">No Photo</span>
              </div>
            )}
          </button>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#fde68a]">
            <Bike className="h-3 w-3 text-yellow-400" />
            {(rider.vehicleType || 'Bike').toString()}
            {rider.vehiclePlate ? ` · ${rider.vehiclePlate}` : ''}
          </span>
        </div>

        {/* Identity Fields */}
        <div className="flex-1 min-w-0 w-full space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-yellow-300/80">
                Rider Name
              </p>
              <h3 className={`font-bold text-white leading-tight ${compact ? 'text-base' : 'text-xl'}`}>
                {rider.name || 'HSP Rider'}
              </h3>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-semibold text-yellow-300">
              <ShieldCheck className="h-4 w-4 text-yellow-400" />
              <span>HSP Verified</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#d4af37]/30 bg-white/[0.04] px-3 py-2">
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-yellow-300/80">
                <Hash className="h-3 w-3" />
                HSP App ID Number
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold tracking-wide text-white tabular-nums">
                {rider.loginId || 'Pending ID'}
              </p>
            </div>

            <div className="rounded-xl border border-[#d4af37]/30 bg-white/[0.04] px-3 py-2">
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-yellow-300/80">
                <Phone className="h-3 w-3" />
                Mobile Number
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                {rider.phone || 'Not provided'}
              </p>
            </div>

            <div className="rounded-xl border border-[#d4af37]/30 bg-white/[0.04] px-3 py-2 sm:col-span-2">
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-yellow-300/80">
                <CreditCard className="h-3 w-3" />
                CNIC Number
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold tracking-wide text-white tabular-nums">
                {rider.cnic || 'Not provided'}
              </p>
            </div>
          </div>

          {/* Live Dynamic Order Number Strip */}
          {showOrderHighlight && (
            <div className="rounded-xl border border-yellow-400/70 bg-gradient-to-r from-yellow-400/20 via-[#d4af37]/15 to-yellow-400/10 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-yellow-300 shrink-0" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-yellow-200">
                    Accepted Order Number
                  </span>
                </div>
                <span className="font-mono text-base sm:text-lg font-black tracking-wider text-yellow-300 tabular-nums">
                  {activeOrderCode ? `#${activeOrderCode}` : 'No Active Order'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#fde68a]/85">
                {activeOrderCode
                  ? 'Matches Customer & Store order code. Updates automatically on every new accepted order.'
                  : 'Accept a delivery order to display the live order number on your card.'}
              </p>
            </div>
          )}

          {verifiedByStore && verifiedAt && (
            <p className="text-[11px] text-yellow-200/90">
              Handover verified by store on {new Date(verifiedAt).toLocaleString()}
            </p>
          )}
        </div>
      </div>

      {/* Tap-to-Zoom Selfie Lightbox */}
      {zoomPhoto && rider.selfiePhoto && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomPhoto(false)}
        >
          <div
            className="relative max-w-md w-full rounded-2xl border border-yellow-400/50 bg-[#061229] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={rider.selfiePhoto}
              alt={`${rider.name} full photo`}
              className="max-h-[75vh] w-full rounded-xl object-contain"
            />
            <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
              <div>
                <p className="text-sm font-bold text-white">{rider.name}</p>
                <p className="font-mono text-xs text-yellow-300">{rider.loginId || 'HSP Rider'}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomPhoto(false)}
                className="rounded-xl bg-yellow-400 px-3.5 py-1.5 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
