import React, { useState } from 'react';
import {
  X,
  Wallet,
  MapPin,
  History,
  MessageCircle,
  Globe,
  Volume2,
  VolumeX,
  Bell,
  BellRing,
  ShieldCheck,
  Headphones,
  UserCheck,
  Store,
  LogIn,
  LogOut,
  Heart,
  Truck,
  ChevronRight,
  FileText,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Language, PushNotification, UserRoleMode } from '../types';
import { LoyaltyTierInfo } from '../utils/loyalty';
import { PWAInstallButton } from './PWAInstallButton';

interface CustomerAccountSheetProps {
  open: boolean;
  onClose: () => void;
  customerName: string;
  customerCode: string;
  customerWalletBalancePkr: number;
  selectedCityName: string;
  loyaltyTier: LoyaltyTierInfo;
  completedOrdersCount: number;
  favoritesCount: number;
  activeOrdersCount: number;
  language: Language;
  soundMuted: boolean;
  notifications: PushNotification[];
  unreadCount: number;
  notifPermission: NotificationPermission | 'unsupported';
  dismissedNotifBanner: boolean;
  isSignedIn: boolean;
  isOwner: boolean;
  effectiveRole: UserRoleMode;
  roleLabel: string;
  showWhatsAppOrder: boolean;
  onOpenWallet: () => void;
  onOpenTrack: () => void;
  onOpenHistory: () => void;
  onOpenFavorites: () => void;
  onOpenWhatsAppOrder: () => void;
  onToggleLanguage: () => void;
  onToggleSound: () => void;
  onMarkNotificationsRead: () => void;
  onTestSound: () => void;
  onEnableBackgroundAlerts: () => void;
  onOpenRoleModal: () => void;
  onSwitchOwnerRole: (role: UserRoleMode) => void;
  onOpenBusinessPortal: () => void;
  onOpenSupport: () => void;
  onOpenPolicy: (tab: 'privacy' | 'terms') => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onInstalledRolePrompt: () => void;
}

