import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Bike,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCog,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  AccessPass,
  Restaurant,
  Rider,
  StaffMember,
  StoreStaffAccount,
  UserRoleMode,
} from '../types';
import { hashEmailForPass, verifyPasswordAgainstPass } from '../utils/hash';
import {
  formatSuspensionRemaining,
  formatSuspensionUntilDate,
  isAccountSuspended,
} from '../utils/suspension';
import { ObsidianAnimatedInput } from './ObsidianAnimatedInput';

export interface RoleSessionGrant {
  role: UserRoleMode;
  loginId?: string;
  riderId?: string;
  businessId?: string;
  staffMember?: StaffMember;
  storeStaffMember?: StoreStaffAccount;
  customerEmail?: string;
}

interface RoleAccessModalProps {
  open: boolean;
  currentRole: UserRoleMode;
  isOwnerUser: boolean;
  userEmail?: string | null;
  riders: Rider[];
  restaurants: Restaurant[];
  staffMembers: StaffMember[];
  welcomeTitle?: string;
  welcomeSubtitle?: string;
  reasonLabel?: string;
  onSelectRole: (grant: RoleSessionGrant) => void;
  onOpenBusinessRegister: () => void;
  onOpenRiderRegister: () => void;
  onRequestGoogleSignIn: () => Promise<unknown>;
  onClose?: () => void;
}

