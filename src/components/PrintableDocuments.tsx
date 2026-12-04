import React from 'react';
import { BrandedHSPQRCode } from './BrandedHSPQRCode';
import { MenuItem, Order, Restaurant, Rider, DeliveryRates } from '../types';
import { formatPkr } from '../data/pakistanData';
import {
  formatRiderRateSummary,
  isFreeDeliveryOrder,
  resolveGuaranteedRiderDeliveryPayPkr,
} from '../utils/pricing';

/**
 * 1. Standalone Customer / Live Tracking Order Receipt
 */
export function PrintableOrderReceipt({ order }: { order: Order }) {
  const dateStr = new Date(order.createdAt).toLocaleString('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="space-y-3.5 text-slate-900">
      <div className="border-b-2 border-slate-900 pb-2.5 flex items-start justify-between gap-3 hsp-print-header-row">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            HSP delivery — Order Receipt
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {order.restaurantName} ({order.city})
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="font-mono-tabular font-extrabold text-slate-900">{order.orderCode}</p>
          <p className="text-slate-600">{dateStr}</p>
        </div>
      </div>

      <div className="text-xs space-y-1 border-b border-slate-200 pb-2.5">
        <p>
          <strong>Customer:</strong> {order.customerName}
          {order.customerPhone ? ` (${order.customerPhone})` : ''}
        </p>
        <p>
          <strong>Address:</strong> {order.deliveryAddress}
        </p>
        {order.distanceKm ? (
          <p>
            <strong>Route Distance:</strong>{' '}
            <span className="font-mono-tabular">{order.distanceKm.toFixed(1)} km</span>
          </p>
        ) : null}
        <p>
          <strong>Payment:</strong> {order.paymentMethod}
          {order.paymentRef ? ` (Ref: ${order.paymentRef})` : ''} ·{' '}
          <span className="uppercase font-semibold">{order.status.replace(/_/g, ' ')}</span>
        </p>
        {order.riderName && (
          <p>
            <strong>Rider:</strong> {order.riderName}
            {order.riderPhone ? ` (${order.riderPhone})` : ''}
          </p>
        )}
        {order.deliveryNotes && (
          <p>
            <strong>Notes:</strong> {order.deliveryNotes}
          </p>
        )}
      </div>

      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-400 text-slate-700">
            <th className="py-1.5 text-left font-bold">Item</th>
            <th className="py-1.5 text-right font-bold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((it, idx) => (
            <tr key={`${it.menuItemId || idx}-${idx}`} className="border-b border-slate-200">
              <td className="py-1.5 pr-2">
                {it.quantity}× {it.name}
                {it.varietyLabel ? ` (${it.varietyLabel})` : ''}
              </td>
              <td className="py-1.5 text-right font-mono-tabular whitespace-nowrap">
                {formatPkr(it.pricePkr * it.quantity)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="text-xs space-y-1 pt-1">
        <div className="flex justify-between">
          <span>Items Subtotal</span>
          <span className="font-mono-tabular">{formatPkr(order.subtotalPkr)}</span>
        </div>
        <div className="flex justify-between">
          <span>Delivery Fee</span>
          <span className="font-mono-tabular">
            {isFreeDeliveryOrder(order) ? 'FREE (Rs. 0)' : formatPkr(order.deliveryFeePkr)}
          </span>
        </div>
        {(order.tipPkr ?? 0) > 0 && (
          <div className="flex justify-between">
            <span>Rider Tip</span>
            <span className="font-mono-tabular">{formatPkr(order.tipPkr || 0)}</span>
          </div>
        )}
      </div>

      <div className="text-sm font-extrabold flex justify-between pt-2 border-t-2 border-slate-900">
        <span>{order.paymentMethod === 'COD' ? 'Total Payable (COD)' : 'Total Paid'}</span>
        <span className="font-mono-tabular">{formatPkr(order.totalPkr)}</span>
      </div>

      <p className="text-[11px] text-slate-500 text-center pt-2 border-t border-dashed border-slate-300">
        Thank you for ordering with HSP delivery · Hasilpur &amp; Pakistan
      </p>
    </div>
  );
}

/**
 * 2. Standalone Business Kitchen / Dispatch Order Slip
 */
export function PrintableKitchenSlip({ order }: { order: Order }) {
  return (
    <div className="space-y-3 text-slate-900">
      <div className="border-b-2 border-slate-900 pb-2.5 flex items-start justify-between gap-2 hsp-print-header-row">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            HSP delivery — Kitchen Order Slip
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {order.restaurantName} ({order.city})
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="font-mono-tabular font-extrabold text-sm">{order.orderCode}</p>
          <p className="text-slate-600">
            {new Date(order.createdAt).toLocaleString('en-PK', {
              dateStyle: 'short',
              timeStyle: 'short',
            })}
          </p>
        </div>
      </div>

      <div className="text-xs space-y-1 border-b border-slate-200 pb-2.5">
        <p>
          <strong>Customer:</strong> {order.customerName}
          {order.customerPhone ? ` (${order.customerPhone})` : ''}
        </p>
        <p>
          <strong>Delivery Address:</strong> {order.deliveryAddress}
        </p>
        {order.deliveryNotes && (
          <p>
            <strong>Instructions:</strong> {order.deliveryNotes}
          </p>
        )}
        <p>
          <strong>Payment:</strong> {order.paymentMethod} · Status:{' '}
          <span className="uppercase font-bold">{order.status.replace(/_/g, ' ')}</span>
        </p>
        {order.riderName && (
          <p>
            <strong>Assigned Rider:</strong> {order.riderName}
            {order.riderPhone ? ` (${order.riderPhone})` : ''}
          </p>
        )}
      </div>

      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-400">
            <th className="py-1.5 text-left font-bold">Qty &amp; Item</th>
            <th className="py-1.5 text-right font-bold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((it, idx) => (
            <tr key={idx} className="border-b border-slate-200">
              <td className="py-1.5 pr-2 font-semibold">
                {it.quantity}× {it.name}
                {it.varietyLabel ? ` (${it.varietyLabel})` : ''}
              </td>
              <td className="py-1.5 text-right font-mono-tabular whitespace-nowrap">
                {formatPkr(it.pricePkr * it.quantity)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="text-xs space-y-1 pt-1">
        <div className="flex justify-between">
          <span>Items Subtotal</span>
          <span className="font-mono-tabular">{formatPkr(order.subtotalPkr)}</span>
        </div>
        <div className="flex justify-between">
          <span>Delivery Fee</span>
          <span className="font-mono-tabular">{formatPkr(order.deliveryFeePkr)}</span>
        </div>
      </div>

      <div className="text-sm font-extrabold flex justify-between pt-2 border-t-2 border-slate-900">
        <span>Order Total</span>
        <span className="font-mono-tabular">{formatPkr(order.totalPkr)}</span>
      </div>
    </div>
  );
}

/**
 * 3. Standalone Store Menu / Product Price List
 */
export function PrintableStoreCatalog({
  business,
  items,
}: {
  business?: Restaurant | null;
  items: MenuItem[];
}) {
  return (
    <div className="space-y-4 text-slate-900">
      <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-3 hsp-print-header-row">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            {business?.name || 'Store'} — Menu &amp; Product Price List
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            HSP delivery · {business?.city || 'Hasilpur'}
            {business?.address ? ` · ${business.address}` : ''}
          </p>
        </div>
        <div className="text-right text-xs font-mono-tabular text-slate-600">
          <p className="font-bold text-slate-900">{items.length} Products</p>
          <p>Generated {new Date().toLocaleDateString('en-PK')}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">No products in catalog.</p>
      ) : (
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-400">
              <th className="py-1.5 text-left font-bold">Product</th>
              <th className="py-1.5 text-left font-bold">Category</th>
              <th className="py-1.5 text-left font-bold">Status</th>
              <th className="py-1.5 text-right font-bold">Price (PKR)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-slate-200 align-top">
                <td className="py-1.5 pr-2">
                  <p className="font-bold text-slate-900">{item.name}</p>
                  {item.description && (
                    <p className="text-[11px] text-slate-500">{item.description}</p>
                  )}
                  {item.varieties && item.varieties.length > 0 && (
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Options:{' '}
                      {item.varieties
                        .map((v) => `${v.label} (${formatPkr(v.pricePkr)})`)
                        .join(' · ')}
                    </p>
                  )}
                </td>
                <td className="py-1.5 pr-2 text-slate-700">{item.category}</td>
                <td className="py-1.5 pr-2 font-semibold">
                  {item.available ? 'Available' : 'Out of Stock'}
                </td>
                <td className="py-1.5 text-right font-mono-tabular font-bold whitespace-nowrap">
                  {formatPkr(item.pricePkr)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="text-[11px] text-slate-500 text-center pt-2 border-t border-dashed border-slate-300">
        HSP delivery · Official Store Product Catalog
      </p>
    </div>
  );
}

/**
 * 4. Standalone Rider Earnings Statement (Daily / Monthly)
 */
export interface PrintableRiderTripRow {
  id: string;
  orderCode: string;
  deliveredAt?: string;
  restaurantName: string;
  dropoffArea: string;
  distanceKm?: number;
  paymentMethod: string;
  deliveryFeePkr: number;
  tipPkr: number;
  isFreeDeliveryOffer?: boolean;
}

export function PrintableRiderEarningsReport({
  rider,
  rates,
  reportMode,
  periodLabel,
  summary,
  ownerAdjustmentPkr,
  entries,
  filteredTotals,
}: {
  rider: Rider;
  rates: DeliveryRates;
  reportMode: 'daily' | 'monthly';
  periodLabel: string;
  summary: {
    deliveriesCount: number;
    totalDistanceKm: number;
    avgDistanceKm: number;
    totalDeliveryFees: number;
    totalTips: number;
    grandTotal: number;
    codCashCollectedPkr: number;
    freeDeliveryTripsCount: number;
    freeDeliveryWalletPayPkr: number;
  };
  ownerAdjustmentPkr: number;
  entries: PrintableRiderTripRow[];
  filteredTotals: {
    distanceKm: number;
    fees: number;
    tips: number;
    total: number;
  };
}) {
  return (
    <div className="space-y-4 text-slate-900">
      <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-3 hsp-print-header-row">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            HSP delivery — Rider {reportMode === 'daily' ? 'Daily' : 'Monthly'} Payout Statement
          </h2>
          <p className="text-xs text-slate-700 mt-0.5 font-semibold">
            {rider.name} {rider.loginId ? `(ID: ${rider.loginId})` : ''} · {rider.city} ·{' '}
            {rider.vehiclePlate}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Period: {periodLabel} · Rate: {formatRiderRateSummary(rates)} + 100% Tips
          </p>
        </div>
        <div className="text-right text-xs font-mono-tabular">
          <p className="font-extrabold text-sm text-slate-900">
            Payable: {formatPkr(summary.grandTotal)}
          </p>
          <p>Trips: {summary.deliveriesCount}</p>
          <p>Distance: {summary.totalDistanceKm.toFixed(1)} km</p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2.5 text-xs border border-slate-300 rounded-lg p-3 hsp-print-grid">
        <div>
          <p className="text-slate-500">Delivery Pay</p>
          <p className="font-mono-tabular font-bold">{formatPkr(summary.totalDeliveryFees)}</p>
        </div>
        <div>
          <p className="text-slate-500">Customer Tips</p>
          <p className="font-mono-tabular font-bold">{formatPkr(summary.totalTips)}</p>
        </div>
        <div>
          <p className="text-slate-500">COD Cash Held</p>
          <p className="font-mono-tabular font-bold">{formatPkr(summary.codCashCollectedPkr)}</p>
        </div>
        <div>
          <p className="text-slate-500">
            {ownerAdjustmentPkr !== 0 ? 'Adj. + Payable' : 'Net Payable'}
          </p>
          <p className="font-mono-tabular font-extrabold">{formatPkr(summary.grandTotal)}</p>
        </div>
      </div>

      {summary.freeDeliveryTripsCount > 0 && (
        <div className="text-[11px] border border-slate-300 rounded-lg px-3 py-2 bg-slate-50">
          <strong>Free Delivery Wallet Guarantee:</strong> {summary.freeDeliveryTripsCount} admin
          free-delivery {summary.freeDeliveryTripsCount === 1 ? 'trip' : 'trips'} credited{' '}
          <span className="font-mono-tabular font-bold">
            +{formatPkr(summary.freeDeliveryWalletPayPkr)}
          </span>{' '}
          directly to rider wallet.
        </div>
      )}

      {entries.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">
          No delivered trips recorded for {periodLabel}.
        </p>
      ) : (
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-400">
              <th className="py-1.5 text-left font-bold">Order</th>
              <th className="py-1.5 text-left font-bold">Pickup → Drop-off</th>
              <th className="py-1.5 text-right font-bold">KM</th>
              <th className="py-1.5 text-right font-bold">Pay</th>
              <th className="py-1.5 text-right font-bold">Tip</th>
              <th className="py-1.5 text-right font-bold">Total</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-slate-200">
                <td className="py-1.5 pr-1 font-mono-tabular font-bold">{e.orderCode}</td>
                <td className="py-1.5 pr-1">
                  {e.restaurantName} → {e.dropoffArea}
                  {e.isFreeDeliveryOffer ? ' [Free Del.]' : ''}
                </td>
                <td className="py-1.5 text-right font-mono-tabular">
                  {(e.distanceKm ?? 0).toFixed(1)}
                </td>
                <td className="py-1.5 text-right font-mono-tabular">
                  {formatPkr(e.deliveryFeePkr)}
                </td>
                <td className="py-1.5 text-right font-mono-tabular">{formatPkr(e.tipPkr)}</td>
                <td className="py-1.5 text-right font-mono-tabular font-bold">
                  {formatPkr(e.deliveryFeePkr + e.tipPkr)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-900 font-extrabold">
              <td colSpan={2} className="py-2">
                TOTAL ({entries.length} trips)
              </td>
              <td className="py-2 text-right font-mono-tabular">
                {filteredTotals.distanceKm.toFixed(1)}
              </td>
              <td className="py-2 text-right font-mono-tabular">
                {formatPkr(filteredTotals.fees)}
              </td>
              <td className="py-2 text-right font-mono-tabular">
                {formatPkr(filteredTotals.tips)}
              </td>
              <td className="py-2 text-right font-mono-tabular">
                {formatPkr(filteredTotals.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      )}

      <p className="text-[11px] text-slate-500 text-center pt-2 border-t border-dashed border-slate-300">
        HSP delivery · Rider Payout Statement · Generated{' '}
        {new Date().toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}
      </p>
    </div>
  );
}

/**
 * 5. Standalone QR Download Poster (Prints ONLY the QR Poster — ZERO screenshots or page UI)
 */
export function PrintableQRPoster({ downloadUrl }: { downloadUrl: string }) {
  return (
    <div className="space-y-5 text-slate-900 text-center py-2">
      <div className="border-b-2 border-slate-900 pb-3 space-y-1">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-slate-600">
          HSP delivery · Hasilpur &amp; Pakistan
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Scan QR for 1-Click HSP delivery Download
        </h1>
        <p className="text-xs text-slate-600">
          Fast local delivery for Restaurants, Groceries, Bakery &amp; Pharmacy
        </p>
      </div>

      <div className="flex justify-center py-2">
        <div className="p-3.5 rounded-2xl border-2 border-slate-900 bg-white inline-block">
          <BrandedHSPQRCode value={downloadUrl} size={236} className="block" />
        </div>
      </div>

      <div className="space-y-2.5 max-w-md mx-auto text-xs text-slate-700">
        <p className="font-bold text-slate-900">
          Point your phone camera at this HSP delivery QR code to open the 1-Click Installer immediately.
        </p>
        <div className="grid grid-cols-2 gap-2 text-left border border-slate-300 rounded-xl p-2.5 bg-slate-50">
          <div>
            <p className="font-extrabold text-slate-900 text-[11px]">Android Phones</p>
            <p className="text-[11px] text-slate-600">
              Scan with Camera or Google Lens and tap <strong>1-Click Install</strong> directly in Chrome.
            </p>
          </div>
          <div>
            <p className="font-extrabold text-slate-900 text-[11px]">iPhone / iPad (iOS)</p>
            <p className="text-[11px] text-slate-600">
              Scan in Camera to open in Safari, then tap <strong>1-Click Install</strong> (or Share → Add to Home Screen).
            </p>
          </div>
        </div>
        <p>
          Available portals: <strong>Customer</strong> · <strong>Rider</strong> ·{' '}
          <strong>Business Owner</strong> · <strong>Staff / Manager</strong>
        </p>
        <p className="font-mono-tabular text-[11px] text-slate-600 break-all border border-slate-300 rounded-lg px-3 py-1.5 bg-slate-50">
          {downloadUrl}
        </p>
      </div>

      <div className="pt-3 border-t border-dashed border-slate-300 text-[11px] text-slate-500">
        HSP delivery · Official App Download Poster
      </div>
    </div>
  );
}

/**
 * 6. Standalone App Screenshots Showcase Sheet (Prints ONLY Screenshots — ZERO QR code or page UI)
 */
export interface PrintableScreenshotCard {
  id: string;
  roleLabel: string;
  title: string;
  subtitle: string;
  imageSrc: string;
  highlights: string[];
}

export function PrintableScreenshotsSheet({
  items,
  heading,
}: {
  items: PrintableScreenshotCard[];
  heading: string;
}) {
  return (
    <div className="space-y-4 text-slate-900">
      <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-3 hsp-print-header-row">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-slate-600">
            HSP delivery · Mobile App Previews (9:16 HD)
          </p>
          <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">{heading}</h2>
        </div>
        <p className="text-xs font-mono-tabular text-slate-600">
          {items.length} {items.length === 1 ? 'Screenshot' : 'Screenshots'}
        </p>
      </div>

      <div
        className={`grid ${items.length === 1 ? 'grid-cols-1 max-w-sm mx-auto' : 'grid-cols-2'} gap-5 hsp-print-grid`}
      >
        {items.map((shot) => (
          <div
            key={shot.id}
            className="border border-slate-300 rounded-xl p-3.5 space-y-2.5 bg-white break-inside-avoid"
          >
            <div className="space-y-0.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                {shot.roleLabel}
              </p>
              <h3 className="text-sm font-extrabold text-slate-900 leading-snug">{shot.title}</h3>
            </div>
            <div className="mx-auto max-w-[200px] aspect-[9/16] rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
              <img
                src={shot.imageSrc}
                alt={shot.title}
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">{shot.subtitle}</p>
            <ul className="space-y-1 text-[11px] text-slate-800 list-disc pl-4">
              {shot.highlights.map((hl) => (
                <li key={hl}>{hl}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-slate-500 text-center pt-2 border-t border-dashed border-slate-300">
        HSP delivery · App Screenshots Preview Sheet
      </p>
    </div>
  );
}

/**
 * 7. Standalone Admin Order Invoice Receipt
 */
export function PrintableAdminOrderInvoice({
  order,
  liveDeliveryRates,
}: {
  order: Order;
  liveDeliveryRates: DeliveryRates;
}) {
  return (
    <div className="space-y-4 text-slate-900">
      <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-4 hsp-print-header-row">
        <div className="space-y-0.5">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">HSP delivery</h2>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Official Order Invoice &amp; Delivery Receipt
          </p>
          <p className="text-xs text-slate-600">
            Channel:{' '}
            <strong>
              {order.orderSource === 'whatsapp' ? 'WhatsApp Custom Order' : 'App Store Order'}
            </strong>{' '}
            · City: <strong>{order.city}</strong>
          </p>
        </div>
        <div className="text-right text-xs space-y-0.5">
          <p className="text-base font-mono-tabular font-extrabold text-slate-900">
            {order.orderCode}
          </p>
          <p className="text-slate-600">
            {new Date(order.createdAt).toLocaleString('en-PK', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
          <p className="font-bold uppercase text-slate-800">
            Status: {order.status.replace(/_/g, ' ')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs border-b border-slate-200 pb-3 hsp-print-grid">
        <div className="space-y-1">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            Customer Information
          </p>
          <p className="font-bold text-slate-900 text-sm">{order.customerName}</p>
          <p className="font-mono-tabular text-slate-700">
            Mobile: {order.customerPhone || 'N/A'}
          </p>
          <p className="text-slate-700 leading-relaxed">Address: {order.deliveryAddress}</p>
          <p className="font-mono-tabular text-[11px] text-slate-500">
            GPS: {order.deliveryLat.toFixed(5)}, {order.deliveryLng.toFixed(5)}
            {order.distanceKm ? ` (${order.distanceKm.toFixed(1)} km)` : ''}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            Store &amp; Dispatch Details
          </p>
          <p className="font-bold text-slate-900 text-sm">{order.restaurantName}</p>
          <p className="text-slate-700">
            Payment:{' '}
            <strong>
              {order.whatsappAmountAlreadyPaid
                ? 'WhatsApp — Amount Already Paid'
                : `${order.paymentMethod} (${order.paymentStatus.replace(/_/g, ' ')})`}
            </strong>
          </p>
          {order.paymentRef && (
            <p className="font-mono-tabular text-slate-600">Ref: {order.paymentRef}</p>
          )}
          {order.riderName && (
            <p className="text-slate-700">
              Rider: <strong>{order.riderName}</strong>
              {order.riderPhone ? ` (${order.riderPhone})` : ''}
            </p>
          )}
        </div>
      </div>

      {(order.whatsappItemNote || order.deliveryNotes || order.whatsappItemPhoto) && (
        <div className="flex items-start gap-3 border-b border-slate-200 pb-3 text-xs">
          {order.whatsappItemPhoto && (
            <img
              src={order.whatsappItemPhoto}
              alt="Order item attachment"
              className="w-16 h-16 object-cover rounded-lg border border-slate-300 shrink-0"
            />
          )}
          <div className="space-y-0.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Order Note / Instructions
            </p>
            <p className="text-slate-800 leading-relaxed">
              {order.whatsappItemNote || order.deliveryNotes}
            </p>
          </div>
        </div>
      )}

      <div>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-300 text-slate-700">
              <th className="py-1.5 text-left font-extrabold">Qty</th>
              <th className="py-1.5 text-left font-extrabold">Item Description</th>
              <th className="py-1.5 text-right font-extrabold">Unit</th>
              <th className="py-1.5 text-right font-extrabold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it, idx) => (
              <tr key={idx} className="border-b border-slate-200">
                <td className="py-1.5 pr-1 font-mono-tabular font-bold">{it.quantity}×</td>
                <td className="py-1.5 pr-2 font-semibold text-slate-900">
                  {it.name}
                  {it.varietyLabel ? ` (${it.varietyLabel})` : ''}
                </td>
                <td className="py-1.5 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                  {formatPkr(it.pricePkr)}
                </td>
                <td className="py-1.5 text-right font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                  {formatPkr(it.pricePkr * it.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-1 text-xs pt-1">
        <div className="flex justify-between text-slate-700">
          <span>Items Subtotal</span>
          <span className="font-mono-tabular font-semibold">{formatPkr(order.subtotalPkr)}</span>
        </div>
        <div className="flex justify-between text-slate-700">
          <span>
            Delivery Charges{order.distanceKm ? ` (${order.distanceKm.toFixed(1)} km)` : ''}
          </span>
          <span className="font-mono-tabular font-semibold">
            {isFreeDeliveryOrder(order) ? 'FREE (Rs. 0)' : formatPkr(order.deliveryFeePkr)}
          </span>
        </div>
        {(order.tipPkr ?? 0) > 0 && (
          <div className="flex justify-between text-slate-700">
            <span>Rider Tip</span>
            <span className="font-mono-tabular font-semibold">{formatPkr(order.tipPkr || 0)}</span>
          </div>
        )}
        <div className="flex justify-between items-center text-sm font-extrabold text-slate-900 pt-2 mt-1 border-t-2 border-slate-900">
          <span>Grand Total (PKR)</span>
          <span className="font-mono-tabular">{formatPkr(order.totalPkr)}</span>
        </div>
        <div className="flex justify-between text-[11px] text-slate-500 pt-0.5">
          <span>
            Rider Wallet Delivery Pay
            {isFreeDeliveryOrder(order) ? ' (Covered by HSP Free Delivery)' : ''}
          </span>
          <span className="font-mono-tabular">
            {formatPkr(resolveGuaranteedRiderDeliveryPayPkr(order, liveDeliveryRates))}
          </span>
        </div>
      </div>

      <div className="border-t border-dashed border-slate-300 pt-2.5 text-center text-[11px] text-slate-500">
        Thank you for choosing HSP delivery · Official Computer-Generated Invoice
      </div>
    </div>
  );
}