export function CustomerAccountSheet({
  open,
  onClose,
  customerName,
  customerCode,
  customerWalletBalancePkr,
  selectedCityName,
  loyaltyTier,
  completedOrdersCount,
  favoritesCount,
  activeOrdersCount,
  language,
  soundMuted,
  notifications,
  unreadCount,
  notifPermission,
  dismissedNotifBanner,
  isSignedIn,
  isOwner,
  effectiveRole,
  roleLabel,
  showWhatsAppOrder,
  onOpenWallet,
  onOpenTrack,
  onOpenHistory,
  onOpenFavorites,
  onOpenWhatsAppOrder,
  onToggleLanguage,
  onToggleSound,
  onMarkNotificationsRead,
  onTestSound,
  onEnableBackgroundAlerts,
  onOpenRoleModal,
  onSwitchOwnerRole,
  onOpenBusinessPortal,
  onOpenSupport,
  onOpenPolicy,
  onSignIn,
  onSignOut,
  onInstalledRolePrompt,
}: CustomerAccountSheetProps) {
  const [showAlerts, setShowAlerts] = useState(false);

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Account and menu"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 bg-[#061229]/60 backdrop-blur-sm"
            onClick={onClose}
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.9 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full sm:max-w-lg max-h-[88vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-[#E2E8F0]"
          >
            {/* Drag handle on mobile */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center bg-[#061229]">
              <span className="w-10 h-1.5 rounded-full bg-white/30" />
            </div>

            {/* Midnight Blue Header Card */}
            <div className="bg-[#061229] text-white px-5 pt-4 pb-5 space-y-3 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#F2CA52] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{selectedCityName}, Pakistan</span>
                  </p>
                  <h2 className="text-lg font-display font-extrabold text-white truncate mt-0.5">
                    {customerName}
                  </h2>
                  <p className="text-xs font-semibold text-white/80 font-mono-tabular">
                    ID: {customerCode} · {loyaltyTier.label} ({completedOrdersCount} orders)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close account menu"
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => runAndClose(onOpenWallet)}
                className="w-full px-4 py-3 rounded-2xl bg-[#0B1D40] border border-[#F2CA52]/40 hover:border-[#F2CA52] flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-left">
                  <span className="w-9 h-9 rounded-xl bg-[#F2CA52] text-[#061229] flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4 stroke-[2.5]" />
                  </span>
                  <span>
                    <span className="block text-[11px] font-semibold text-white/75">
                      HSP Wallet Balance
                    </span>
                    <span className="block text-base font-extrabold font-mono-tabular text-[#F2CA52]">
                      Rs. {Math.max(0, Math.round(customerWalletBalancePkr)).toLocaleString()}
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#F2CA52] shrink-0" />
              </button>
            </div>

            {/* Clean White Scrollable Menu Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#F8FAFC]">
              {/* Primary Shortcuts */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenTrack)}
                  className="min-h-[56px] p-3 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#061229] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#061229]/8 text-[#061229] flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4 stroke-[2.2]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold text-[#061229] truncate">
                      Track Order
                    </span>
                    <span className="block text-[11px] font-semibold text-[#64748B] truncate font-mono-tabular">
                      {activeOrdersCount > 0 ? `${activeOrdersCount} active` : 'Live map'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => runAndClose(onOpenHistory)}
                  className="min-h-[56px] p-3 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#061229] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#061229]/8 text-[#061229] flex items-center justify-center shrink-0">
                    <History className="w-4 h-4 stroke-[2.2]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold text-[#061229] truncate">
                      Order History
                    </span>
                    <span className="block text-[11px] font-semibold text-[#64748B] truncate">
                      Receipts &amp; re-order
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => runAndClose(onOpenFavorites)}
                  className="min-h-[56px] p-3 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#061229] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#FFF1F2] text-[#BE123C] flex items-center justify-center shrink-0">
                    <Heart className="w-4 h-4 stroke-[2.2]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold text-[#061229] truncate">
                      Saved Stores
                    </span>
                    <span className="block text-[11px] font-semibold text-[#64748B] truncate font-mono-tabular">
                      {favoritesCount} favorites
                    </span>
                  </span>
                </button>

                {showWhatsAppOrder && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenWhatsAppOrder)}
                    className="min-h-[56px] p-3 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] hover:border-[#047857] text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0">
                      <MessageCircle className="w-4 h-4 stroke-[2.2]" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-[#064E3B] truncate">
                        WhatsApp Order
                      </span>
                      <span className="block text-[11px] font-semibold text-[#047857] truncate">
                        Order anything
                      </span>
                    </span>
                  </button>
                )}
              </div>

              {/* Owner Quick Role Switcher */}
              {isOwner && (
                <div className="p-3 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
                  <p className="text-[11px] font-extrabold text-[#475569] uppercase tracking-wider">
                    Admin Quick Role Switch
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { role: 'admin', label: 'Admin' },
                        { role: 'customer', label: 'Customer' },
                        { role: 'business', label: 'Store' },
                        { role: 'rider', label: 'Rider' },
                      ] as Array<{ role: UserRoleMode; label: string }>
                    ).map(({ role, label }) => {
                      const active = effectiveRole === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => runAndClose(() => onSwitchOwnerRole(role))}
                          className={`min-h-[38px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#061229] text-[#F2CA52]'
                              : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Settings & Preferences List */}
              <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden divide-y divide-[#F1F5F9]">
                <button
                  type="button"
                  onClick={onToggleLanguage}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                    <Globe className="w-4 h-4 text-[#007494]" />
                    App Language
                  </span>
                  <span className="text-xs font-extrabold text-[#061229] bg-[#F1F5F9] px-2.5 py-1 rounded-lg">
                    {language === 'en' ? 'English · اردو' : 'اردو · English'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleSound}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                    {soundMuted ? (
                      <VolumeX className="w-4 h-4 text-[#64748B]" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#047857]" />
                    )}
                    Order Sounds
                  </span>
                  <span className="text-xs font-extrabold text-[#334155]">
                    {soundMuted ? 'Muted' : 'Sound On'}
                  </span>
                </button>

                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAlerts((v) => !v);
                      onMarkNotificationsRead();
                    }}
                    className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                      <Bell className="w-4 h-4 text-[#B45309]" />
                      Notifications &amp; Alerts
                    </span>
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#334155] font-mono-tabular">
                      {unreadCount > 0 ? `${unreadCount} new` : `${notifications.length}`}
                      <ChevronRight
                        className={`w-4 h-4 text-[#64748B] transition-transform ${
                          showAlerts ? 'rotate-90' : ''
                        }`}
                      />
                    </span>
                  </button>
                  {showAlerts && (
                    <div className="px-4 pb-3 space-y-2 bg-[#F8FAFC]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#64748B]">Recent updates</span>
                        <button
                          type="button"
                          onClick={onTestSound}
                          className="text-[11px] font-extrabold text-[#007494] hover:underline cursor-pointer"
                        >
                          Test Sound
                        </button>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1.5">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-[#64748B] py-2">No notifications yet.</p>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className="p-2.5 rounded-xl bg-white border border-[#E2E8F0]"
                            >
                              <p className="text-xs font-extrabold text-[#061229]">{n.title}</p>
                              <p className="text-[11px] font-medium text-[#475569]">{n.body}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {notifPermission === 'default' && !dismissedNotifBanner && (
                  <button
                    type="button"
                    onClick={onEnableBackgroundAlerts}
                    className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 bg-[#FFFBEB] hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 text-xs font-extrabold text-[#92400E]">
                      <BellRing className="w-4 h-4 text-[#B45309]" />
                      Enable Background Order Alerts
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#B45309]" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => runAndClose(onOpenRoleModal)}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                    <UserCheck className="w-4 h-4 text-[#061229]" />
                    Switch Role / Partner Login
                  </span>
                  <span className="text-xs font-bold text-[#64748B] truncate max-w-[110px]">
                    {roleLabel}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => runAndClose(onOpenBusinessPortal)}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                    <Store className="w-4 h-4 text-[#061229]" />
                    Bring Your Business Online
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B]" />
                </button>
              </div>

              {/* Support & Legal */}
              <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden divide-y divide-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenSupport)}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                    <Headphones className="w-4 h-4 text-[#007494]" />
                    Help &amp; Support Chat
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B]" />
                </button>

                <button
                  type="button"
                  onClick={() => runAndClose(() => onOpenPolicy('privacy'))}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                    <ShieldCheck className="w-4 h-4 text-[#047857]" />
                    Privacy Policy (EN / اردو)
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B]" />
                </button>

                <button
                  type="button"
                  onClick={() => runAndClose(() => onOpenPolicy('terms'))}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3 text-xs font-bold text-[#0F172A]">
                    <FileText className="w-4 h-4 text-[#475569]" />
                    Terms &amp; Policies (EN / اردو)
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#64748B]" />
                </button>
              </div>

              {/* Install App & Auth Actions */}
              <div className="flex items-center gap-2.5 pt-1 pb-2">
                <PWAInstallButton
                  onInstalledRolePrompt={() => runAndClose(onInstalledRolePrompt)}
                  className="flex-1 min-h-[46px] justify-center"
                />
                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={() => runAndClose(onSignOut)}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:bg-[#FFE4E6] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => runAndClose(onSignIn)}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#061229] text-[#F2CA52] text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:bg-[#0B1D40] transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Sign In with Google
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