const ROLE_CARDS: Array<{
  id: Exclude<UserRoleMode, 'admin'>;
  title: string;
  subtitle: string;
  Icon: typeof ShoppingBag;
}> = [
  {
    id: 'customer',
    title: 'Customer',
    subtitle: 'Email ID only',
    Icon: ShoppingBag,
  },
  {
    id: 'business',
    title: 'Store Owner / Staff',
    subtitle: 'Email + ID + Password',
    Icon: Store,
  },
  {
    id: 'staff',
    title: 'Staff / Manager',
    subtitle: 'Email + ID + Password',
    Icon: UserCog,
  },
  {
    id: 'rider',
    title: 'Delivery Rider',
    subtitle: 'Email + Login ID',
    Icon: Bike,
  },
];

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function RoleAccessModal({
  open,
  currentRole,
  isOwnerUser,
  userEmail,
  riders,
  restaurants,
  staffMembers,
  welcomeTitle = 'Welcome to HSP delivery',
  welcomeSubtitle = 'Fast, reliable local delivery across Hasilpur & Pakistan.',
  reasonLabel,
  onSelectRole,
  onOpenBusinessRegister,
  onOpenRiderRegister,
  onRequestGoogleSignIn,
  onClose,
}: RoleAccessModalProps) {
  const [pendingRole, setPendingRole] = useState<'customer' | 'rider' | 'business' | 'staff' | null>(null);
  const [loginIdInput, setLoginIdInput] = useState('');
  const [partnerEmailInput, setPartnerEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [customerEmailInput, setCustomerEmailInput] = useState(userEmail || '');
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [suspendedNotice, setSuspendedNotice] = useState<{
    name: string;
    roleLabel: string;
    loginId: string;
    suspendedUntil: string;
    reason?: string;
  } | null>(null);
  const [noticeNowMs, setNoticeNowMs] = useState<number>(() => Date.now());
  const [shakeNonce, setShakeNonce] = useState(0);

  useEffect(() => {
    if (!suspendedNotice) return;
    const tick = () => {
      const now = Date.now();
      setNoticeNowMs(now);
      if (!isAccountSuspended({ suspendedUntil: suspendedNotice.suspendedUntil }, now)) {
        setSuspendedNotice(null);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [suspendedNotice]);

  if (!open) return null;

  const isValidEmail = (val: string) => EMAIL_PATTERN.test(val.trim());
  const isCustomerEmailValid = isValidEmail(customerEmailInput);
  const isPartnerEmailValid = isValidEmail(partnerEmailInput);
  const isLoginIdValid = loginIdInput.trim().length >= 3;
  const requiresPassword = pendingRole === 'business' || pendingRole === 'staff';
  const isPasswordValid = passwordInput.trim().length >= 6;

  const triggerError = (message: string) => {
    setSuspendedNotice(null);
    setAuthError(message);
    setShakeNonce((n) => n + 1);
  };

  const handleCardClick = (roleId: Exclude<UserRoleMode, 'admin'>) => {
    setAuthError(null);
    setSuspendedNotice(null);
    setLoginIdInput('');
    setPasswordInput('');
    if (roleId === 'customer' && userEmail) {
      onSelectRole({ role: 'customer', customerEmail: userEmail });
      return;
    }
    setPendingRole(roleId);
  };

  const handleCustomerEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const email = customerEmailInput.trim().toLowerCase();
    if (!isValidEmail(email)) {
      triggerError('Please enter a valid Customer Email address.');
      return;
    }
    onSelectRole({ role: 'customer', customerEmail: email });
  };

  const handleVerifyPartnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRole || pendingRole === 'customer') return;

    const enteredEmail = partnerEmailInput.trim().toLowerCase();
    const code = loginIdInput.trim().toUpperCase();
    const enteredPassword = passwordInput.trim();
    const needsPassword = pendingRole === 'business' || pendingRole === 'staff';

    if (!isValidEmail(enteredEmail)) {
      triggerError('Please enter your Owner-approved Email address.');
      return;
    }
    if (!code) {
      triggerError('Please enter your Owner-approved Login ID.');
      return;
    }
    if (needsPassword && enteredPassword.length < 6) {
      triggerError('Please enter the Password provided by the HSP App Owner (minimum 6 characters).');
      return;
    }

    setVerifying(true);
    setAuthError(null);
    setSuspendedNotice(null);

    try {
      const enteredHash = await hashEmailForPass(enteredEmail);

      // Delivery Riders retain Email + Login ID sign-in
      if (pendingRole === 'rider') {
        const localRider = riders.find(
          (r) => (r.loginId || '').trim().toUpperCase() === code
        );
        if (localRider) {
          if (localRider.email && localRider.email.trim().toLowerCase() !== enteredEmail) {
            triggerError('Email ID does not match the Owner-approved email for this Rider Login ID.');
            return;
          }
          if (isAccountSuspended(localRider) && localRider.suspendedUntil) {
            setSuspendedNotice({
              name: localRider.name,
              roleLabel: 'Delivery Rider',
              loginId: code,
              suspendedUntil: localRider.suspendedUntil,
              reason: localRider.suspensionReason,
            });
            setShakeNonce((n) => n + 1);
            return;
          }
          onSelectRole({
            role: 'rider',
            riderId: localRider.id,
            loginId: code,
            customerEmail: enteredEmail,
          });
          return;
        }
      }

      // Check Firestore accessPasses/{code} for Owner-issued credentials (required for Password roles)
      try {
        const snap = await getDoc(doc(db, 'accessPasses', code));
        if (snap.exists()) {
          const pass = snap.data() as AccessPass;
          const matchesRole =
            pendingRole === 'business'
              ? pass.roleType === 'business' || pass.roleType === 'store_staff'
              : pass.roleType === pendingRole;

          if (!matchesRole) {
            triggerError('This Login ID does not match the selected role.');
            return;
          }
          if (!pass.active) {
            triggerError(
              pass.roleType === 'store_staff'
                ? 'This Store Staff account is paused by the HSP App Owner.'
                : 'This account has been deactivated by the HSP App Owner.'
            );
            return;
          }
          if (pass.emailHash && pass.emailHash !== enteredHash) {
            triggerError('Email ID does not match the Owner-approved email for this Login ID.');
            return;
          }

          if (needsPassword) {
            if (!pass.passwordSalt || !pass.passwordHash) {
              triggerError(
                'Password not set yet for this ID — please ask the HSP App Owner to issue your password.'
              );
              return;
            }
            const ok = await verifyPasswordAgainstPass(enteredPassword, pass);
            if (!ok) {
              triggerError('Incorrect password. Please check the password issued by the HSP App Owner.');
              return;
            }
          }

          if (
            (pass.roleType === 'rider' || pass.roleType === 'business') &&
            isAccountSuspended(pass) &&
            pass.suspendedUntil
          ) {
            setSuspendedNotice({
              name: pass.label,
              roleLabel: pass.roleType === 'rider' ? 'Delivery Rider' : 'Business Owner',
              loginId: code,
              suspendedUntil: pass.suspendedUntil,
              reason: pass.suspensionReason,
            });
            setShakeNonce((n) => n + 1);
            return;
          }

          if (pass.roleType === 'rider') {
            onSelectRole({
              role: 'rider',
              riderId: pass.targetId,
              loginId: code,
              customerEmail: enteredEmail,
            });
            return;
          }

          if (pass.roleType === 'business') {
            const localBiz = restaurants.find((r) => r.id === pass.targetId);
            if (localBiz && isAccountSuspended(localBiz) && localBiz.suspendedUntil) {
              setSuspendedNotice({
                name: localBiz.name,
                roleLabel: 'Business Owner',
                loginId: code,
                suspendedUntil: localBiz.suspendedUntil,
                reason: localBiz.suspensionReason,
              });
              setShakeNonce((n) => n + 1);
              return;
            }
            onSelectRole({
              role: 'business',
              businessId: pass.targetId,
              loginId: code,
              customerEmail: enteredEmail,
            });
            return;
          }

          if (pass.roleType === 'store_staff') {
            const bizId = pass.businessId || pass.targetId;
            const biz = restaurants.find((r) => r.id === bizId);
            if (biz && isAccountSuspended(biz) && biz.suspendedUntil) {
              setSuspendedNotice({
                name: biz.name,
                roleLabel: 'Store (Staff Access Paused)',
                loginId: code,
                suspendedUntil: biz.suspendedUntil,
                reason: biz.suspensionReason,
              });
              setShakeNonce((n) => n + 1);
              return;
            }
            const storeStaffMember: StoreStaffAccount = biz?.storeStaff &&
              (biz.storeStaff.loginId || '').trim().toUpperCase() === code
              ? biz.storeStaff
              : {
                  name: pass.label,
                  email: enteredEmail,
                  phone: biz?.storeStaff?.phone || '',
                  loginId: code,
                  active: true,
                  hasPassword: true,
                  passwordUpdatedAt: pass.passwordUpdatedAt,
                  permissions: pass.storeStaffPermissions || {
                    canManageOrders: true,
                    canVerifyRiderHandover: true,
                    canManageMenu: false,
                    canViewTodayIncome: false,
                    canManageStoreSettings: false,
                    canViewPayouts: false,
                  },
                  createdAt: new Date().toISOString(),
                };
            onSelectRole({
              role: 'business',
              businessId: bizId,
              loginId: code,
              customerEmail: enteredEmail,
              storeStaffMember,
            });
            return;
          }

          if (pass.roleType === 'staff') {
            const matchedLocal = staffMembers.find((s) => s.id === pass.targetId);
            const staffMember: StaffMember = matchedLocal
              ? { ...matchedLocal, email: matchedLocal.email || enteredEmail, loginId: code, active: true }
              : {
                  id: pass.targetId,
                  name: pass.label,
                  role: 'manager',
                  email: enteredEmail,
                  phone: '',
                  city: 'Hasilpur',
                  loginId: code,
                  hasPassword: true,
                  passwordUpdatedAt: pass.passwordUpdatedAt,
                  monthlySalaryPkr: 0,
                  permissions: pass.permissions || {
                    canApproveBusinesses: false,
                    canManageRiders: true,
                    canEditRiderEarnings: false,
                    canManageSalaries: false,
                    canManageOrders: true,
                    canViewAnalytics: true,
                  },
                  active: true,
                  createdAt: new Date().toISOString(),
                };
            onSelectRole({
              role: 'staff',
              staffMember,
              loginId: code,
              customerEmail: enteredEmail,
            });
            return;
          }
        }
      } catch {
        triggerError(
          'Unable to verify credentials right now. Please check your internet connection and try again.'
        );
        return;
      }

      triggerError(
        needsPassword
          ? 'Invalid Email, Login ID, or Password. Only HSP App Owner-issued credentials can sign in.'
          : 'Invalid or unapproved Email & Login ID combination. Only Owner-approved accounts can sign in.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 overflow-y-auto no-print">
      <div className="w-full max-w-2xl rounded-3xl bg-[#0D0D14] border border-amber-500/35 p-6 sm:p-8 shadow-2xl space-y-6 text-white">
        {/* Clean Welcome Banner */}
        <div className="relative rounded-2xl bg-gradient-to-r from-[#003893]/45 via-[#00A8CC]/20 to-[#003893]/45 border border-amber-400/40 p-4 sm:p-5 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-[#F9F9F6] border-2 border-[#E2B743] p-0.5 shrink-0 shadow-md overflow-hidden">
              <img
                src="/pwa-192x192.png"
                alt="HSP delivery"
                className="w-full h-full rounded-[13px] object-contain"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-amber-300">
                {reasonLabel || 'Welcome to HSP delivery'}
              </p>
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white">
                {welcomeTitle}
              </h2>
              <p className="text-xs sm:text-sm font-medium text-sky-100/85">
                {welcomeSubtitle}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close welcome screen"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-zinc-900/90 border border-zinc-800 text-zinc-400 hover:text-amber-300 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Simple Role Selector Prompt */}
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-zinc-200">
            Who are you? Choose an option to continue:
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ROLE_CARDS.map(({ id, title, subtitle, Icon }) => {
              const active = currentRole === id;
              const selected = pendingRole === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleCardClick(id)}
                  className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    selected || active
                      ? 'bg-amber-500/15 border-yellow-400 shadow-[0_0_24px_rgba(250,204,21,0.18)]'
                      : 'bg-zinc-900/80 border-zinc-800 hover:border-amber-500/50 hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shadow-md">
                      <Icon className="w-5 h-5 stroke-[2.3]" />
                    </div>
                    {active && <CheckCircle2 className="w-4 h-4 text-yellow-400" />}
                  </div>
                  <div>
                    <h4 className="text-sm font-display font-extrabold text-white">{title}</h4>
                    <p className="text-[11px] font-semibold text-amber-400/90 mt-0.5">{subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Role Login Panel (Customer Email or Partner Email + Login ID) */}
        <AnimatePresence mode="wait">
          {pendingRole === 'customer' && (
            <motion.form
              key="customer-login-panel"
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleCustomerEmailSubmit}
              className={`relative rounded-2xl bg-[#0B0B12]/90 backdrop-blur-md border border-amber-500/30 p-5 sm:p-6 shadow-[0_18px_44px_rgba(0,0,0,0.45)] space-y-4 ${
                authError && shakeNonce > 0 ? 'hsp-error-shake' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                    <Mail className="w-4 h-4 text-amber-400" />
                    <span>Customer Sign In</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Enter your email to save orders, track live riders &amp; checkout faster.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await onRequestGoogleSignIn();
                  }}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white/95 text-zinc-950 text-xs font-extrabold hover:bg-amber-50 shadow-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.76-2.11-6.7-4.95H1.3v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.29A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.57.38-2.29V6.61H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.39l4-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.61l4 3.1c.94-2.84 3.58-4.95 6.7-4.95Z"
                    />
                  </svg>
                  <span>Use Google</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch gap-3">
                <div className="flex-1 min-w-0">
                  <ObsidianAnimatedInput
                    id="hsp-customer-email-input"
                    label="Customer Email Address"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    inputMode="email"
                    icon={Mail}
                    value={customerEmailInput}
                    isValid={isCustomerEmailValid}
                    hasError={Boolean(authError)}
                    onChange={(val) => {
                      setCustomerEmailInput(val);
                      if (authError) setAuthError(null);
                    }}
                  />
                </div>
                <button
                  type="submit"
                  className="group btn-shimmer min-h-[58px] px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 shadow-[0_8px_24px_rgba(245,158,11,0.3)] inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </div>

              {authError && (
                <p role="alert" className="text-xs font-semibold text-rose-400">
                  {authError}
                </p>
              )}
            </motion.form>
          )}

          {pendingRole && pendingRole !== 'customer' && (
            <motion.form
              key={`partner-login-${pendingRole}`}
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleVerifyPartnerLogin}
              className={`relative rounded-2xl bg-[#0B0B12]/90 backdrop-blur-md border border-amber-500/30 p-5 sm:p-6 shadow-[0_18px_44px_rgba(0,0,0,0.45)] space-y-4 ${
                authError && shakeNonce > 0 ? 'hsp-error-shake' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <span>
                    {pendingRole === 'business'
                      ? 'Business Owner Sign In'
                      : pendingRole === 'staff'
                        ? 'Staff / Manager Sign In'
                        : 'Delivery Rider Sign In'}
                  </span>
                </div>
                {pendingRole === 'business' && (
                  <button
                    type="button"
                    onClick={onOpenBusinessRegister}
                    className="text-xs font-extrabold text-yellow-300 underline underline-offset-4 hover:text-amber-200 transition-colors"
                  >
                    Register new store
                  </button>
                )}
                {pendingRole === 'rider' && (
                  <button
                    type="button"
                    onClick={onOpenRiderRegister}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 text-xs font-extrabold hover:bg-emerald-500/25 transition-colors"
                  >
                    <Bike className="w-3.5 h-3.5" />
                    Apply as New Rider (Admin Verification)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ObsidianAnimatedInput
                  id="hsp-partner-email-input"
                  label="Approved Email Address"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  inputMode="email"
                  icon={Mail}
                  value={partnerEmailInput}
                  isValid={isPartnerEmailValid}
                  hasError={Boolean(authError) && !isPartnerEmailValid}
                  disabled={verifying}
                  onChange={(val) => {
                    setPartnerEmailInput(val);
                    if (authError) setAuthError(null);
                  }}
                />

                <ObsidianAnimatedInput
                  id="hsp-partner-login-id-input"
                  label={
                    pendingRole === 'rider'
                      ? 'Rider Login ID (e.g. RDR-101)'
                      : pendingRole === 'business'
                        ? 'Store or Staff ID (BIZ-101 / BSTF-101)'
                        : 'Staff Login ID (e.g. MGR-101)'
                  }
                  type="text"
                  required
                  autoComplete="off"
                  monoUppercase
                  icon={KeyRound}
                  value={loginIdInput}
                  isValid={isLoginIdValid}
                  hasError={Boolean(authError) && !isLoginIdValid}
                  disabled={verifying}
                  onChange={(val) => {
                    setLoginIdInput(val);
                    if (authError) setAuthError(null);
                  }}
                />
              </div>

              {requiresPassword && (
                <div className="space-y-1.5">
                  <ObsidianAnimatedInput
                    id="hsp-partner-password-input"
                    label="Owner-Issued Password"
                    type="password"
                    required
                    autoComplete="current-password"
                    icon={Lock}
                    value={passwordInput}
                    isValid={isPasswordValid}
                    hasError={Boolean(authError) && !isPasswordValid}
                    disabled={verifying}
                    onChange={(val) => {
                      setPasswordInput(val);
                      if (authError) setAuthError(null);
                    }}
                  />
                  <p className="text-[11px] text-zinc-400 px-1">
                    Enter the Email, Login ID, and Password issued by the HSP App Owner.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying}
                className="group btn-shimmer w-full min-h-[50px] px-5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 shadow-[0_8px_24px_rgba(245,158,11,0.28)] disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                <span>{verifying ? 'Verifying Credentials...' : 'Verify & Open Account'}</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>

              {suspendedNotice && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/45 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-yellow-300 flex items-center gap-1.5">
                      <Ban className="w-4 h-4 shrink-0 text-yellow-300" />
                      <span>
                        {suspendedNotice.roleLabel} ID Suspended ({suspendedNotice.loginId})
                      </span>
                    </p>
                    <span className="font-mono-tabular text-xs font-bold text-white inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-yellow-300" />
                      {formatSuspensionRemaining(suspendedNotice.suspendedUntil, noticeNowMs, true)}
                    </span>
                  </div>
                  <p className="text-xs text-white leading-relaxed">
                    {suspendedNotice.reason ||
                      'This account is temporarily suspended by HSP Admin Office.'}
                  </p>
                  <p className="text-[11px] text-zinc-300">
                    Unlocks automatically on{' '}
                    <span className="font-mono-tabular font-bold text-yellow-300">
                      {formatSuspensionUntilDate(suspendedNotice.suspendedUntil)}
                    </span>
                  </p>
                </div>
              )}

              {authError && (
                <p role="alert" className="text-xs font-semibold text-rose-400">
                  {authError}
                </p>
              )}
            </motion.form>
          )}
        </AnimatePresence>

        {/* Discreet HSP Admin Office Access Strip (No Admin Emails Shown) */}
        <div className="pt-4 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-yellow-400 shrink-0" />
            <span>
              {isOwnerUser ? (
                <span className="text-emerald-300 font-semibold">
                  HSP Admin Office authorized — ready to enter executive dashboard.
                </span>
              ) : (
                <span>HSP Admin Office Login requires authorized Google sign-in.</span>
              )}
            </span>
          </div>

          {isOwnerUser ? (
            <button
              type="button"
              onClick={() => onSelectRole({ role: 'admin' })}
              className="px-4 py-2 min-h-[40px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 transition-all whitespace-nowrap"
            >
              Enter HSP Admin Office
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onRequestGoogleSignIn()}
              className="px-4 py-2 min-h-[40px] rounded-xl bg-zinc-900 border border-amber-500/40 text-amber-300 text-xs font-bold hover:bg-amber-500/15 transition-colors whitespace-nowrap"
            >
              HSP Admin Office Login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
