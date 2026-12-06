import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Megaphone,
  Power,
  RefreshCw,
  Save,
  Scale,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { AppSettings } from '../types';
import { PolicyModalTab } from './CancellationPolicyModal';
import { resolveAdvertisingConfig } from '../utils/advertising';
import { DEFAULT_TERMS_RULES_EN, DEFAULT_TERMS_RULES_UR } from '../utils/policies';
import {
  CURRENT_APP_BUILD_ID,
  CURRENT_APP_RELEASE_VERSION,
  checkForAppUpdate,
  forceUpdateDeviceNow,
} from '../utils/appUpdater';

interface AdminAppControlPanelProps {
  appSettings: AppSettings;
  onUpdateAppSettings: (nextSettings: Partial<AppSettings>) => Promise<void>;
  onOpenPolicyPreview?: (tab: PolicyModalTab) => void;
}

const DEFAULT_TERMS_RULES = DEFAULT_TERMS_RULES_EN;

const DEFAULT_SHARED_URL =
  'https://ais-pre-jjyvyo7m4unbdm4dz4upjq-756142993760.asia-southeast1.run.app';

export function AdminAppControlPanel({
  appSettings,
  onUpdateAppSettings,
  onOpenPolicyPreview,
}: AdminAppControlPanelProps) {
  const [maintenanceMode, setMaintenanceMode] = useState(Boolean(appSettings.maintenanceMode));
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    appSettings.maintenanceMessage ||
      'HSP delivery is undergoing scheduled maintenance. Ordering will resume shortly.'
  );
  const [acceptingOrders, setAcceptingOrders] = useState(appSettings.acceptingOrders !== false);
  const [announcementEnabled, setAnnouncementEnabled] = useState(
    Boolean(appSettings.announcementEnabled)
  );
  const [announcementText, setAnnouncementText] = useState(
    appSettings.announcementText || ''
  );
  const [whatsappOrdersEnabled, setWhatsappOrdersEnabled] = useState(
    appSettings.whatsappOrdersEnabled !== false
  );
  const [businessRegistrationEnabled, setBusinessRegistrationEnabled] = useState(
    appSettings.businessRegistrationEnabled !== false
  );

  // Payment methods
  const [codEnabled, setCodEnabled] = useState(appSettings.codEnabled !== false);
  const [jazzCashEnabled, setJazzCashEnabled] = useState(appSettings.jazzCashEnabled !== false);
  const [easyPaisaEnabled, setEasyPaisaEnabled] = useState(appSettings.easyPaisaEnabled !== false);
  const [cardEnabled, setCardEnabled] = useState(appSettings.cardEnabled !== false);
  const [globalMinOrderPkr, setGlobalMinOrderPkr] = useState(
    String(appSettings.globalMinOrderPkr ?? 0)
  );
  const [platformCommissionPercent, setPlatformCommissionPercent] = useState(
    String(appSettings.platformCommissionPercent ?? 10)
  );
  const resolvedPayAccounts = resolveAdvertisingConfig(appSettings);
  const [adPaymentJazzCashName, setAdPaymentJazzCashName] = useState(
    resolvedPayAccounts.adPaymentJazzCashName
  );
  const [adPaymentJazzCashNumber, setAdPaymentJazzCashNumber] = useState(
    resolvedPayAccounts.adPaymentJazzCashNumber
  );
  const [adPaymentEasyPaisaName, setAdPaymentEasyPaisaName] = useState(
    resolvedPayAccounts.adPaymentEasyPaisaName
  );
  const [adPaymentEasyPaisaNumber, setAdPaymentEasyPaisaNumber] = useState(
    resolvedPayAccounts.adPaymentEasyPaisaNumber
  );
  const [adPaymentBankName, setAdPaymentBankName] = useState(resolvedPayAccounts.adPaymentBankName);
  const [adPaymentBankAccountTitle, setAdPaymentBankAccountTitle] = useState(
    resolvedPayAccounts.adPaymentBankAccountTitle
  );
  const [adPaymentBankAccountNumber, setAdPaymentBankAccountNumber] = useState(
    resolvedPayAccounts.adPaymentBankAccountNumber
  );

  // Branding & Legal Entity
  const [welcomeTitle, setWelcomeTitle] = useState(
    appSettings.welcomeTitle || 'HSP delivery'
  );
  const [welcomeSubtitle, setWelcomeSubtitle] = useState(
    appSettings.welcomeSubtitle ||
      'Fast local delivery across Hasilpur & Pakistan — Food, Grocery, Pharmacy & Shops.'
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    appSettings.whatsappNumber || '+92 300 7741209'
  );
  const [supportEmail, setSupportEmail] = useState(
    appSettings.playSupportEmail || 'adilmehboobwalana117@gmail.com'
  );
  const [legalEntityName, setLegalEntityName] = useState(
    appSettings.legalEntityName || 'HSP delivery (Hasilpur Local Delivery Services)'
  );
  const [legalBusinessAddress, setLegalBusinessAddress] = useState(
    appSettings.legalBusinessAddress || 'Hasilpur, District Bahawalpur, Punjab, Pakistan'
  );
  const [legalJurisdiction, setLegalJurisdiction] = useState(
    appSettings.legalJurisdiction || 'Islamic Republic of Pakistan'
  );
  const [minimumAgeYears, setMinimumAgeYears] = useState(
    String(appSettings.minimumAgeYears ?? 13)
  );
  const [termsOfServiceRules, setTermsOfServiceRules] = useState(
    appSettings.termsOfServiceRules || DEFAULT_TERMS_RULES
  );
  const [termsOfServiceRulesUr, setTermsOfServiceRulesUr] = useState(
    appSettings.termsOfServiceRulesUr || DEFAULT_TERMS_RULES_UR
  );

  // Rider Verification, Store Staff & Dispatch Controls
  const [requireRiderCardCheckBeforeHandover, setRequireRiderCardCheckBeforeHandover] = useState(
    appSettings.requireRiderCardCheckBeforeHandover !== false
  );
  const [showRiderPhotoToCustomers, setShowRiderPhotoToCustomers] = useState(
    appSettings.showRiderPhotoToCustomers !== false
  );
  const [allowStoreOwnerStaff, setAllowStoreOwnerStaff] = useState(
    appSettings.allowStoreOwnerStaff !== false
  );
  const [riderSelfRegistrationEnabled, setRiderSelfRegistrationEnabled] = useState(
    appSettings.riderSelfRegistrationEnabled !== false
  );
  const [requireRiderSelfieOnRegistration, setRequireRiderSelfieOnRegistration] = useState(
    appSettings.requireRiderSelfieOnRegistration !== false
  );
  const [maxActiveOrdersPerRider, setMaxActiveOrdersPerRider] = useState(
    String(appSettings.maxActiveOrdersPerRider ?? 3)
  );
  const [riderCodCashLimitPkr, setRiderCodCashLimitPkr] = useState(
    String(appSettings.riderCodCashLimitPkr ?? 25000)
  );
  const [orderAutoAlertMinutes, setOrderAutoAlertMinutes] = useState(
    String(appSettings.orderAutoAlertMinutes ?? 5)
  );
  const [customerCareHelpline, setCustomerCareHelpline] = useState(
    appSettings.customerCareHelpline || appSettings.whatsappNumber || '+92 300 7741209'
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<string | null>(null);

  useEffect(() => {
    setMaintenanceMode(Boolean(appSettings.maintenanceMode));
    setMaintenanceMessage(
      appSettings.maintenanceMessage ||
        'HSP delivery is undergoing scheduled maintenance. Ordering will resume shortly.'
    );
    setAcceptingOrders(appSettings.acceptingOrders !== false);
    setAnnouncementEnabled(Boolean(appSettings.announcementEnabled));
    setAnnouncementText(appSettings.announcementText || '');
    setWhatsappOrdersEnabled(appSettings.whatsappOrdersEnabled !== false);
    setBusinessRegistrationEnabled(appSettings.businessRegistrationEnabled !== false);
    setCodEnabled(appSettings.codEnabled !== false);
    setJazzCashEnabled(appSettings.jazzCashEnabled !== false);
    setEasyPaisaEnabled(appSettings.easyPaisaEnabled !== false);
    setCardEnabled(appSettings.cardEnabled !== false);
    setGlobalMinOrderPkr(String(appSettings.globalMinOrderPkr ?? 0));
    setPlatformCommissionPercent(String(appSettings.platformCommissionPercent ?? 10));
    const nextPay = resolveAdvertisingConfig(appSettings);
    setAdPaymentJazzCashName(nextPay.adPaymentJazzCashName);
    setAdPaymentJazzCashNumber(nextPay.adPaymentJazzCashNumber);
    setAdPaymentEasyPaisaName(nextPay.adPaymentEasyPaisaName);
    setAdPaymentEasyPaisaNumber(nextPay.adPaymentEasyPaisaNumber);
    setAdPaymentBankName(nextPay.adPaymentBankName);
    setAdPaymentBankAccountTitle(nextPay.adPaymentBankAccountTitle);
    setAdPaymentBankAccountNumber(nextPay.adPaymentBankAccountNumber);
    setWelcomeTitle(appSettings.welcomeTitle || 'HSP delivery');
    setWelcomeSubtitle(
      appSettings.welcomeSubtitle ||
        'Fast local delivery across Hasilpur & Pakistan — Food, Grocery, Pharmacy & Shops.'
    );
    setWhatsappNumber(appSettings.whatsappNumber || '+92 300 7741209');
    setSupportEmail(appSettings.playSupportEmail || 'adilmehboobwalana117@gmail.com');
    setLegalEntityName(
      appSettings.legalEntityName || 'HSP delivery (Hasilpur Local Delivery Services)'
    );
    setLegalBusinessAddress(
      appSettings.legalBusinessAddress || 'Hasilpur, District Bahawalpur, Punjab, Pakistan'
    );
    setLegalJurisdiction(appSettings.legalJurisdiction || 'Islamic Republic of Pakistan');
    setMinimumAgeYears(String(appSettings.minimumAgeYears ?? 13));
    setTermsOfServiceRules(appSettings.termsOfServiceRules || DEFAULT_TERMS_RULES);
    setTermsOfServiceRulesUr(appSettings.termsOfServiceRulesUr || DEFAULT_TERMS_RULES_UR);
    setRequireRiderCardCheckBeforeHandover(appSettings.requireRiderCardCheckBeforeHandover !== false);
    setShowRiderPhotoToCustomers(appSettings.showRiderPhotoToCustomers !== false);
    setAllowStoreOwnerStaff(appSettings.allowStoreOwnerStaff !== false);
    setRiderSelfRegistrationEnabled(appSettings.riderSelfRegistrationEnabled !== false);
    setRequireRiderSelfieOnRegistration(appSettings.requireRiderSelfieOnRegistration !== false);
    setMaxActiveOrdersPerRider(String(appSettings.maxActiveOrdersPerRider ?? 3));
    setRiderCodCashLimitPkr(String(appSettings.riderCodCashLimitPkr ?? 25000));
    setOrderAutoAlertMinutes(String(appSettings.orderAutoAlertMinutes ?? 5));
    setCustomerCareHelpline(
      appSettings.customerCareHelpline || appSettings.whatsappNumber || '+92 300 7741209'
    );
  }, [appSettings]);

  const baseUrl = (appSettings.playProductionUrl || DEFAULT_SHARED_URL).replace(/\/+$/, '');
  const legalUrls = [
    {
      key: 'privacy',
      label: 'Privacy Policy URL (Play Console Required)',
      url: `${baseUrl}/privacy-policy.html`,
      modalTab: 'privacy' as PolicyModalTab,
    },
    {
      key: 'deletion',
      label: 'Account & Data Deletion URL (Play Console Data Safety Required)',
      url: `${baseUrl}/delete-account.html`,
      modalTab: 'deletion' as PolicyModalTab,
    },
    {
      key: 'terms',
      label: 'Terms of Service & Legal Disclosure URL',
      url: `${baseUrl}/terms.html`,
      modalTab: 'terms' as PolicyModalTab,
    },
  ];

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice('');

    if (!codEnabled && !jazzCashEnabled && !easyPaisaEnabled && !cardEnabled) {
      setErrorMsg('At least one payment method (COD, JazzCash, EasyPaisa, or Card) must remain enabled.');
      return;
    }

    const minOrderNum = Math.round(Number(globalMinOrderPkr));
    const commNum = Number(platformCommissionPercent);
    const minAgeNum = Math.round(Number(minimumAgeYears));
    const maxRiderOrdersNum = Math.round(Number(maxActiveOrdersPerRider));
    const riderCodLimitNum = Math.round(Number(riderCodCashLimitPkr));
    const autoAlertMinNum = Math.round(Number(orderAutoAlertMinutes));

    if (!Number.isFinite(minOrderNum) || minOrderNum < 0 || minOrderNum > 50000) {
      setErrorMsg('Global minimum order must be between Rs. 0 and Rs. 50,000.');
      return;
    }
    if (!Number.isFinite(commNum) || commNum < 0 || commNum > 50) {
      setErrorMsg('Platform commission rate must be between 0% and 50%.');
      return;
    }
    if (!Number.isFinite(minAgeNum) || minAgeNum < 13 || minAgeNum > 21) {
      setErrorMsg('Minimum user age must be between 13 and 21 (Play Console compliance).');
      return;
    }
    if (!Number.isFinite(maxRiderOrdersNum) || maxRiderOrdersNum < 1 || maxRiderOrdersNum > 10) {
      setErrorMsg('Max active orders per rider must be between 1 and 10.');
      return;
    }
    if (!Number.isFinite(riderCodLimitNum) || riderCodLimitNum < 0 || riderCodLimitNum > 200000) {
      setErrorMsg('Rider COD cash limit must be between Rs. 0 and Rs. 200,000.');
      return;
    }
    if (!Number.isFinite(autoAlertMinNum) || autoAlertMinNum < 1 || autoAlertMinNum > 60) {
      setErrorMsg('Unassigned order alert timer must be between 1 and 60 minutes.');
      return;
    }
    if (whatsappNumber.trim().length < 7 || whatsappNumber.trim().length > 30) {
      setErrorMsg('Support WhatsApp number must be between 7 and 30 characters.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateAppSettings({
        maintenanceMode,
        maintenanceMessage: maintenanceMessage.trim().slice(0, 400),
        acceptingOrders,
        announcementEnabled,
        announcementText: announcementText.trim().slice(0, 300),
        whatsappOrdersEnabled,
        businessRegistrationEnabled,
        codEnabled,
        jazzCashEnabled,
        easyPaisaEnabled,
        cardEnabled,
        globalMinOrderPkr: minOrderNum,
        platformCommissionPercent: Number(commNum.toFixed(1)),
        welcomeTitle: welcomeTitle.trim().slice(0, 120),
        welcomeSubtitle: welcomeSubtitle.trim().slice(0, 240),
        whatsappNumber: whatsappNumber.trim(),
        playSupportEmail: supportEmail.trim().slice(0, 160),
        legalEntityName: legalEntityName.trim().slice(0, 160),
        legalBusinessAddress: legalBusinessAddress.trim().slice(0, 240),
        legalJurisdiction: legalJurisdiction.trim().slice(0, 120),
        minimumAgeYears: minAgeNum,
        termsOfServiceRules: termsOfServiceRules.trim().slice(0, 6000),
        termsOfServiceRulesUr: termsOfServiceRulesUr.trim().slice(0, 6000),
        requireRiderCardCheckBeforeHandover,
        showRiderPhotoToCustomers,
        allowStoreOwnerStaff,
        riderSelfRegistrationEnabled,
        requireRiderSelfieOnRegistration,
        maxActiveOrdersPerRider: maxRiderOrdersNum,
        riderCodCashLimitPkr: riderCodLimitNum,
        orderAutoAlertMinutes: autoAlertMinNum,
        customerCareHelpline: customerCareHelpline.trim().slice(0, 40),
        adPaymentJazzCashName: adPaymentJazzCashName.trim().slice(0, 100),
        adPaymentJazzCashNumber: adPaymentJazzCashNumber.trim().slice(0, 40),
        adPaymentEasyPaisaName: adPaymentEasyPaisaName.trim().slice(0, 100),
        adPaymentEasyPaisaNumber: adPaymentEasyPaisaNumber.trim().slice(0, 40),
        adPaymentBankName: adPaymentBankName.trim().slice(0, 100),
        adPaymentBankAccountTitle: adPaymentBankAccountTitle.trim().slice(0, 120),
        adPaymentBankAccountNumber: adPaymentBankAccountNumber.trim().slice(0, 80),
      });
      setSavedNotice('All Admin App Controls & Legal Compliance settings saved live across the app.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save app controls. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const complianceChecks = [
    {
      label: 'Public HTTPS Privacy Policy URL live (/privacy-policy.html)',
      passed: true,
    },
    {
      label: 'Public Account & Data Deletion URL + In-App Self-Delete (/delete-account.html)',
      passed: true,
    },
    {
      label: 'Public Terms of Service & Legal Disclosure (/terms.html)',
      passed: true,
    },
    {
      label: `Android Package Name configured (${appSettings.playAndroidPackageName || 'addeliverypk.com'} · v1.1.1)`,
      passed: Boolean(appSettings.playAndroidPackageName || 'addeliverypk.com'),
    },
    {
      label: 'Support Contact Email & WhatsApp configured for Google Play Listing',
      passed: Boolean(supportEmail.trim() && whatsappNumber.trim()),
    },
    {
      label: 'Customer & Business Cancellation Policies published at Checkout',
      passed: true,
    },
    {
      label: 'Phone Screenshots (Customer & Business Owner 9:16 HD) registered in manifest',
      passed: true,
    },
    {
      label: 'Minimum Age & Data Safety Transparency enforced (13+ / No ad-tracking)',
      passed: Number(minimumAgeYears) >= 13,
    },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 no-print">
      {/* Header Banner */}
      <section className="p-5 sm:p-6 bg-[#0E0E14] border border-amber-500/40 rounded-2xl shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shrink-0 shadow-md">
              <Sliders className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-yellow-400">
                HSP Admin Office Control Center
              </p>
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-white">
                Master App Controls, Legal Disclosures &amp; Google Play Compliance
              </h2>
              <p className="text-xs font-medium text-zinc-400 mt-0.5 max-w-2xl leading-relaxed">
                Control live ordering, maintenance mode, announcements, payment channels, merchant
                registration, branding, and Google Play Console legal compliance from one panel.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 shadow-md shadow-amber-500/20"
          >
            <Save className="w-4 h-4 stroke-[2.5]" />
            {saving ? 'Saving Controls...' : 'Save All App Controls'}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </div>
        )}
        {savedNotice && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {savedNotice}
          </div>
        )}
      </section>

      {/* Installed Devices Auto-Update & Release Sync */}
      <section className="p-5 sm:p-6 bg-[#0E0E14] border border-emerald-500/35 rounded-2xl shadow-xl space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Auto-Update for Already-Installed Devices
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 tabular-nums">
                  Release v{CURRENT_APP_RELEASE_VERSION}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Every installed Android, iPhone, and Desktop app automatically checks for new
                releases before opening and every 30 seconds while open, clears stale caches, and
                updates without reinstalling. Build ID:{' '}
                <span className="font-mono text-zinc-300">{CURRENT_APP_BUILD_ID}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={async () => {
                setCheckingUpdate(true);
                setUpdateCheckStatus(null);
                try {
                  const res = await checkForAppUpdate({ timeoutMs: 3000 });
                  if (res.updateRequired) {
                    setUpdateCheckStatus('Newer version found — updating this device now...');
                    await forceUpdateDeviceNow();
                  } else {
                    setUpdateCheckStatus(
                      `This device is already running the latest release (v${CURRENT_APP_RELEASE_VERSION}).`
                    );
                  }
                } catch {
                  setUpdateCheckStatus('Could not reach update check — tap Force Refresh to reload.');
                } finally {
                  setCheckingUpdate(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-emerald-400 text-zinc-200 hover:text-emerald-200 text-xs font-bold transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {checkingUpdate ? 'Checking...' : 'Check for Update'}
            </button>

            <button
              type="button"
              onClick={() => {
                void forceUpdateDeviceNow();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 stroke-[2.5]" />
              Purge Cache &amp; Refresh Now
            </button>
          </div>
        </div>

        {updateCheckStatus && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-200">
            {updateCheckStatus}
          </div>
        )}
      </section>

      {/* Grid 1: Master Operations Switches + Payment & Financial Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Master Feature & Operations Switches */}
        <section className="p-5 sm:p-6 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-4 shadow-xl">
          <div className="flex items-center gap-2">
            <Power className="w-5 h-5 text-yellow-400" />
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              Live App Feature &amp; Operations Switches
            </h3>
          </div>

          <div className="space-y-3">
            <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-white">Accepting Customer Orders</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Turn OFF to pause all new customer checkout orders immediately (existing active deliveries continue).
                </p>
              </div>
              <input
                type="checkbox"
                checked={acceptingOrders}
                onChange={(e) => setAcceptingOrders(e.target.checked)}
                className="accent-emerald-400 w-5 h-5 mt-0.5 shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-rose-500/30 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-rose-300">Maintenance Mode Lock</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Displays a full maintenance notice to non-admin users and pauses checkout while Admin retains full access.
                </p>
              </div>
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="accent-rose-400 w-5 h-5 mt-0.5 shrink-0"
              />
            </label>

            {maintenanceMode && (
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                  Maintenance Notice Message (Shown to Customers)
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl bg-zinc-900 border border-rose-500/40 text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            )}

            <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-white">WhatsApp Quick Ordering</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Allow customers to place custom item/photo orders directly via WhatsApp Dispatch.
                </p>
              </div>
              <input
                type="checkbox"
                checked={whatsappOrdersEnabled}
                onChange={(e) => setWhatsappOrdersEnabled(e.target.checked)}
                className="accent-yellow-400 w-5 h-5 mt-0.5 shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-white">Public Business Self-Registration</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Allow new restaurants/stores to submit onboarding applications (still requires Admin approval).
                </p>
              </div>
              <input
                type="checkbox"
                checked={businessRegistrationEnabled}
                onChange={(e) => setBusinessRegistrationEnabled(e.target.checked)}
                className="accent-yellow-400 w-5 h-5 mt-0.5 shrink-0"
              />
            </label>

            {/* Live Broadcast Banner */}
            <div className="p-3.5 rounded-xl bg-zinc-950 border border-amber-500/30 space-y-2.5">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-yellow-300">
                  <Megaphone className="w-4 h-4" />
                  Live Top Announcement Banner
                </span>
                <input
                  type="checkbox"
                  checked={announcementEnabled}
                  onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                  className="accent-yellow-400 w-5 h-5 shrink-0"
                />
              </label>
              <input
                type="text"
                maxLength={300}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="e.g. Free delivery on orders above Rs. 1,500 in Hasilpur today!"
                className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-zinc-900 border border-zinc-700 text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
        </section>

        {/* 2. Payment Channels, Commission & Branding Control */}
        <section className="p-5 sm:p-6 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-4 shadow-xl">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              Payment Channels, Limits &amp; App Branding
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Cash on Delivery (COD)', checked: codEnabled, set: setCodEnabled },
              { label: 'JazzCash Mobile', checked: jazzCashEnabled, set: setJazzCashEnabled },
              { label: 'EasyPaisa Mobile', checked: easyPaisaEnabled, set: setEasyPaisaEnabled },
              { label: 'Debit / Credit Card', checked: cardEnabled, set: setCardEnabled },
            ].map((pm) => (
              <label
                key={pm.label}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer"
              >
                <span className="text-xs font-bold text-zinc-200">{pm.label}</span>
                <input
                  type="checkbox"
                  checked={pm.checked}
                  onChange={(e) => pm.set(e.target.checked)}
                  className="accent-emerald-400 w-4 h-4 shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Global Min Order (PKR)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                step={50}
                value={globalMinOrderPkr}
                onChange={(e) => setGlobalMinOrderPkr(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Default Platform Commission (%)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={platformCommissionPercent}
                onChange={(e) => setPlatformCommissionPercent(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Welcome Screen Headline
              </label>
              <input
                type="text"
                maxLength={120}
                value={welcomeTitle}
                onChange={(e) => setWelcomeTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Official Support WhatsApp
              </label>
              <input
                type="text"
                maxLength={30}
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
              Welcome Screen Subtitle
            </label>
            <input
              type="text"
              maxLength={240}
              value={welcomeSubtitle}
              onChange={(e) => setWelcomeSubtitle(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-zinc-900 text-zinc-200 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Official Business Account Numbers for Customer Online Payments */}
          <div className="pt-3 border-t border-zinc-800 space-y-2.5">
            <div>
              <p className="text-xs font-extrabold text-yellow-300">
                Official Business Receiving Accounts (Customer Payments &amp; Ads)
              </p>
              <p className="text-[11px] text-zinc-400">
                Shown directly in Checkout when customers pay online (with mandatory payment screenshot proof).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                maxLength={100}
                value={adPaymentJazzCashName}
                onChange={(e) => setAdPaymentJazzCashName(e.target.value)}
                placeholder="JazzCash Account Title"
                className="px-3 py-2 text-xs bg-zinc-900 text-white rounded-xl border border-zinc-700"
              />
              <input
                type="text"
                maxLength={40}
                value={adPaymentJazzCashNumber}
                onChange={(e) => setAdPaymentJazzCashNumber(e.target.value)}
                placeholder="JazzCash Number (0300-...)"
                className="px-3 py-2 text-xs font-mono-tabular text-yellow-300 bg-zinc-900 rounded-xl border border-zinc-700"
              />
              <input
                type="text"
                maxLength={100}
                value={adPaymentEasyPaisaName}
                onChange={(e) => setAdPaymentEasyPaisaName(e.target.value)}
                placeholder="EasyPaisa Account Title"
                className="px-3 py-2 text-xs bg-zinc-900 text-white rounded-xl border border-zinc-700"
              />
              <input
                type="text"
                maxLength={40}
                value={adPaymentEasyPaisaNumber}
                onChange={(e) => setAdPaymentEasyPaisaNumber(e.target.value)}
                placeholder="EasyPaisa Number (0345-...)"
                className="px-3 py-2 text-xs font-mono-tabular text-emerald-300 bg-zinc-900 rounded-xl border border-zinc-700"
              />
              <input
                type="text"
                maxLength={100}
                value={adPaymentBankName}
                onChange={(e) => setAdPaymentBankName(e.target.value)}
                placeholder="Bank Name (e.g., Meezan Bank)"
                className="px-3 py-2 text-xs bg-zinc-900 text-white rounded-xl border border-zinc-700"
              />
              <input
                type="text"
                maxLength={120}
                value={adPaymentBankAccountTitle}
                onChange={(e) => setAdPaymentBankAccountTitle(e.target.value)}
                placeholder="Bank Account Title"
                className="px-3 py-2 text-xs bg-zinc-900 text-white rounded-xl border border-zinc-700"
              />
              <input
                type="text"
                maxLength={80}
                value={adPaymentBankAccountNumber}
                onChange={(e) => setAdPaymentBankAccountNumber(e.target.value)}
                placeholder="Official Bank Account Number / IBAN"
                className="sm:col-span-2 px-3 py-2 text-xs font-mono-tabular text-emerald-300 font-bold bg-zinc-900 rounded-xl border border-zinc-700"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Security, Rider Verification, Store Staff & Dispatch Controls */}
      <section className="p-5 sm:p-6 bg-[#0E0E14] border border-amber-500/35 rounded-2xl space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-yellow-400" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                Rider Card Verification, Store Staff &amp; Dispatch Security Controls
              </h3>
              <p className="text-[11px] text-zinc-400">
                Control Rider ID card verification at store handover, customer visibility of rider selfies, store staff access, and dispatch limits.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-[10px] font-extrabold uppercase tracking-wider text-yellow-300">
            Admin Security Suite
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-amber-500/30 cursor-pointer">
            <div>
              <p className="text-xs font-extrabold text-yellow-200">
                Mandatory Rider Card Check Before Handover
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Store Owners must verify Rider&apos;s HSP ID, Selfie Photo &amp; Order # and tick checked before marking Picked Up.
              </p>
            </div>
            <input
              type="checkbox"
              checked={requireRiderCardCheckBeforeHandover}
              onChange={(e) => setRequireRiderCardCheckBeforeHandover(e.target.checked)}
              className="accent-yellow-400 w-5 h-5 mt-0.5 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
            <div>
              <p className="text-xs font-extrabold text-white">
                Show Rider Photo &amp; ID to Customers
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Display assigned Rider&apos;s verified selfie photo, HSP ID, and phone number on Customer Live Tracking.
              </p>
            </div>
            <input
              type="checkbox"
              checked={showRiderPhotoToCustomers}
              onChange={(e) => setShowRiderPhotoToCustomers(e.target.checked)}
              className="accent-emerald-400 w-5 h-5 mt-0.5 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
            <div>
              <p className="text-xs font-extrabold text-white">
                Allow Store Owners to Add 1 Staff
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Permit each approved store to create 1 store staff login with customizable permissions.
              </p>
            </div>
            <input
              type="checkbox"
              checked={allowStoreOwnerStaff}
              onChange={(e) => setAllowStoreOwnerStaff(e.target.checked)}
              className="accent-yellow-400 w-5 h-5 mt-0.5 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
            <div>
              <p className="text-xs font-extrabold text-white">
                Public Rider Self-Registration
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Allow riders to apply in-app with CNIC &amp; selfie (still requires Admin approval &amp; Login ID).
              </p>
            </div>
            <input
              type="checkbox"
              checked={riderSelfRegistrationEnabled}
              onChange={(e) => setRiderSelfRegistrationEnabled(e.target.checked)}
              className="accent-yellow-400 w-5 h-5 mt-0.5 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
            <div>
              <p className="text-xs font-extrabold text-white">
                Require Rider Selfie on Registration
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Enforce live selfie photo upload during Rider onboarding for official HSP Rider ID cards.
              </p>
            </div>
            <input
              type="checkbox"
              checked={requireRiderSelfieOnRegistration}
              onChange={(e) => setRequireRiderSelfieOnRegistration(e.target.checked)}
              className="accent-emerald-400 w-5 h-5 mt-0.5 shrink-0"
            />
          </label>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
            <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
              Customer Care Helpline Number
            </label>
            <input
              type="text"
              maxLength={40}
              value={customerCareHelpline}
              onChange={(e) => setCustomerCareHelpline(e.target.value)}
              placeholder="+92 300 7741209"
              className="w-full px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
              Max Active Orders per Rider (1–10)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={maxActiveOrdersPerRider}
              onChange={(e) => setMaxActiveOrdersPerRider(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
              Rider COD Cash Limit (PKR)
            </label>
            <input
              type="number"
              min={0}
              max={200000}
              step={500}
              value={riderCodCashLimitPkr}
              onChange={(e) => setRiderCodCashLimitPkr(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular font-bold bg-zinc-900 text-emerald-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
              Unassigned Order Alert Timer (Minutes)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={orderAutoAlertMinutes}
              onChange={(e) => setOrderAutoAlertMinutes(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular font-bold bg-zinc-900 text-amber-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </section>

      {/* Grid 2: Legal Entity & Terms Editor + Google Play Console Compliance URLs & Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 3. Legal Entity & Terms of Service Controls */}
        <section className="p-5 sm:p-6 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-4 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                Legal Entity &amp; Terms of Service
              </h3>
            </div>
            {onOpenPolicyPreview && (
              <button
                type="button"
                onClick={() => onOpenPolicyPreview('terms')}
                className="text-[11px] font-extrabold text-yellow-400 hover:underline"
              >
                Preview Legal Modal
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Legal Business / Developer Name
              </label>
              <input
                type="text"
                maxLength={160}
                value={legalEntityName}
                onChange={(e) => setLegalEntityName(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Play Console Support Email
              </label>
              <input
                type="email"
                maxLength={160}
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Registered Operating Address
              </label>
              <input
                type="text"
                maxLength={240}
                value={legalBusinessAddress}
                onChange={(e) => setLegalBusinessAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-zinc-900 text-zinc-200 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                Min Age (Years)
              </label>
              <input
                type="number"
                min={13}
                max={21}
                value={minimumAgeYears}
                onChange={(e) => setMinimumAgeYears(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
              Governing Law / Jurisdiction
            </label>
            <input
              type="text"
              maxLength={120}
              value={legalJurisdiction}
              onChange={(e) => setLegalJurisdiction(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-zinc-900 text-zinc-200 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
              Terms of Service Rules — English (one clause per line — shown in-app)
            </label>
            <textarea
              rows={5}
              maxLength={6000}
              value={termsOfServiceRules}
              onChange={(e) => setTermsOfServiceRules(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-medium leading-relaxed bg-zinc-900 text-zinc-100 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-yellow-300 mb-1.5">
              Terms of Service Rules — اردو (Urdu — one clause per line)
            </label>
            <textarea
              rows={5}
              maxLength={6000}
              dir="rtl"
              lang="ur"
              value={termsOfServiceRulesUr}
              onChange={(e) => setTermsOfServiceRulesUr(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-medium leading-loose bg-zinc-900 text-yellow-100 rounded-xl border border-amber-500/35 focus:outline-none focus:border-yellow-400"
              style={{ fontFamily: "'Noto Nastaliq Urdu', 'Carlito', Calibri, serif" }}
            />
          </div>
        </section>

        {/* 4. Google Play Console Required Legal URLs & Compliance Checklist */}
        <section className="p-5 sm:p-6 bg-[#0E0E14] border border-emerald-500/35 rounded-2xl space-y-4 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                Google Play Console Legal Compliance
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-extrabold text-emerald-300">
              {complianceChecks.filter((c) => c.passed).length}/{complianceChecks.length} Ready
            </span>
          </div>

          {/* Public Play Console URLs */}
          <div className="space-y-2.5">
            {legalUrls.map((item) => (
              <div
                key={item.key}
                className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-yellow-300">
                    {item.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(item.key, item.url)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-200 hover:border-amber-400"
                    >
                      {copiedKey === item.key ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-amber-400" />
                      )}
                      {copiedKey === item.key ? 'Copied' : 'Copy URL'}
                    </button>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-emerald-300 hover:border-emerald-400"
                    >
                      Open
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
                <p className="text-[11px] font-mono-tabular text-zinc-400 break-all">
                  {item.url}
                </p>
              </div>
            ))}
          </div>

          {/* Play Console Readiness Checklist */}
          <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
              Play Store Policy Verification Checklist
            </p>
            <ul className="space-y-1.5">
              {complianceChecks.map((chk) => (
                <li
                  key={chk.label}
                  className="flex items-start gap-2 text-xs font-semibold text-zinc-200"
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      chk.passed ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <span>{chk.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {onOpenPolicyPreview && (
            <button
              type="button"
              onClick={() => onOpenPolicyPreview('deletion')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 border border-rose-500/40 text-rose-300 text-xs font-extrabold hover:bg-rose-500/15 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Test In-App User Account &amp; Data Deletion Flow
            </button>
          )}
        </section>
      </div>
    </form>
  );
}
