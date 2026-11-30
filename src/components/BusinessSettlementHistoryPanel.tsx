import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { SettlementHistoryRecord } from '../types';
import { formatPkr } from '../data/pakistanData';
import { downloadCsv } from '../utils/exportPrint';
import { getAdPlacementLabel } from '../utils/advertising';
import { usePrintManager } from '../context/PrintManagerContext';

interface BusinessSettlementHistoryPanelProps {
  records: SettlementHistoryRecord[];
  storeName?: string;
  isAdminView?: boolean;
}

export function BusinessSettlementHistoryPanel({
  records,
  storeName,
  isAdminView = false,
}: BusinessSettlementHistoryPanelProps) {
  const { openPrintJob } = usePrintManager();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(records[0]?.id || null);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...records]
      .sort((a, b) => b.settledAt.localeCompare(a.settledAt))
      .filter((r) => {
        if (!q) return true;
        return (
          r.reportDate.toLowerCase().includes(q) ||
          r.dateRangeLabel.toLowerCase().includes(q) ||
          r.restaurantName.toLowerCase().includes(q) ||
          (r.paymentRef || '').toLowerCase().includes(q) ||
          r.payoutMethod.toLowerCase().includes(q)
        );
      });
  }, [records, searchQuery]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        reports: acc.reports + 1,
        orders: acc.orders + r.deliveredOrderCount,
        gross: acc.gross + r.grossSubtotalPkr,
        fees: acc.fees + r.commissionPkr,
        ads: acc.ads + r.adChargesDeductedPkr,
        net: acc.net + r.netPayablePkr,
      }),
      { reports: 0, orders: 0, gross: 0, fees: 0, ads: 0, net: 0 }
    );
  }, [filteredRecords]);

  const handleExportSummaryCsv = () => {
    downloadCsv(
      `hsp-settlement-history-${storeName ? storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'all'}.csv`,
      [
        'Report Date',
        'Period',
        'Business Store',
        'City',
        'Delivered Orders',
        'Gross Item Sales (PKR)',
        'Fee Rate (%)',
        'Platform Fee Deducted (PKR)',
        'Ad Charges Deducted (PKR)',
        'Net Settlement Paid (PKR)',
        'Payout Method',
        'Payment Reference',
        'Settled At',
      ],
      filteredRecords.map((r) => [
        r.reportDate,
        r.dateRangeLabel,
        r.restaurantName,
        r.city,
        r.deliveredOrderCount,
        r.grossSubtotalPkr,
        r.commissionPercent,
        r.commissionPkr,
        r.adChargesDeductedPkr,
        r.netPayablePkr,
        r.payoutMethod,
        r.paymentRef || '',
        new Date(r.settledAt).toLocaleString('en-PK'),
      ])
    );
  };

  const handleExportSingleReportCsv = (record: SettlementHistoryRecord) => {
    const rows: Array<Array<string | number>> = [
      ['--- DAILY SETTLEMENT SUMMARY ---', '', '', '', '', ''],
      ['Report Date', record.reportDate, 'Store', record.restaurantName, 'Method', record.payoutMethod],
      ['Gross Item Sales', record.grossSubtotalPkr, `Platform Fee (${record.commissionPercent}%)`, record.commissionPkr, 'Ad Deductions', record.adChargesDeductedPkr],
      ['Net Settlement Paid', record.netPayablePkr, 'Reference', record.paymentRef || '—', 'Orders', record.deliveredOrderCount],
      ['', '', '', '', '', ''],
      ['--- ITEMIZED DELIVERED ORDERS ---', '', '', '', '', ''],
      ['Order Code', 'Date & Time', 'Customer', 'Item Subtotal (PKR)', 'Platform Fee (PKR)', 'Order Net (PKR)'],
      ...record.orders.map((o) => [
        o.orderCode,
        new Date(o.createdAt).toLocaleString('en-PK'),
        o.customerName,
        o.itemSubtotalPkr,
        o.feePkr,
        o.netPayoutPkr,
      ]),
    ];

    if (record.adDeductions.length > 0) {
      rows.push(
        ['', '', '', '', '', ''],
        ['--- ADVERTISING CHARGES DEDUCTED ---', '', '', '', '', ''],
        ['Ad ID', 'Campaign Headline', 'Placement', 'Duration (Days)', 'Charge Deducted (PKR)', ''],
        ...record.adDeductions.map((ad) => [
          ad.adId,
          ad.title,
          getAdPlacementLabel(ad.placement),
          ad.durationDays,
          ad.chargePkr,
          '',
        ])
      );
    }

    downloadCsv(
      `hsp-daily-settlement-${record.restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${record.reportDate}.csv`,
      ['Column 1', 'Column 2', 'Column 3', 'Column 4', 'Column 5', 'Column 6'],
      rows
    );
  };

  const handlePrintSingleReport = (record: SettlementHistoryRecord) => {
    setExpandedId(record.id);
    openPrintJob({
      title: `HSP-Daily-Settlement-${record.restaurantName.replace(/\s+/g, '-')}-${record.reportDate}`,
      subtitle: `Daily Settlement · ${record.restaurantName} (${record.reportDate})`,
      category: 'report',
      defaultSize: 'a4',
      content: (
        <div className="space-y-4 text-slate-900">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3 gap-3 hsp-print-header-row">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                HSP delivery — Daily Settlement Statement
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {record.restaurantName} ({record.city}) · Date: {record.reportDate}
              </p>
            </div>
            <div className="text-right text-xs text-slate-700">
              <p className="font-bold">Status: SETTLED ({record.payoutMethod})</p>
              {record.paymentRef && <p className="font-mono-tabular">Ref: {record.paymentRef}</p>}
              <p>Settled: {new Date(record.settledAt).toLocaleString('en-PK')}</p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 text-xs border border-slate-300 rounded-lg p-3 hsp-print-grid">
            <div>
              <p className="text-slate-500">Gross Item Sales</p>
              <p className="font-mono-tabular font-bold text-slate-900">
                {formatPkr(record.grossSubtotalPkr)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Platform Fee ({record.commissionPercent}%)</p>
              <p className="font-mono-tabular font-bold text-slate-900">
                -{formatPkr(record.commissionPkr)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Ad Deductions</p>
              <p className="font-mono-tabular font-bold text-slate-900">
                -{formatPkr(record.adChargesDeductedPkr)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Net Settlement Paid</p>
              <p className="font-mono-tabular font-extrabold text-slate-900">
                {formatPkr(record.netPayablePkr)}
              </p>
            </div>
          </div>

          {record.orders.length > 0 && (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-300">
                  <th className="text-left py-1.5 font-bold">Order</th>
                  <th className="text-left py-1.5 font-bold">Customer</th>
                  <th className="text-right py-1.5 font-bold">Subtotal</th>
                  <th className="text-right py-1.5 font-bold">Fee</th>
                  <th className="text-right py-1.5 font-bold">Net</th>
                </tr>
              </thead>
              <tbody>
                {record.orders.map((o) => (
                  <tr key={o.orderId} className="border-b border-slate-200">
                    <td className="py-1 font-mono-tabular font-semibold">{o.orderCode}</td>
                    <td className="py-1">{o.customerName}</td>
                    <td className="py-1 text-right font-mono-tabular">
                      {formatPkr(o.itemSubtotalPkr)}
                    </td>
                    <td className="py-1 text-right font-mono-tabular">-{formatPkr(o.feePkr)}</td>
                    <td className="py-1 text-right font-mono-tabular font-semibold">
                      {formatPkr(o.netPayoutPkr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {record.adDeductions.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-bold text-slate-800 mb-1">Advertising Deductions</p>
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {record.adDeductions.map((ad) => (
                    <tr key={ad.adId} className="border-b border-slate-200">
                      <td className="py-1">{ad.title}</td>
                      <td className="py-1">
                        {getAdPlacementLabel(ad.placement)} ({ad.durationDays}d)
                      </td>
                      <td className="py-1 text-right font-mono-tabular font-semibold">
                        -{formatPkr(ad.chargePkr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-2 border-t-2 border-slate-900 flex justify-between text-xs font-extrabold">
            <span>Final Net Paid ({record.payoutMethod})</span>
            <span className="font-mono-tabular">{formatPkr(record.netPayablePkr)}</span>
          </div>
        </div>
      ),
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h3 className="text-lg font-display font-extrabold text-white">
            Past Daily Settlement Reports
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            {isAdminView
              ? 'Archived immutable daily settlement snapshots stored in businessPayouts / settlement_history.'
              : 'Every End-of-Day payout settled by Admin is permanently archived here with itemized orders, fee deductions, and ad charges.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter date, ref, method..."
              className="pl-8 pr-3 py-2 text-xs rounded-xl bg-zinc-900 border border-zinc-800 text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 w-52"
            />
          </div>
          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={handleExportSummaryCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold hover:border-amber-400 hover:text-yellow-300 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Ledger CSV
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-zinc-800">
          <p className="text-xs text-zinc-400">Archived Days</p>
          <p className="text-xl font-mono-tabular font-bold text-white mt-1">{totals.reports}</p>
          <p className="text-[11px] text-zinc-500 mt-0.5 font-mono-tabular">
            {totals.orders} delivered orders
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-zinc-800">
          <p className="text-xs text-zinc-400">Gross Item Sales</p>
          <p className="text-xl font-mono-tabular font-bold text-white mt-1">
            {formatPkr(totals.gross)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Settled sales total</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-zinc-800">
          <p className="text-xs text-zinc-400">Platform Fees</p>
          <p className="text-xl font-mono-tabular font-bold text-amber-300 mt-1">
            -{formatPkr(totals.fees)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Order commission</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-zinc-800">
          <p className="text-xs text-zinc-400">Ad Deductions</p>
          <p className="text-xl font-mono-tabular font-bold text-rose-300 mt-1">
            -{formatPkr(totals.ads)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">In-app promotions</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0E0E14] border border-emerald-500/35 col-span-2 lg:col-span-1">
          <p className="text-xs text-emerald-300">Total Net Paid</p>
          <p className="text-xl font-mono-tabular font-bold text-emerald-400 mt-1">
            {formatPkr(totals.net)}
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Transferred to store</p>
        </div>
      </div>

      {/* Empty State */}
      {filteredRecords.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#0E0E14] border border-zinc-800 text-center space-y-2 no-print">
          <FileText className="w-8 h-8 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-white">No Past Daily Settlement Reports Found</p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Whenever Admin settles an End-of-Day payout for your business, a permanent daily report with all itemized orders, platform fees, and ad deductions appears here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3 no-print">
          {filteredRecords.map((record) => {
            const isExpanded = expandedId === record.id;
            return (
              <div
                key={record.id}
                className="rounded-2xl bg-[#0E0E14] border border-zinc-800 overflow-hidden"
              >
                {/* Row Header */}
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : record.id)}
                  className="w-full px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-left hover:bg-zinc-900/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular font-bold text-yellow-300">
                        <Calendar className="w-3.5 h-3.5" />
                        {record.reportDate}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="font-bold text-white">{record.restaurantName}</span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="text-emerald-400 font-semibold">Settled ({record.payoutMethod})</span>
                      {record.paymentRef && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span className="font-mono-tabular text-zinc-400">Ref: {record.paymentRef}</span>
                        </>
                      )}
                    </div>
                    <div className="text-xs text-zinc-400">
                      {record.deliveredOrderCount} delivered order{record.deliveredOrderCount === 1 ? '' : 's'}
                      <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                      Settled {new Date(record.settledAt).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                    <div className="text-right">
                      <p className="text-[11px] text-zinc-500">Gross</p>
                      <p className="text-xs font-mono-tabular text-zinc-200">
                        {formatPkr(record.grossSubtotalPkr)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-zinc-500">Fee ({record.commissionPercent}%)</p>
                      <p className="text-xs font-mono-tabular text-amber-300">
                        -{formatPkr(record.commissionPkr)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-zinc-500">Ads</p>
                      <p className="text-xs font-mono-tabular text-rose-300">
                        -{formatPkr(record.adChargesDeductedPkr)}
                      </p>
                    </div>
                    <div className="text-right min-w-[92px]">
                      <p className="text-[11px] text-emerald-300">Net Paid</p>
                      <p className="text-sm font-mono-tabular font-bold text-emerald-400">
                        {formatPkr(record.netPayablePkr)}
                      </p>
                    </div>
                    <span className="text-zinc-400">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </div>
                </button>

                {/* Expanded Daily Breakdown */}
                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-zinc-800 space-y-4 bg-[#0A0A0F]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-zinc-400">
                        Period: <span className="text-zinc-200 font-semibold">{record.dateRangeLabel}</span>
                        {record.settledByEmail && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                            Approved by <span className="text-zinc-300">{record.settledByEmail}</span>
                          </>
                        )}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePrintSingleReport(record)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:border-amber-400 hover:text-yellow-300"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print Daily Slip
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportSingleReportCsv(record)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-yellow-300 hover:bg-amber-500/25"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export CSV
                        </button>
                      </div>
                    </div>

                    {/* Itemized Delivered Orders Table */}
                    <div>
                      <h4 className="text-xs font-bold text-zinc-300 mb-2">
                        Itemized Delivered Orders ({record.orders.length})
                      </h4>
                      {record.orders.length === 0 ? (
                        <p className="text-xs text-zinc-500 py-2">No individual order lines recorded for this settlement.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-zinc-800">
                          <table className="w-full text-xs">
                            <thead className="bg-zinc-900/90 text-zinc-400 border-b border-zinc-800">
                              <tr>
                                <th className="text-left px-3 py-2 font-semibold">Order</th>
                                <th className="text-left px-3 py-2 font-semibold">Customer</th>
                                <th className="text-right px-3 py-2 font-semibold">Item Subtotal</th>
                                <th className="text-right px-3 py-2 font-semibold">Platform Fee</th>
                                <th className="text-right px-3 py-2 font-semibold">Order Net</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/80">
                              {record.orders.map((ord) => (
                                <tr key={`${record.id}-${ord.orderId}`} className="hover:bg-zinc-900/40">
                                  <td className="px-3 py-2 font-mono-tabular text-yellow-300 font-semibold">
                                    {ord.orderCode}
                                  </td>
                                  <td className="px-3 py-2 text-zinc-200">{ord.customerName}</td>
                                  <td className="px-3 py-2 text-right font-mono-tabular text-zinc-200">
                                    {formatPkr(ord.itemSubtotalPkr)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono-tabular text-amber-300">
                                    -{formatPkr(ord.feePkr)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono-tabular text-emerald-400 font-semibold">
                                    {formatPkr(ord.netPayoutPkr)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Ad Charges Deducted Section */}
                    <div>
                      <h4 className="text-xs font-bold text-zinc-300 mb-2">
                        Advertising Charges Deducted ({record.adDeductions.length})
                      </h4>
                      {record.adDeductions.length === 0 ? (
                        <p className="text-xs text-zinc-500">
                          Rs. 0 advertising deductions on this daily settlement.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-zinc-800">
                          <table className="w-full text-xs">
                            <thead className="bg-zinc-900/90 text-zinc-400 border-b border-zinc-800">
                              <tr>
                                <th className="text-left px-3 py-2 font-semibold">Campaign</th>
                                <th className="text-left px-3 py-2 font-semibold">Placement</th>
                                <th className="text-right px-3 py-2 font-semibold">Duration</th>
                                <th className="text-right px-3 py-2 font-semibold">Deducted</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/80">
                              {record.adDeductions.map((ad) => (
                                <tr key={`${record.id}-${ad.adId}`}>
                                  <td className="px-3 py-2 text-zinc-200 font-medium">{ad.title}</td>
                                  <td className="px-3 py-2 text-zinc-400">
                                    {getAdPlacementLabel(ad.placement)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono-tabular text-zinc-300">
                                    {ad.durationDays}d
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono-tabular text-rose-300 font-semibold">
                                    -{formatPkr(ad.chargePkr)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Settlement Reconciliation Footer */}
                    <div className="pt-3 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-400">
                        Reconciliation: {formatPkr(record.grossSubtotalPkr)} Gross −{' '}
                        {formatPkr(record.commissionPkr)} Fee − {formatPkr(record.adChargesDeductedPkr)} Ads
                      </span>
                      <span className="font-mono-tabular font-bold text-emerald-400 text-sm">
                        Net Settled: {formatPkr(record.netPayablePkr)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
