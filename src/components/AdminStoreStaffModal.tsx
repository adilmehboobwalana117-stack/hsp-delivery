import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { Restaurant, StoreStaffAccount, StoreStaffPermissions } from '../types';
import { generateStrongPassword } from '../utils/hash';

interface AdminStoreStaffModalProps {
  business: Restaurant | null;
  onClose: () => void;
  onSave: (
    restaurantId: string,
    staffPayload: Omit<StoreStaffAccount, 'hasPassword' | 'passwordUpdatedAt' | 'createdAt' | 'updatedAt'>,
    rawPassword?: string
  ) => Promise<void>;
  onRemove: (restaurantId: string) => Promise<void>;
  onShowHandoff: (password: string, staff: {
    name: string;
    email: string;
    phone: string;
    loginId: string;
    storeName: string;
  }) => void;
}

const DEFAULT_STORE_STAFF_PERMS: StoreStaffPermissions = {
  canManageOrders: true,
  canVerifyRiderHandover: true,
  canManageMenu: false,
  canViewTodayIncome: false,
  canManageStoreSettings: false,
  canViewPayouts: false,
};

const STORE_PERM_ITEMS: Array<{ key: keyof StoreStaffPermissions; label: string }> = [
  { key: 'canManageOrders', label: 'Accept, Reject & Prepare Live Orders' },
  { key: 'canVerifyRiderHandover', label: 'Check Rider HSP Card & Hand Off Orders' },
  { key: 'canManageMenu', label: 'Add / Edit Products & Stock Availability' },
  { key: 'canViewTodayIncome', label: "View Today's Income & Order Amounts" },
  { key: 'canManageStoreSettings', label: 'Edit Store Open/Close & Timings' },
  { key: 'canViewPayouts', label: 'View Sales Reports & Daily Settlements' },
];

export const AdminStoreStaffModal: React.FC<AdminStoreStaffModalProps> = ({
  business,
  onClose,
  onSave,
  onRemove,
  onShowHandoff,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+92 300 ');
  const [loginId, setLoginId] = useState('BSTF-101');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [active, setActive] = useState(true);
  const [perms, setPerms] = useState<StoreStaffPermissions>(DEFAULT_STORE_STAFF_PERMS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!business) return;
    const st = business.storeStaff;
    const fallbackCode = business.businessLoginId
      ? `${business.businessLoginId.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6)}S`
      : 'BSTF-101';
    setName(st?.name || '');
    setEmail(st?.email || '');
    setPhone(st?.phone || '+92 300 ');
    setLoginId(st?.loginId || fallbackCode);
    setPassword(st?.hasPassword ? '' : generateStrongPassword(10));
    setActive(st ? st.active : true);
    setPerms(st?.permissions ? { ...st.permissions } : { ...DEFAULT_STORE_STAFF_PERMS });
    setError('');
  }, [business]);

  if (!business) return null;

  const existing = business.storeStaff;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanLoginId = loginId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const cleanPassword = password.trim();

    if (cleanName.length < 2) {
      setError('Please enter staff member full name.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setError('Please enter a valid login email address.');
      return;
    }
    if (cleanLoginId.length < 3) {
      setError('Login ID must be at least 3 characters (letters, numbers, hyphen).');
      return;
    }
    if (!existing?.hasPassword && cleanPassword.length < 6) {
      setError('Please set a password of at least 6 characters for this new Store Staff account.');
      return;
    }
    if (cleanPassword && cleanPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        business.id,
        {
          name: cleanName,
          email: cleanEmail,
          phone: phone.trim(),
          loginId: cleanLoginId,
          active,
          permissions: perms,
        },
        cleanPassword || undefined
      );
      if (cleanPassword.length >= 6) {
        onShowHandoff(cleanPassword, {
          name: cleanName,
          email: cleanEmail,
          phone: phone.trim(),
          loginId: cleanLoginId,
          storeName: business.name,
        });
      }
      onClose();
    } catch {
      setError('Failed to save Store Staff credentials. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      await onRemove(business.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Manage Store Staff Credentials"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-[#081734] border border-[#E2B743]/45 p-5 sm:p-6 shadow-2xl text-white space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 text-yellow-300 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                Store Staff Login ID &amp; Password
              </h3>
              <p className="text-xs text-yellow-200/80">
                {business.name} · Issued exclusively by HSP App Owner (Max 1 Staff per store)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-yellow-300 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-amber-200 mb-1">Staff Full Name *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Bilal Ahmed"
                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#040d21] text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-yellow-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-200 mb-1">Approved Email *</label>
              <input
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@gmail.com"
                className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#040d21] text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-yellow-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-200 mb-1">Mobile Number</label>
              <input
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="w-full px-3.5 py-2.5 text-sm font-mono font-semibold bg-[#040d21] text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-yellow-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-200 mb-1">
                Store Staff Login ID *
              </label>
              <input
                type="text"
                required
                maxLength={32}
                value={loginId}
                onChange={(e) => setLoginId(e.target.value.toUpperCase())}
                placeholder="BSTF-101"
                className="w-full px-3.5 py-2.5 text-sm font-mono font-extrabold uppercase bg-[#040d21] text-yellow-300 rounded-xl border border-amber-400/50 focus:outline-none focus:border-yellow-400"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#040d21] border border-emerald-400/35 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-emerald-300 inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                {existing?.hasPassword
                  ? 'Reset Password (leave blank to keep current password)'
                  : 'Issue Password (required) *'}
              </label>
              <button
                type="button"
                onClick={() => {
                  setPassword(generateStrongPassword(10));
                  setShowPassword(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-extrabold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                Generate Password
              </button>
            </div>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={existing?.hasPassword ? 'Enter new password to reset...' : 'Minimum 6 characters'}
                className="w-full pr-10 px-3.5 py-2.5 text-sm font-mono font-bold bg-[#081734] text-emerald-200 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 p-1.5 rounded-lg text-zinc-400 hover:text-yellow-300"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Stored securely as a salted hash. You can copy or WhatsApp-share it immediately after saving.
            </p>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#040d21] border border-zinc-800 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-yellow-400 w-4 h-4"
            />
            <span className="text-xs font-bold text-white">
              Store Staff Login Active (uncheck to temporarily pause login)
            </span>
          </label>

          <div className="space-y-2">
            <p className="text-xs font-extrabold text-yellow-300">Store Staff Permissions</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STORE_PERM_ITEMS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#040d21] border border-zinc-800 hover:border-amber-400/40 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={perms[item.key]}
                    onChange={(e) =>
                      setPerms((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="accent-yellow-400 w-4 h-4 shrink-0"
                  />
                  <span className="text-xs font-semibold text-white">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs font-bold text-rose-300 bg-rose-500/15 border border-rose-500/40 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {existing ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleRemove}
                className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-300 hover:bg-rose-500/25 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Staff
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                {saving
                  ? 'Saving...'
                  : existing
                    ? 'Save Store Staff & Password'
                    : 'Issue ID & Password'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
