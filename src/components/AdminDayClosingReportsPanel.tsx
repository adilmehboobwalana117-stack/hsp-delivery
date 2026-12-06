import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, MessageCircle, Send } from 'lucide-react';
import { AdCampaign, Order, Restaurant } from '../types';
import { formatPkr } from '../data/pakistanData';
import { getPendingPayoutDeductionAdsForStore } from '../utils/advertising';
import {
  buildStoreDayClosingWhatsAppMessage,
  buildWhatsAppUrl,
  computeStoreDayClosingSummary,
  getPakistanNow,
  isStoreDeliveryTimeFinished,
} from '../utils/whatsappReports';

interface AdminDayClosingReportsPanelProps {
  restaurants: Restaurant[];
  orders: Order[];
  adCampaigns: AdCampaign[];
  platformCommissionPercent: number;
  hspOfficialWhatsapp: string;
  onMarkClosingReportSent: (restaurantId: string, dateKey: string) => Promise<void>;
}

export function AdminDayClosingReportsPanel({
  restaurants,
  orders,
  adCampaigns,
  platformCommissionPercent,
  hspOfficialWhatsapp,
  onMarkClosingReportSent,
}: AdminDayClosingReportsPanelProps) {
  const [markingId, setMarkingId] = useState<string | null>(null);
  const pktNow = getPakistanNow();

  const rows = useMemo(() => {
    return restaurants
      .filter((r) => r.approvalStatus !== 'rejected')
      .map((restaurant) => {
        const pendingAds = getPendingPayoutDeductionAdsForStore(adCampaigns, restaurant.id);
        const adTotal = pendingAds.reduce((sum, a) => sum + a.totalChargePkr, 0);
        const summary = computeStoreDayClosingSummary(
          restaurant,
          orders,
          pktNow.dateKey,
          platformCommissionPercent,
          adTotal
        );
        const deliveryFinished = isStoreDeliveryTimeFinished(restaurant);
        const alreadySentToday = restaurant.lastClosingReportDate === pktNow.dateKey;
        const message = buildStoreDayClosingWhatsAppMessage(summary, hspOfficialWhatsapp);
        const whatsappUrl = buildWhatsAppUrl(restaurant.ownerPhone, message);

        return {
          restaurant,
          summary,
          deliveryFinished,
          alreadySentToday,
          whatsappUrl,
        };
      })
      .sort((a, b) => {
        if (a.deliveryFinished && !a.alreadySentToday && !(b.deliveryFinished && !b.alreadySentToday)) {
          return -1;
        }
        return b.summary.totalOrdersCount - a.summary.totalOrdersCount;
      });
  }, [restaurants, orders, adCampaigns, pktNow.dateKey, platformCommissionPercent, hspOfficialWhatsapp]);

  const readyToSendCount = rows.filter((r) => r.deliveryFinished && !r.alreadySentToday).length;

  return (
    <section className="p-5 bg-[#0E0E14] border border-emerald-500/35 rounded-2xl space-y-4 shadow-xl no-print">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4" />
            Automatic Store Day-Closing WhatsApp Reports ({pktNow.displayDateTime})
          </p>
          <h2 className="text-base font-extrabold text-white mt-0.5">
            Send Day-Closing Order &amp; Fee Report from HSP WhatsApp ({hspOfficialWhatsapp})
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Includes only today&apos;s total orders, every order number, payment of each order, total platform fee cut ({platformCommissionPercent}%), and net payable income.
          </p>
        </div>
        {readyToSendCount > 0 && (
          <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-zinc-950 text-xs font-extrabold">
            {readyToSendCount} Store{readyToSendCount > 1 ? 's' : ''} Delivery Time Finished
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="p-5 rounded-xl bg-zinc-950/70 border border-zinc-800 text-xs text-zinc-400 text-center">
          No registered stores yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {rows.map(({ restaurant, summary, deliveryFinished, alreadySentToday, whatsappUrl }) => (
            <div
              key={restaurant.id}
              className={`p-4 rounded-xl border space-y-2.5 ${
                deliveryFinished && !alreadySentToday
                  ? 'bg-amber-950/25 border-amber-400/50'
                  : 'bg-zinc-950/70 border-zinc-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white">{restaurant.name}</h3>
                  <p className="text-[11px] text-zinc-400">
                    Owner WhatsApp:{' '}
                    <span className="font-mono text-amber-300">
                      {restaurant.ownerPhone || 'Missing Phone'}
                    </span>{' '}
                    · Closes: <strong className="text-white">{restaurant.deliveryCloseTime || '22:30'} PKT</strong>
                  </p>
                </div>
                {alreadySentToday ? (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-extrabold text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    Sent Today
                  </span>
                ) : deliveryFinished ? (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-400 text-zinc-950 text-[10px] font-extrabold">
                    <Clock className="w-3 h-3" />
                    Closing Time Reached
                  </span>
                ) : (
                  <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-400">
                    Active Until {restaurant.deliveryCloseTime || '22:30'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 text-center bg-black/35 rounded-lg p-2 text-[11px]">
                <div>
                  <p className="text-zinc-400">Orders</p>
                  <p className="font-mono font-extrabold text-white">{summary.totalOrdersCount}</p>
                </div>
                <div>
                  <p className="text-zinc-400">Sales</p>
                  <p className="font-mono font-extrabold text-amber-300">
                    {formatPkr(summary.grossSubtotalPkr)}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-400">Fee Cut</p>
                  <p className="font-mono font-extrabold text-rose-300">
                    -{formatPkr(summary.platformFeeCutPkr)}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-400">Net</p>
                  <p className="font-mono font-extrabold text-emerald-300">
                    {formatPkr(summary.netPayablePkr)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-zinc-500">
                  {restaurant.lastClosingReportSentAt
                    ? `Last sent: ${new Date(restaurant.lastClosingReportSentAt).toLocaleString('en-PK')}`
                    : 'Not sent yet today'}
                </span>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={async () => {
                    if (markingId === restaurant.id) return;
                    setMarkingId(restaurant.id);
                    try {
                      await onMarkClosingReportSent(restaurant.id, pktNow.dateKey);
                    } finally {
                      setMarkingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-green-400 text-zinc-950 text-xs font-extrabold hover:brightness-105"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Closing Report on WhatsApp
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
