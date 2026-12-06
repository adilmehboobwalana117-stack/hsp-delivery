import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Eye,
  FileText,
  Languages,
  RotateCcw,
  Save,
  ShieldAlert,
  Store,
  UserCheck,
} from 'lucide-react';
import { AppSettings, Order } from '../types';
import { formatPkr } from '../data/pakistanData';
import {
  DEFAULT_CANCELLATION_POLICIES,
  resolveCancellationPolicies,
} from '../utils/policies';
import { PolicyModalTab } from './CancellationPolicyModal';

interface AdminPoliciesPanelProps {
  appSettings: AppSettings;
  orders: Order[];
  onUpdateAppSettings: (nextSettings: Partial<AppSettings>) => Promise<void>;
  onOpenPolicyPreview?: (tab: PolicyModalTab) => void;
}

export function AdminPoliciesPanel({
  appSettings,
  orders,
  onUpdateAppSettings,
  onOpenPolicyPreview,
}: AdminPoliciesPanelProps) {
  const livePolicy = resolveCancellationPolicies(appSettings);

  const [custFreeCancel, setCustFreeCancel] = useState<boolean>(
    livePolicy.customerFreeCancelBeforeAccept
  );
  const [custLateFee, setCustLateFee] = useState<string>(
    String(livePolicy.customerLateCancelFeePkr)
  );
  const [custRefundHrs, setCustRefundHrs] = useState<string>(
    String(livePolicy.customerRefundWindowHours)
  );
  const [custRules, setCustRules] = useState<string>(livePolicy.customerPolicyRules);
  const [custRulesUr, setCustRulesUr] = useState<string>(livePolicy.customerPolicyRulesUr || '');

  const [bizSlaMin, setBizSlaMin] = useState<string>(
    String(livePolicy.businessResponseSlaMinutes)
  );
  const [bizMaxMonthly, setBizMaxMonthly] = useState<string>(
    String(livePolicy.businessMaxMonthlyCancellations)
  );
  const [bizPenalty, setBizPenalty] = useState<string>(
    String(livePolicy.businessCancelPenaltyPkr)
  );
  const [bizRules, setBizRules] = useState<string>(livePolicy.businessPolicyRules);
  const [bizRulesUr, setBizRulesUr] = useState<string>(livePolicy.businessPolicyRulesUr || '');

  const [riderRules, setRiderRules] = useState<string>(livePolicy.riderPolicyRules || '');
  const [riderRulesUr, setRiderRulesUr] = useState<string>(livePolicy.riderPolicyRulesUr || '');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    const resolved = resolveCancellationPolicies(appSettings);
    setCustFreeCancel(resolved.customerFreeCancelBeforeAccept);
    setCustLateFee(String(resolved.customerLateCancelFeePkr));
    setCustRefundHrs(String(resolved.customerRefundWindowHours));
    setCustRules(resolved.customerPolicyRules);
    setCustRulesUr(resolved.customerPolicyRulesUr || '');
    setBizSlaMin(String(resolved.businessResponseSlaMinutes));
    setBizMaxMonthly(String(resolved.businessMaxMonthlyCancellations));
    setBizPenalty(String(resolved.businessCancelPenaltyPkr));
    setBizRules(resolved.businessPolicyRules);
    setBizRulesUr(resolved.businessPolicyRulesUr || '');
    setRiderRules(resolved.riderPolicyRules || '');
    setRiderRulesUr(resolved.riderPolicyRulesUr || '');
  }, [appSettings]);

  const cancelledOrders = orders.filter((o) => o.status === 'cancelled');
  const customerCancelledCount = cancelledOrders.filter(
    (o) => o.cancelledBy === 'customer'
  ).length;
  const businessCancelledCount = cancelledOrders.filter(
    (o) =>
      o.cancelledBy === 'business' ||
      (o.cancelledBy !== 'customer' && o.cancelledBy !== 'admin')
  ).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice('');

    const lateFeeNum = Math.round(Number(custLateFee));
    const refundHrsNum = Math.round(Number(custRefundHrs));
    const slaNum = Math.round(Number(bizSlaMin));
    const maxMonthlyNum = Math.round(Number(bizMaxMonthly));
    const penaltyNum = Math.round(Number(bizPenalty));

    if (!Number.isFinite(lateFeeNum) || lateFeeNum < 0 || lateFeeNum > 5000) {
      setErrorMsg('Customer late cancellation fee must be between Rs. 0 and Rs. 5,000.');
      return;
    }
    if (!Number.isFinite(refundHrsNum) || refundHrsNum < 1 || refundHrsNum > 168) {
      setErrorMsg('Prepaid refund window must be between 1 and 168 hours.');
      return;
    }
    if (!Number.isFinite(slaNum) || slaNum < 1 || slaNum > 60) {
      setErrorMsg('Business response SLA must be between 1 and 60 minutes.');
      return;
    }
    if (!Number.isFinite(maxMonthlyNum) || maxMonthlyNum < 1 || maxMonthlyNum > 50) {
      setErrorMsg('Business max monthly cancellations must be between 1 and 50.');
      return;
    }
    if (!Number.isFinite(penaltyNum) || penaltyNum < 0 || penaltyNum > 10000) {
      setErrorMsg('Business post-acceptance cancellation penalty must be between Rs. 0 and Rs. 10,000.');
      return;
    }
    if (custRules.trim().length < 10 || custRules.trim().length > 4000) {
      setErrorMsg('Customer English policy rules must be between 10 and 4,000 characters.');
      return;
    }
    if (bizRules.trim().length < 10 || bizRules.trim().length > 4000) {
      setErrorMsg('Business Owner English policy rules must be between 10 and 4,000 characters.');
      return;
    }
    if (riderRules.trim().length < 10 || riderRules.trim().length > 4000) {
      setErrorMsg('Rider English policy rules must be between 10 and 4,000 characters.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateAppSettings({
        customerFreeCancelBeforeAccept: custFreeCancel,
        customerLateCancelFeePkr: lateFeeNum,
        customerRefundWindowHours: refundHrsNum,
        customerPolicyRules: custRules.trim(),
        customerPolicyRulesUr: custRulesUr.trim().slice(0, 4000),
        businessResponseSlaMinutes: slaNum,
        businessMaxMonthlyCancellations: maxMonthlyNum,
        businessCancelPenaltyPkr: penaltyNum,
        businessPolicyRules: bizRules.trim(),
        businessPolicyRulesUr: bizRulesUr.trim().slice(0, 4000),
        riderPolicyRules: riderRules.trim(),
        riderPolicyRulesUr: riderRulesUr.trim().slice(0, 4000),
      });
      setSavedNotice('English & Urdu policies saved live across Checkout, Tracking, Store Portal & Rider Registration.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setErrorMsg('');
    setSavedNotice('');
    setSaving(true);
    try {
      await onUpdateAppSettings({ ...DEFAULT_CANCELLATION_POLICIES });
      setSavedNotice('Restored default English & Urdu Customer, Business Owner & Rider policies.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 no-print">
      <section className="p-5 sm:p-6 bg-[#081734] border border-[#d4af37]/35 rounded-2xl space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-400/15 border border-[#d4af37]/40 text-yellow-300 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Bilingual Policies Manager (English &amp; اردو)
              </h2>
              <p className="text-xs font-semibold text-[#fde68a]/85">
                Edit Customer, Store Owner, and Rider policies in both English and Urdu. Changes sync live everywhere in the app.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenPolicyPreview && (
              <button
                type="button"
                onClick={() => onOpenPolicyPreview('customer')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#040d21] border border-[#d4af37]/40 text-xs font-bold text-yellow-300 hover:bg-yellow-400/15 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview Bilingual Modal
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#040d21] border border-[#d4af37]/25 text-xs font-bold text-[#fde68a] hover:border-yellow-400 hover:text-yellow-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset English &amp; Urdu Defaults
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#040d21] border border-[#d4af37]/25">
            <p className="text-[#fde68a] font-semibold">Total Cancelled Orders</p>
            <p className="text-xl font-mono font-extrabold text-white mt-1 tabular-nums">
              {cancelledOrders.length}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#040d21] border border-[#d4af37]/25">
            <p className="text-yellow-300 font-semibold">Cancelled by Customers</p>
            <p className="text-xl font-mono font-extrabold text-yellow-300 mt-1 tabular-nums">
              {customerCancelledCount}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#040d21] border border-[#d4af37]/25">
            <p className="text-yellow-200 font-semibold">Rejected / Cancelled by Stores</p>
            <p className="text-xl font-mono font-extrabold text-white mt-1 tabular-nums">
              {businessCancelledCount}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-5 pt-2">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Customer Policy */}
            <div className="p-5 rounded-2xl bg-[#040d21] border border-[#d4af37]/30 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-yellow-400" />
                  <h3 className="text-sm font-extrabold text-white">Customer Policy</h3>
                </div>
                <span className="text-[11px] font-bold text-yellow-300 inline-flex items-center gap-1">
                  <Languages className="w-3.5 h-3.5" /> EN + اردو
                </span>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#081734] border border-[#d4af37]/25 cursor-pointer">
                <input
                  type="checkbox"
                  checked={custFreeCancel}
                  onChange={(e) => setCustFreeCancel(e.target.checked)}
                  className="accent-yellow-400 w-4 h-4 mt-0.5 shrink-0"
                />
                <span className="text-xs font-semibold text-white leading-relaxed">
                  Allow customers to cancel orders free of charge before store accepts.
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#fde68a] mb-1.5">
                    Late Cancellation Fee (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step={10}
                    required
                    value={custLateFee}
                    onChange={(e) => setCustLateFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold bg-[#081734] text-yellow-300 rounded-xl border border-[#d4af37]/40 focus:outline-none focus:border-yellow-400"
                  />
                  <p className="text-[10px] text-[#fde68a]/75 mt-1">
                    Max late fee ({formatPkr(Number(custLateFee) || 0)})
                  </p>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#fde68a] mb-1.5">
                    Prepaid Refund Window (Hours)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    step={1}
                    required
                    value={custRefundHrs}
                    onChange={(e) => setCustRefundHrs(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-yellow-300 mb-1.5">
                  Customer Policy Rules — English (one per line)
                </label>
                <textarea
                  rows={6}
                  maxLength={4000}
                  required
                  value={custRules}
                  onChange={(e) => setCustRules(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-medium leading-relaxed bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-yellow-300 mb-1.5 text-right" dir="rtl">
                  کسٹمر پالیسی قوانین — اردو (ہر سطر میں ایک اصول)
                </label>
                <textarea
                  dir="rtl"
                  rows={6}
                  maxLength={4000}
                  value={custRulesUr}
                  onChange={(e) => setCustRulesUr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm leading-[2] text-right bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                />
              </div>
            </div>

            {/* 2. Business Owner Policy */}
            <div className="p-5 rounded-2xl bg-[#040d21] border border-[#d4af37]/30 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Store className="w-5 h-5 text-yellow-400" />
                  <h3 className="text-sm font-extrabold text-white">Store Owner Policy</h3>
                </div>
                <span className="text-[11px] font-bold text-yellow-300 inline-flex items-center gap-1">
                  <Languages className="w-3.5 h-3.5" /> EN + اردو
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#fde68a] mb-1.5">
                    Response SLA (Min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    step={1}
                    required
                    value={bizSlaMin}
                    onChange={(e) => setBizSlaMin(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#fde68a] mb-1.5">
                    Max / Month Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={1}
                    required
                    value={bizMaxMonthly}
                    onChange={(e) => setBizMaxMonthly(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold bg-[#081734] text-yellow-300 rounded-xl border border-[#d4af37]/40 focus:outline-none focus:border-yellow-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#fde68a] mb-1.5">
                    Post-Accept Penalty
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    step={10}
                    required
                    value={bizPenalty}
                    onChange={(e) => setBizPenalty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold bg-[#081734] text-yellow-200 rounded-xl border border-[#d4af37]/40 focus:outline-none focus:border-yellow-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-yellow-300 mb-1.5">
                  Store Owner Policy Rules — English (one per line)
                </label>
                <textarea
                  rows={6}
                  maxLength={4000}
                  required
                  value={bizRules}
                  onChange={(e) => setBizRules(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-medium leading-relaxed bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-yellow-300 mb-1.5 text-right" dir="rtl">
                  دکاندار پالیسی قوانین — اردو (ہر سطر میں ایک اصول)
                </label>
                <textarea
                  dir="rtl"
                  rows={6}
                  maxLength={4000}
                  value={bizRulesUr}
                  onChange={(e) => setBizRulesUr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm leading-[2] text-right bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                />
              </div>

              <div className="p-3 rounded-xl bg-yellow-400/10 border border-[#d4af37]/30 text-[11px] font-semibold text-[#fde68a] flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                <span>
                  Stores see their live monthly counter ({bizMaxMonthly}/month) and must verify the Rider&apos;s HSP Card before order handover.
                </span>
              </div>
            </div>
          </div>

          {/* 3. Delivery Rider Policy (English + Urdu) */}
          <div className="p-5 rounded-2xl bg-[#040d21] border border-[#d4af37]/35 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bike className="w-5 h-5 text-yellow-400" />
                <h3 className="text-sm font-extrabold text-white">
                  Delivery Rider Policy (Mandatory During Rider Registration)
                </h3>
              </div>
              <span className="text-[11px] font-bold text-yellow-300 inline-flex items-center gap-1">
                <Languages className="w-3.5 h-3.5" /> English + اردو
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-yellow-300 mb-1.5">
                  Rider Policy Rules — English
                </label>
                <textarea
                  rows={6}
                  maxLength={4000}
                  required
                  value={riderRules}
                  onChange={(e) => setRiderRules(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-medium leading-relaxed bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-yellow-300 mb-1.5 text-right" dir="rtl">
                  رائیڈر پالیسی قوانین — اردو
                </label>
                <textarea
                  dir="rtl"
                  rows={6}
                  maxLength={4000}
                  value={riderRulesUr}
                  onChange={(e) => setRiderRulesUr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm leading-[2] text-right bg-[#081734] text-white rounded-xl border border-[#d4af37]/30 focus:outline-none focus:border-yellow-400"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-yellow-400/15 border border-yellow-400/50 text-xs font-bold text-yellow-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-yellow-400" />
              {errorMsg}
            </div>
          )}
          {savedNotice && (
            <div className="p-3 rounded-xl bg-yellow-400/15 border border-[#d4af37]/50 text-xs font-bold text-yellow-300">
              {savedNotice}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center gap-2 shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving Policies...' : 'Save English & Urdu Policies'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
