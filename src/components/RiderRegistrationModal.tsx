import React, { useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Camera,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  ImagePlus,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AppSettings, PolicyLanguage, RiderVehicleType } from '../types';
import { PAKISTAN_CITIES } from '../data/pakistanData';
import {
  getStoredPolicyLanguage,
  resolveCancellationPolicies,
  setStoredPolicyLanguage,
  splitPolicyLines,
} from '../utils/policies';
import { uploadKycIdImage } from '../utils/storageUpload';

export interface RiderApplicationPayload {
  name: string;
  email: string;
  phone: string;
  cnic: string;
  selfiePhoto: string;
  idFrontPhoto: string;
  idBackPhoto: string;
  city: string;
  vehicleType: RiderVehicleType;
  vehiclePlate: string;
  riderPolicyAccepted: boolean;
}

interface RiderRegistrationModalProps {
  open: boolean;
  appSettings?: AppSettings;
  userEmail?: string | null;
  isGoogleSignedIn: boolean;
  onRequestGoogleSignIn: () => Promise<unknown>;
  onOpenFullRiderPolicy?: () => void;
  onSubmitApplication: (payload: RiderApplicationPayload) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
}

export const RiderRegistrationModal: React.FC<RiderRegistrationModalProps> = ({
  open,
  appSettings,
  userEmail,
  isGoogleSignedIn,
  onRequestGoogleSignIn,
  onOpenFullRiderPolicy,
  onSubmitApplication,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState(userEmail || '');
  const [phone, setPhone] = useState('+92 300 ');
  const [city, setCity] = useState('Hasilpur');
  const [vehicleType, setVehicleType] = useState<RiderVehicleType>('motorbike');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [cnic, setCnic] = useState('');
  const [selfiePhoto, setSelfiePhoto] = useState('');
  const [idFrontPhoto, setIdFrontPhoto] = useState('');
  const [idBackPhoto, setIdBackPhoto] = useState('');
  const [uploadingSelfie, setUploadingSelfie] = useState(false);
  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [policyLang, setPolicyLang] = useState<PolicyLanguage>(() => getStoredPolicyLanguage());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  if (!open) return null;

  const isRegistrationPaused = appSettings?.riderSelfRegistrationEnabled === false;
  const requireSelfie = appSettings?.requireRiderSelfieOnRegistration !== false;
  const resolvedPolicy = resolveCancellationPolicies(appSettings);
  const riderPolicyLinesEn = splitPolicyLines(resolvedPolicy.riderPolicyRules || '');
  const riderPolicyLinesUr = splitPolicyLines(resolvedPolicy.riderPolicyRulesUr || '');
  const handlePolicyLang = (next: PolicyLanguage) => {
    setPolicyLang(next);
    setStoredPolicyLanguage(next);
  };

  const handleUploadIdPhoto = async (
    side: 'selfie' | 'front' | 'back',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    if (side === 'selfie') setUploadingSelfie(true);
    else if (side === 'front') setUploadingFront(true);
    else setUploadingBack(true);
    try {
      const uploadedUrl = await uploadKycIdImage(file, 'rider-kyc', side);
      if (side === 'selfie') setSelfiePhoto(uploadedUrl);
      else if (side === 'front') setIdFrontPhoto(uploadedUrl);
      else setIdBackPhoto(uploadedUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : `Could not process ${side} photo. Try another image.`
      );
    } finally {
      if (side === 'selfie') setUploadingSelfie(false);
      else if (side === 'front') setUploadingFront(false);
      else setUploadingBack(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanPlate = vehiclePlate.trim().toUpperCase();
    const cleanCnic = cnic.trim();
    const cnicDigits = cleanCnic.replace(/[^0-9]/g, '');

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full legal name as shown on your CNIC / National ID.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address for your Rider Login account.');
      return;
    }
    if (cleanPhone.length < 10) {
      setErrorMsg('Please enter an active Pakistan mobile / WhatsApp number.');
      return;
    }
    if (cleanPlate.length < 2) {
      setErrorMsg('Please enter your vehicle number plate (or BICYCLE for bicycle riders).');
      return;
    }
    if (isRegistrationPaused) {
      setErrorMsg('New rider registrations are temporarily paused by HSP Admin Office.');
      return;
    }
    if (cnicDigits.length < 11 || cleanCnic.length > 25) {
      setErrorMsg('Please enter a valid CNIC / ID number (e.g., 31203-1234567-1).');
      return;
    }
    if (requireSelfie && !selfiePhoto) {
      setErrorMsg('Please take or upload a clear selfie photo of your face for your HSP Rider ID Card.');
      return;
    }
    if (!idFrontPhoto) {
      setErrorMsg('Please attach a clear photo of the FRONT side of your CNIC / ID card.');
      return;
    }
    if (!idBackPhoto) {
      setErrorMsg('Please attach a clear photo of the BACK side of your CNIC / ID card.');
      return;
    }
    if (!policyAccepted) {
      setErrorMsg('You must read and accept the HSP delivery Rider Policy before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmitApplication({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        cnic: cleanCnic,
        selfiePhoto,
        idFrontPhoto,
        idBackPhoto,
        city,
        vehicleType,
        vehiclePlate: cleanPlate,
        riderPolicyAccepted: true,
      });
      if (res.ok) {
        setSubmittedNotice(res.message);
      } else {
        setErrorMsg(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm sm:p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hsp-rider-reg-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#081734] border-t sm:border border-amber-500/40 shadow-2xl text-white overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-zinc-800 flex items-start justify-between gap-3 shrink-0 bg-[#061229]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-400 text-zinc-950 flex items-center justify-center shrink-0 shadow-md">
              <Bike className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-300">
                Rider Onboarding · Admin Verification
              </p>
              <h2
                id="hsp-rider-reg-title"
                className="text-lg sm:text-xl font-display font-extrabold text-white truncate"
              >
                Apply as HSP Delivery Rider
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close rider registration"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-yellow-300 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {submittedNotice ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-xl font-display font-extrabold text-white">
                  Application Sent for Admin Verification
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  {submittedNotice}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-6 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-sm font-extrabold hover:brightness-105"
              >
                Done
              </button>
            </div>
          ) : (
            <form id="hsp-rider-apply-form" onSubmit={handleSubmit} className="space-y-5">
              {/* Optional 1-tap Google Sign-In banner so application syncs immediately to Cloud Admin Panel */}
              {!isGoogleSignedIn && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <ShieldCheck className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-zinc-200 leading-relaxed">
                      <strong className="text-yellow-300">Recommended:</strong> Sign in with Google
                      first so your Rider KYC application syncs straight to the live HSP Admin
                      Verification panel.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRequestGoogleSignIn()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white text-zinc-950 text-xs font-extrabold hover:bg-amber-50 shrink-0"
                  >
                    Sign In with Google
                  </button>
                </div>
              )}

              {/* Personal & Vehicle Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                    Full Legal Name (as on CNIC) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Muhammad Bilal"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                    Email Address (for Rider Login) *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={150}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rider@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                    Mobile / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={25}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 5512345"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-950 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                    Operating City *
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-bold bg-zinc-950 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  >
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                    Vehicle Type *
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as RiderVehicleType)}
                    className="w-full px-3.5 py-2.5 text-sm font-bold bg-zinc-950 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  >
                    <option value="motorbike">Motorbike</option>
                    <option value="car">Car / Van</option>
                    <option value="bicycle">Bicycle</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                    Vehicle Number Plate *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={25}
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                    placeholder="e.g., BWP-7860"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold uppercase bg-zinc-950 text-yellow-300 placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Mandatory Identity Verification (CNIC Number + Front & Back Photos) */}
              <div className="p-4 rounded-2xl bg-zinc-900/90 border border-amber-500/40 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-yellow-300 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-amber-400" />
                      Identity Verification (CNIC / ID Number + Front &amp; Back Photos)
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Required for HSP Admin Office security verification before issuing your Rider
                      Login ID.
                    </p>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-yellow-300 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40">
                    Mandatory
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                    CNIC / National ID Number *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={25}
                    value={cnic}
                    onChange={(e) => setCnic(e.target.value)}
                    placeholder="e.g., 31203-1234567-1"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-950 text-yellow-300 placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  />
                </div>

                {/* Mandatory Rider Live Selfie Photo (Appears on Official HSP Rider Card & Customer Tracking) */}
                <div className="rounded-xl bg-zinc-950 border border-yellow-400/40 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-extrabold text-yellow-300 flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-yellow-300" />
                        Rider Live Selfie Photo {requireSelfie ? '*' : '(Optional)'}
                      </span>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Shown on your official HSP Rider ID Card, Store handover verification, and Customer Live Tracking.
                      </p>
                    </div>
                    {selfiePhoto && (
                      <span className="text-[11px] font-bold text-yellow-300 inline-flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Attached
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {selfiePhoto && (
                      <img
                        src={selfiePhoto}
                        alt="Rider selfie preview"
                        className="w-20 h-20 object-cover rounded-xl border-2 border-yellow-400/60 bg-black/50 shrink-0"
                      />
                    )}
                    <label className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/20 border border-yellow-400/50 text-xs font-extrabold text-yellow-300 hover:bg-amber-500/30 cursor-pointer transition-colors">
                      {uploadingSelfie ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                      {uploadingSelfie
                        ? 'Processing Selfie...'
                        : selfiePhoto
                          ? 'Retake / Replace Selfie Photo'
                          : 'Take or Upload Selfie Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        capture="user"
                        onChange={(e) => void handleUploadIdPhoto('selfie', e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* ID Front Photo */}
                  <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-200">ID Card Front Photo *</span>
                      {idFrontPhoto && (
                        <span className="text-[11px] font-bold text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Attached
                        </span>
                      )}
                    </div>
                    {idFrontPhoto && (
                      <img
                        src={idFrontPhoto}
                        alt="Rider ID Front preview"
                        className="w-full h-28 object-cover rounded-lg border border-amber-400/40 bg-black/50"
                      />
                    )}
                    <label className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25 cursor-pointer transition-colors">
                      {uploadingFront ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ImagePlus className="w-4 h-4" />
                      )}
                      {uploadingFront
                        ? 'Processing Front...'
                        : idFrontPhoto
                          ? 'Replace Front Photo'
                          : 'Upload ID Front Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleUploadIdPhoto('front', e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* ID Back Photo */}
                  <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-200">ID Card Back Photo *</span>
                      {idBackPhoto && (
                        <span className="text-[11px] font-bold text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Attached
                        </span>
                      )}
                    </div>
                    {idBackPhoto && (
                      <img
                        src={idBackPhoto}
                        alt="Rider ID Back preview"
                        className="w-full h-28 object-cover rounded-lg border border-amber-400/40 bg-black/50"
                      />
                    )}
                    <label className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25 cursor-pointer transition-colors">
                      {uploadingBack ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ImagePlus className="w-4 h-4" />
                      )}
                      {uploadingBack
                        ? 'Processing Back...'
                        : idBackPhoto
                          ? 'Replace Back Photo'
                          : 'Upload ID Back Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleUploadIdPhoto('back', e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Mandatory Bilingual Rider Policy Reading & Acceptance */}
              <div className="p-4 rounded-2xl bg-[#040d21] border border-[#d4af37]/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-yellow-300 flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-yellow-400" />
                    HSP delivery Rider Policy · رائیڈر پالیسی (Must Accept)
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#081734] border border-[#d4af37]/30">
                      {(
                        [
                          { id: 'en', label: 'EN' },
                          { id: 'ur', label: 'اردو' },
                          { id: 'both', label: 'Both' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handlePolicyLang(opt.id)}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                            policyLang === opt.id
                              ? 'bg-yellow-400 text-zinc-950'
                              : 'text-[#fde68a] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {onOpenFullRiderPolicy && (
                      <button
                        type="button"
                        onClick={onOpenFullRiderPolicy}
                        className="text-[11px] font-extrabold text-yellow-300 underline underline-offset-4 hover:text-yellow-200 cursor-pointer"
                      >
                        Full Policy
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-44 overflow-y-auto rounded-xl bg-[#081734] border border-[#d4af37]/25 p-3 space-y-2 text-[11px] text-white leading-relaxed">
                  {(policyLang === 'en' || policyLang === 'both') &&
                    riderPolicyLinesEn.map((line, i) => <p key={`en-${i}`}>{line}</p>)}
                  {(policyLang === 'ur' || policyLang === 'both') && (
                    <div
                      dir="rtl"
                      className={`space-y-2 text-right text-xs leading-[2] font-['Noto_Nastaliq_Urdu','Segoe_UI',Tahoma,sans-serif] ${
                        policyLang === 'both' ? 'pt-2 border-t border-[#d4af37]/25' : ''
                      }`}
                    >
                      {riderPolicyLinesUr.map((line, i) => (
                        <p key={`ur-${i}`}>{line}</p>
                      ))}
                    </div>
                  )}
                </div>

                <label className="flex items-start gap-2.5 text-xs font-bold text-white cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    required
                    checked={policyAccepted}
                    onChange={(e) => setPolicyAccepted(e.target.checked)}
                    className="accent-yellow-400 w-4 h-4 mt-0.5 shrink-0"
                  />
                  <span>
                    I have read and accept the <strong className="text-yellow-300">HSP delivery Rider Policy</strong> (English / اردو), confirm my CNIC, selfie photo, and ID photos are genuine, and understand my account activates after Admin verification.
                  </span>
                </label>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Bottom Action Footer */}
        {!submittedNotice && (
          <div className="px-5 sm:px-6 py-4 border-t border-zinc-800 bg-[#061229] flex flex-wrap items-center justify-end gap-2.5 shrink-0 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 text-xs font-bold hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="hsp-rider-apply-form"
              disabled={
                submitting ||
                uploadingSelfie ||
                uploadingFront ||
                uploadingBack ||
                !policyAccepted ||
                isRegistrationPaused
              }
              className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 text-zinc-950 text-xs sm:text-sm font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center gap-2 shadow-lg"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
              )}
              {submitting ? 'Submitting for Verification...' : 'Submit Rider Application for Admin Verification'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
