import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  IdCard,
  PlusCircle,
  Search,
  Wallet,
  RotateCcw,
  MessageSquare,
} from 'lucide-react';
import { Order, SupportMessage, UserProfileRecord, WalletTransaction } from '../types';
import { formatPkr } from '../data/pakistanData';

interface AdminCustomerWalletsPanelProps {
  isOwner: boolean;
  canManageWallets: boolean;
  customerProfiles: UserProfileRecord[];
  orders: Order[];
  walletTransactions: WalletTransaction[];
  supportMessages?: SupportMessage[];
  onCreditCustomerWallet: (payload: {
    userId: string;
    customerCode: string;
    customerName: string;
    amountPkr: number;
    reason: string;
    orderId?: string;
    orderCode?: string;
  }) => Promise<void>;
  onSearchOrdersByCustomerCode?: (customerCode: string) => void;
}

export function AdminCustomerWalletsPanel({
  isOwner,
  canManageWallets,
  customerProfiles,
  orders,
  walletTransactions,
  supportMessages = [],
  onCreditCustomerWallet,
  onSearchOrdersByCustomerCode,
}: AdminCustomerWalletsPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [creditAmount, setCreditAmount] = useState<string>('');
  const [creditReason, setCreditReason] = useState<string>('Cancelled order refund credited to HSP Wallet');
  const [creditOrderCode, setCreditOrderCode] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [creditingOrderId, setCreditingOrderId] = useState<string | null>(null);

  const canCredit = isOwner || canManageWallets;

  // Build unified directory merging Firestore user profiles + customers observed in orders
  const directory = useMemo(() => {
    const map = new Map<
      string,
      {
        uid: string;
        customerCode: string;
        displayName: string;
        email?: string;
        phone?: string;
        walletBalancePkr: number;
        orderCount: number;
        cancelledCount: number;
      }
    >();

    customerProfiles.forEach((p) => {
      map.set(p.uid, {
        uid: p.uid,
        customerCode: p.customerCode || `CST-${p.uid.slice(0, 5).toUpperCase()}`,
        displayName: p.displayName || 'Customer',
        email: p.email,
        phone: p.phone,
        walletBalancePkr: Math.max(0, Math.round(p.walletBalancePkr || 0)),
        orderCount: 0,
        cancelledCount: 0,
      });
    });

    orders.forEach((o) => {
      const existing = map.get(o.customerId);
      if (existing) {
        existing.orderCount += 1;
        if (o.status === 'cancelled') existing.cancelledCount += 1;
        if (!existing.phone && o.customerPhone) existing.phone = o.customerPhone;
        if (o.customerCode && existing.customerCode.startsWith('CST-') === false) {
          existing.customerCode = o.customerCode;
        }
      } else {
        map.set(o.customerId, {
          uid: o.customerId,
          customerCode: o.customerCode || `CST-${o.customerId.slice(0, 5).toUpperCase()}`,
          displayName: o.customerName || 'Customer',
          phone: o.customerPhone,
          walletBalancePkr: 0,
          orderCount: 1,
          cancelledCount: o.status === 'cancelled' ? 1 : 0,
        });
      }
    });

    const list = Array.from(map.values());
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list.sort((a, b) => b.walletBalancePkr - a.walletBalancePkr || b.orderCount - a.orderCount);
    return list.filter(
      (c) =>
        c.customerCode.toLowerCase().includes(q) ||
        c.displayName.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [customerProfiles, orders, searchQuery]);

  const cancelledOrdersForRefund = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders
      .filter((o) => o.status === 'cancelled')
      .filter((o) => {
        if (!q) return true;
        return (
          o.orderCode.toLowerCase().includes(q) ||
          (o.customerCode || '').toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.customerPhone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.cancelledAt || b.updatedAt).localeCompare(a.cancelledAt || a.updatedAt));
  }, [orders, searchQuery]);

  const customerSupportMessages = useMemo(() => {
    return supportMessages
      .filter((m) => m.senderRole === 'customer')
      .slice(-12)
      .reverse();
  }, [supportMessages]);

  const selectedCustomer = directory.find((c) => c.uid === selectedUserId) || null;

  const handleManualCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCredit) return;
    setFeedback(null);
    if (!selectedCustomer) {
      setFeedback({ type: 'err', msg: 'Please select a customer by Customer ID first.' });
      return;
    }
    const amt = Math.round(Number(creditAmount) || 0);
    if (amt <= 0 || amt > 500000) {
      setFeedback({ type: 'err', msg: 'Enter a valid credit amount in PKR (1 to 500,000).' });
      return;
    }
    setSubmitting(true);
    try {
      await onCreditCustomerWallet({
        userId: selectedCustomer.uid,
        customerCode: selectedCustomer.customerCode,
        customerName: selectedCustomer.displayName,
        amountPkr: amt,
        reason: creditReason.trim() || 'Cancelled order refund credited to HSP Wallet',
        orderCode: creditOrderCode.trim() || undefined,
      });
      setCreditAmount('');
      setCreditOrderCode('');
      setFeedback({
        type: 'ok',
        msg: `Credited ${formatPkr(amt)} to ${selectedCustomer.displayName} (${selectedCustomer.customerCode}). Customer can use it on their next order.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Could not credit customer wallet.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickCreditCancelledOrder = async (order: Order) => {
    if (!canCredit) return;
    setFeedback(null);
    const refundAmt = Math.max(1, Math.round(order.totalPkr));
    const customerCode =
      order.customerCode ||
      customerProfiles.find((p) => p.uid === order.customerId)?.customerCode ||
      `CST-${order.customerId.slice(0, 5).toUpperCase()}`;

    setCreditingOrderId(order.id);
    try {
      await onCreditCustomerWallet({
        userId: order.customerId,
        customerCode,
        customerName: order.customerName,
        amountPkr: refundAmt,
        reason: `Cancelled Order #${order.orderCode} refund credited to HSP Wallet`,
        orderId: order.id,
        orderCode: order.orderCode,
      });
      setFeedback({
        type: 'ok',
        msg: `Credited ${formatPkr(refundAmt)} for cancelled Order #${order.orderCode} to ${order.customerName} (${customerCode}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Could not credit cancelled order refund.',
      });
    } finally {
      setCreditingOrderId(null);
    }
  };

  const totalWalletLiabilityPkr = directory.reduce((s, c) => s + c.walletBalancePkr, 0);

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <section className="p-5 sm:p-6 bg-[#0E0E14] border border-amber-500/35 rounded-2xl space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Customer Wallets, Refunds &amp; Customer ID Search
              </h2>
              <p className="text-xs font-semibold text-zinc-400">
                {canCredit
                  ? 'Admin & Permitted Accountant can credit cancelled-order refunds into any Customer Wallet for their next order.'
                  : 'View-only mode. Admin must grant Customer Wallet permission to credit refunds.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-emerald-950/50 border border-emerald-400/35 text-right">
              <p className="text-[10px] font-bold uppercase text-emerald-300">Active Customer Wallets Total</p>
              <p className="text-base font-mono-tabular font-black text-amber-300">
                {formatPkr(totalWalletLiabilityPkr)}
              </p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-yellow-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Customer ID (CST-...), name, phone..."
                className="pl-9 pr-3.5 py-2.5 text-xs font-semibold rounded-xl border border-amber-500/35 bg-zinc-900 text-white placeholder:text-zinc-500 focus:outline-none focus:border-yellow-400 w-72"
              />
            </div>
          </div>
        </div>

        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-bold border ${
              feedback.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-950/60 border-rose-400/40 text-rose-200'
            }`}
          >
            {feedback.msg}
          </div>
        )}
      </section>

      {/* Credit Customer Wallet Form + Cancelled Orders Quick Refund Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Manual Credit Form */}
        <section className="p-5 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-4 shadow-xl">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-yellow-400" />
            <h3 className="text-sm font-extrabold text-white">
              Add Refund / Credit to Customer Wallet
            </h3>
          </div>

          <form onSubmit={handleManualCredit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-amber-300 mb-1">
                Select Customer (by Customer ID) *
              </label>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                disabled={!canCredit}
                className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:outline-none focus:border-yellow-400"
              >
                <option value="">-- Choose Customer ID --</option>
                {directory.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.customerCode} · {c.displayName} ({c.phone || c.email || 'No phone'}) — Bal: {formatPkr(c.walletBalancePkr)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1">
                  Amount to Credit (PKR) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={500000}
                  required
                  disabled={!canCredit}
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  placeholder="e.g., 850"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold rounded-xl bg-zinc-900 border border-zinc-700 text-yellow-300 focus:outline-none focus:border-yellow-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1">
                  Cancelled Order # (Optional)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  disabled={!canCredit}
                  value={creditOrderCode}
                  onChange={(e) => setCreditOrderCode(e.target.value)}
                  placeholder="e.g., HSP-4821"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:outline-none focus:border-yellow-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-amber-300 mb-1">
                Credit Reason / Note *
              </label>
              <input
                type="text"
                required
                maxLength={180}
                disabled={!canCredit}
                value={creditReason}
                onChange={(e) => setCreditReason(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:outline-none focus:border-yellow-400"
              />
            </div>

            <button
              type="submit"
              disabled={!canCredit || submitting || !selectedCustomer}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 font-extrabold text-xs hover:brightness-105 disabled:opacity-45 transition-all"
            >
              {submitting
                ? 'Crediting Customer Wallet...'
                : selectedCustomer
                  ? `Credit Wallet for ${selectedCustomer.displayName} (${selectedCustomer.customerCode})`
                  : 'Select a Customer to Credit Wallet'}
            </button>
          </form>
        </section>

        {/* Cancelled Orders Quick Refund Queue */}
        <section className="p-5 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-3.5 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-extrabold text-white">
                Cancelled Orders — Quick Refund to Wallet ({cancelledOrdersForRefund.length})
              </h3>
            </div>
          </div>

          {cancelledOrdersForRefund.length === 0 ? (
            <div className="p-6 rounded-xl bg-zinc-950/60 border border-zinc-800 text-center text-xs text-zinc-400">
              No cancelled orders waiting for wallet refund.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {cancelledOrdersForRefund.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-extrabold text-yellow-400">
                        #{ord.orderCode}
                      </span>
                      {ord.customerCode && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 font-mono text-[10px] font-extrabold text-amber-300">
                          {ord.customerCode}
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-zinc-400">{ord.paymentMethod}</span>
                    </div>
                    <p className="text-xs font-bold text-white mt-0.5">
                      {ord.customerName} · {ord.restaurantName}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Bill: <strong className="text-amber-300">{formatPkr(ord.totalPkr)}</strong>
                      {ord.cancellationReason ? ` · ${ord.cancellationReason}` : ''}
                    </p>
                  </div>

                  {ord.cancelledRefundCreditedToWallet ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-[11px] font-extrabold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Credited ({formatPkr(ord.cancelledRefundAmountPkr || ord.totalPkr)})
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canCredit || creditingOrderId === ord.id}
                      onClick={() => handleQuickCreditCancelledOrder(ord)}
                      className="px-3 py-2 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-extrabold hover:bg-emerald-300 disabled:opacity-45"
                    >
                      {creditingOrderId === ord.id
                        ? 'Crediting...'
                        : `Credit ${formatPkr(ord.totalPkr)} to Wallet`}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Customer Directory by Customer ID */}
      <section className="bg-[#0E0E14] border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IdCard className="w-5 h-5 text-yellow-400" />
            <h3 className="text-sm font-extrabold text-white">
              Customer Directory &amp; Wallet Balances ({directory.length})
            </h3>
          </div>
          <span className="text-xs text-zinc-400">
            Click &ldquo;View Orders&rdquo; to filter Orders &amp; Analytics by Customer ID
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-900/70 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-3 px-4 font-extrabold">Customer ID</th>
                <th className="py-3 px-4 font-extrabold">Name &amp; Contact</th>
                <th className="py-3 px-4 font-extrabold text-right">Orders</th>
                <th className="py-3 px-4 font-extrabold text-right">Wallet Balance</th>
                <th className="py-3 px-4 font-extrabold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {directory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-zinc-400">
                    No customers match your search yet.
                  </td>
                </tr>
              ) : (
                directory.map((c) => (
                  <tr key={c.uid} className="hover:bg-zinc-900/40">
                    <td className="py-3 px-4 font-mono-tabular font-extrabold text-amber-300">
                      {c.customerCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{c.displayName}</div>
                      <div className="text-[11px] text-zinc-400">
                        {c.phone || '—'} {c.email ? `· ${c.email}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-zinc-200">
                      {c.orderCount}
                      {c.cancelledCount > 0 && (
                        <span className="text-rose-400 ml-1">({c.cancelledCount} cancelled)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-extrabold text-emerald-300">
                      {formatPkr(c.walletBalancePkr)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onSearchOrdersByCustomerCode && (
                          <button
                            type="button"
                            onClick={() => onSearchOrdersByCustomerCode(c.customerCode)}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/40 text-amber-300 font-bold hover:bg-amber-500/15"
                          >
                            View Orders
                          </button>
                        )}
                        {canCredit && (
                          <button
                            type="button"
                            onClick={() => setSelectedUserId(c.uid)}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-zinc-950 font-extrabold hover:bg-amber-300"
                          >
                            Credit Wallet
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Incoming Customer Support Messages (with Name + Customer ID) */}
      {customerSupportMessages.length > 0 && (
        <section className="p-5 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-3 shadow-xl">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-yellow-400" />
            <h3 className="text-sm font-extrabold text-white">
              Recent Customer Support Messages (Name &amp; Customer ID)
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {customerSupportMessages.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-white">{m.senderName}</span>
                    {m.customerCode && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 font-mono text-[10px] font-extrabold text-emerald-300">
                        {m.customerCode}
                      </span>
                    )}
                    {m.orderCode && (
                      <span className="font-mono text-[10px] font-bold text-amber-300">
                        #{m.orderCode}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-300">{m.text}</p>
                  <p className="text-[10px] text-zinc-500">
                    {new Date(m.createdAt).toLocaleString('en-PK')}
                  </p>
                </div>
                {m.customerCode && onSearchOrdersByCustomerCode && (
                  <button
                    type="button"
                    onClick={() => onSearchOrdersByCustomerCode(m.customerCode!)}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/40 text-[11px] font-bold text-amber-300 hover:bg-amber-500/15"
                  >
                    Lookup Orders
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Wallet Ledger */}
      {walletTransactions.length > 0 && (
        <section className="p-5 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-3 shadow-xl">
          <h3 className="text-sm font-extrabold text-white">
            Recent Wallet Credits &amp; Debits ({walletTransactions.length})
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {walletTransactions.slice(0, 30).map((tx) => (
              <div
                key={tx.id}
                className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-extrabold text-amber-300">{tx.customerCode}</span>{' '}
                  <span className="font-bold text-white">{tx.customerName}</span> —{' '}
                  <span className="text-zinc-300">{tx.reason}</span>
                  <div className="text-[10px] text-zinc-500 mt-0.5">
                    By {tx.performedByName} ({tx.performedByRole}) ·{' '}
                    {new Date(tx.createdAt).toLocaleString('en-PK')}
                  </div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div
                    className={`font-extrabold ${
                      tx.type === 'credit' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {tx.type === 'credit' ? '+' : '-'}
                    {formatPkr(tx.amountPkr)}
                  </div>
                  <div className="text-[10px] text-zinc-500">Bal: {formatPkr(tx.balanceAfterPkr)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
