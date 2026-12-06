import { AppSettings, CancellationPolicies, PolicyLanguage } from '../types';

export const POLICY_LANG_STORAGE_KEY = 'hsp_policy_language_pref';

export function getStoredPolicyLanguage(): PolicyLanguage {
  if (typeof window === 'undefined') return 'both';
  try {
    const saved = window.localStorage.getItem(POLICY_LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ur' || saved === 'both') return saved;
  } catch {
    // ignore storage errors
  }
  return 'both';
}

export function setStoredPolicyLanguage(lang: PolicyLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POLICY_LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const DEFAULT_TERMS_RULES_EN = [
  '1. Marketplace Coordination: HSP delivery acts as a local ordering and delivery coordination platform connecting customers with independent merchants and verified delivery riders.',
  '2. Eligibility: Users must be at least 13 years old (or have parental/guardian consent) to create an account or place orders.',
  '3. Transparent Pricing: All order totals, distance-based delivery fees, and payment methods (COD, JazzCash, EasyPaisa, Card) are displayed clearly in PKR before checkout.',
  '4. Prohibited Items: Ordering or transporting illegal goods, weapons, hazardous materials, counterfeit items, or unauthorized prescription medicines is strictly forbidden.',
  '5. Location & Privacy: GPS location access is used solely for delivery pinning, distance fee calculation, and live order tracking with user consent.',
  '6. Account Deletion: Users may permanently delete their account and personal profile data at any time inside the app or via the public Account Deletion page.',
].join('\n');

export const DEFAULT_TERMS_RULES_UR = [
  '1. مارکیٹ پلیس اور ڈیلیوری سروس: HSP delivery ایک مقامی آرڈرنگ اور ڈیلیوری پلیٹ فارم ہے جو صارفین کو مقامی دکانداروں، ریسٹورنٹس اور تصدیق شدہ رائیڈرز سے جوڑتا ہے۔',
  '2. عمر کی حد: ایپ استعمال کرنے یا آرڈر دینے کے لیے صارف کی عمر کم از کم 13 سال (یا والدین/سرپرست کی اجازت) ہونا ضروری ہے۔',
  '3. شفاف قیمتیں: چیک آؤٹ سے پہلے تمام اشیاء کی قیمت، فاصلے کے مطابق ڈیلیوری چارجز اور ادائیگی کے طریقے (کیش آن ڈیلیوری، جاز کیش، ایزی پیسہ، کارڈ) پاکستانی روپے (PKR) میں واضح دکھائے جاتے ہیں۔',
  '4. ممنوعہ اشیاء: غیر قانونی سامان، اسلحہ، خطرناک مواد، جعلی مصنوعات یا ڈاکٹر کے نسخے کے بغیر ممنوعہ ادویات کا آرڈر یا ترسیل سختی سے منع ہے۔',
  '5. لوکیشن اور پرائیویسی: GPS لوکیشن صرف درست پتہ پن کرنے، ڈیلیوری چارجز نکالنے اور لائیو آرڈر ٹریکنگ کے لیے استعمال ہوتی ہے۔',
  '6. اکاؤنٹ ڈیلیٹ کرنے کا حق: صارفین کسی بھی وقت ایپ کے اندر سے یا عوامی اکاؤنٹ ڈیلیشن پیج کے ذریعے اپنا اکاؤنٹ اور ذاتی ڈیٹا مستقل طور پر ختم کر سکتے ہیں۔',
].join('\n');

export const DEFAULT_CANCELLATION_POLICIES: CancellationPolicies = {
  customerFreeCancelBeforeAccept: true,
  customerLateCancelFeePkr: 50,
  customerRefundWindowHours: 24,
  customerPolicyRules: [
    '1. Free Cancellation Before Store Accepts: Customers can cancel any order for free with zero charges while the order is in "Order Placed" status (before the business owner accepts it).',
    '2. After Store Acceptance / Preparation: Once the business owner accepts or starts preparing your order, self-cancellation is locked to prevent food/item waste. Contact HSP Support immediately for emergency changes; a cancellation fee may apply.',
    '3. After Rider Pickup: Orders that have already been picked up by an HSP rider cannot be cancelled. Refusing delivery at the doorstep on COD orders may lead to COD restrictions on the account.',
    '4. Prepaid Refunds (JazzCash / EasyPaisa / Card): Approved cancellations or store rejections on prepaid orders are refunded in full to the original payment method within the stated refund window.',
    '5. WhatsApp Orders: Custom WhatsApp orders can be cancelled free of charge before Admin confirmation and rider dispatch.',
  ].join('\n'),
  customerPolicyRulesUr: [
    '1. دکان کے قبول کرنے سے پہلے مفت کینسلیشن: جب تک آرڈر "Order Placed" حالت میں ہو (دکاندار کے قبول کرنے سے پہلے)، کسٹمر بغیر کسی فیس کے آرڈر کینسل کر سکتا ہے۔',
    '2. آرڈر قبول یا تیار ہونے کے بعد: دکاندار کے آرڈر قبول کرنے یا تیاری شروع کرنے کے بعد خوراک یا سامان کے ضیاع سے بچنے کے لیے خودکار کینسلیشن بند ہو جاتی ہے۔ ہنگامی تبدیلی کے لیے فوراً HSP سپورٹ سے رابطہ کریں؛ کینسلیشن فیس لاگو ہو سکتی ہے۔',
    '3. رائیڈر کے آرڈر پک اپ کرنے کے بعد: جب HSP رائیڈر دکان سے آرڈر وصول کر لے تو آرڈر کینسل نہیں کیا جا سکتا۔ کیش آن ڈیلیوری (COD) پر دروازے پر آرڈر لینے سے انکار کرنے پر اکاؤنٹ پر COD پابندی لگ سکتی ہے۔',
    '4. آن لائن ادائیگی کی واپسی (JazzCash / EasyPaisa / Card): پہلے سے ادا شدہ آرڈرز کی منظور شدہ کینسلیشن یا دکان کے انکار کی صورت میں پوری رقم مقررہ وقت کے اندر اصل اکاؤنٹ میں واپس کر دی جاتی ہے۔',
    '5. واٹس ایپ آرڈرز: کسٹم واٹس ایپ آرڈرز ایڈمن کی تصدیق اور رائیڈر روانہ ہونے سے پہلے مفت کینسل کیے جا سکتے ہیں۔',
  ].join('\n'),
  businessResponseSlaMinutes: 5,
  businessMaxMonthlyCancellations: 3,
  businessCancelPenaltyPkr: 150,
  businessPolicyRules: [
    '1. Timely Order Response: Business owners must accept or reject incoming orders within the response window so customers are not kept waiting.',
    '2. Mandatory Rejection Reason: If an item is unavailable or the store is busy, the owner must select or write a clear rejection reason — this reason is sent directly to the customer.',
    '3. Keep Menu & Store Hours Updated: Frequently rejecting orders due to out-of-stock items or closed hours violates partner standards. Mark unavailable items offline immediately.',
    '4. Mandatory HSP Rider Card Check Before Handover: Before handing over any order, the Store Owner or authorized Store Staff must verify the Rider’s official HSP Rider ID Card (Photo, HSP App ID Number, and matching Order Number) and mark it checked in the app.',
    '5. Post-Acceptance Cancellation Restriction: Once an order is accepted, businesses should not cancel unless there is a genuine emergency and strictly before rider pickup. Unjustified cancellations after acceptance may incur a partner penalty deducted from payouts.',
    '6. Monthly Threshold & Account Review: Exceeding the monthly cancellation/rejection allowance may result in reduced marketplace visibility or temporary store suspension pending Admin review.',
  ].join('\n'),
  businessPolicyRulesUr: [
    '1. بروقت آرڈر کا جواب: دکاندار پر لازم ہے کہ نئے آرڈر کو مقررہ وقت کے اندر قبول یا مسترد کریں تاکہ کسٹمر کو انتظار نہ کرنا پڑے۔',
    '2. آرڈر مسترد کرنے کی واضح وجہ: اگر کوئی آئٹم دستیاب نہ ہو یا دکان زیادہ مصروف ہو تو واضح وجہ درج کرنا لازمی ہے — یہی وجہ کسٹمر کو دکھائی جاتی ہے۔',
    '3. مینیو اور اوقاتِ کار اپ ڈیٹ رکھیں: اسٹاک ختم ہونے یا دکان بند ہونے کی وجہ سے بار بار آرڈر مسترد کرنا پارٹنر پالیسی کی خلاف ورزی ہے۔ غیر دستیاب اشیاء کو فوراً آف لائن کریں۔',
    '4. آرڈر حوالگی سے پہلے HSP رائیڈر کارڈ چیک کرنا لازمی ہے: کسی بھی رائیڈر کو آرڈر دینے سے پہلے دکاندار یا مجاز اسٹاف پر لازم ہے کہ ایپ میں رائیڈر کا آفیشل HSP کارڈ (تصویر، HSP ایپ آئی ڈی نمبر اور آرڈر نمبر) ملا کر تصدیق کا نشان لگائے۔',
    '5. قبول شدہ آرڈر کینسل کرنے پر پابندی: آرڈر قبول کرنے کے بعد صرف حقیقی ہنگامی صورت میں اور رائیڈر پک اپ سے پہلے کینسل کیا جا سکتا ہے۔ بلاجواز کینسلیشن پر پینلٹی دکاندار کے کھاتے سے کاٹی جا سکتی ہے۔',
    '6. ماہانہ حد اور اکاؤنٹ کا جائزہ: مقررہ ماہانہ کینسلیشن حد سے تجاوز کرنے پر ایپ میں دکان کی نمائش کم یا عارضی معطلی (Suspension) کی جا سکتی ہے۔',
  ].join('\n'),
  riderPolicyRules: [
    '1. Genuine CNIC, Selfie & Identity Verification: Every delivery rider must provide an authentic Pakistani CNIC number, clear Front and Back photos of their ID card, and a clear live Selfie photo during registration. Accounts activate only after HSP Admin Office verification.',
    '2. Mandatory Official HSP Rider ID Card at Store Pickup: Riders must always keep their live in-app HSP Rider ID Card (showing Photo, Name, HSP App ID, CNIC, Mobile, and active Order Number) ready for store owner inspection before collecting any order.',
    '3. Valid Vehicle & Safe Riding: Riders must operate a road-worthy motorbike, car, or bicycle with valid number plate registration and follow all local traffic and safety laws (including wearing a helmet).',
    '4. Order Integrity & Zero Tampering: Riders must handle all food, pharmacy, grocery, and parcel orders cleanly and never open, tamper with, or consume any customer item.',
    '5. Honest Cash-on-Delivery (COD) Settlement: Riders must collect the exact PKR order total shown in the HSP delivery app and settle collected COD cash transparently with the HSP Admin Office as scheduled.',
    '6. Live GPS & Timely Delivery: Keep GPS location enabled while on active deliveries, accept assigned dispatches promptly, capture delivery photo proof when required, and communicate politely with customers and store staff.',
    '7. Zero Misconduct & Admin Enforcement: Any fraud, false ID submission, customer harassment, or unreturned COD cash will result in immediate Rider ID suspension and legal/admin action by HSP delivery.',
  ].join('\n'),
  riderPolicyRulesUr: [
    '1. اصل شناختی کارڈ، سیلفی اور تصدیق: ہر ڈیلیوری رائیڈر کے لیے رجسٹریشن کے وقت درست پاکستانی شناختی کارڈ (CNIC) نمبر، کارڈ کے اگلے اور پچھلے حصے کی صاف تصویر اور اپنی واضح سیلفی تصویر اپ لوڈ کرنا لازمی ہے۔ اکاؤنٹ صرف HSP ایڈمن آفس کی تصدیق کے بعد فعال ہوتا ہے۔',
    '2. دکان پر آفیشل HSP رائیڈر کارڈ دکھانا لازمی ہے: رائیڈر کو ہر آرڈر وصول کرتے وقت دکاندار کو ایپ میں موجود اپنا آفیشل HSP رائیڈر کارڈ (تصویر، نام، HSP ایپ آئی ڈی نمبر، CNIC، موبائل نمبر اور موجودہ آرڈر نمبر) دکھانا لازمی ہے۔',
    '3. درست سواری اور محفوظ ڈرائیونگ: رائیڈر کے پاس درست نمبر پلیٹ والی قابلِ استعمال موٹرسائیکل، کار یا سائیکل ہونا ضروری ہے اور تمام ٹریفک قوانین (بشمول ہیلمٹ پہننا) کی پابندی لازمی ہے۔',
    '4. آرڈر کی حفاظت اور مکمل امانت داری: تمام کھانے، فارمیسی، گروسری اور پارسل آرڈرز کو صفائی اور احتیاط سے پہنچانا لازمی ہے؛ کسی بھی آرڈر کو کھولنا یا چھیڑ چھاڑ کرنا سختی سے منع ہے۔',
    '5. کیش آن ڈیلیوری (COD) کی دیانتدارانہ وصولی: رائیڈر کو صرف وہی PKR رقم وصول کرنی ہے جو HSP ایپ میں درج ہو اور وصول شدہ COD رقم مقررہ وقت پر HSP ایڈمن آفس میں جمع کرانی ہے۔',
    '6. لائیو GPS اور بروقت ڈیلیوری: ڈیلیوری کے دوران GPS لوکیشن آن رکھیں، آرڈر بروقت پہنچائیں، ضرورت کے مطابق ڈیلیوری پروف فوٹو لیں اور کسٹمرز و دکانداروں کے ساتھ شائستگی سے پیش آئیں۔',
    '7. بدعنوانی پر زیرو ٹالرینس اور فوری معطلی: کسی بھی قسم کے فراڈ، جعلی دستاویزات، بدتمیزی یا COD رقم جمع نہ کرانے پر رائیڈر آئی ڈی فوری طور پر معطل اور قانونی کارروائی کی جائے گی۔',
  ].join('\n'),
};

export const CUSTOMER_CANCEL_REASONS: string[] = [
  'Changed my mind',
  'Ordered by mistake',
  'Wrong delivery address or pin',
  'Need to modify items',
  'Store taking too long to respond',
];

export const BUSINESS_EMERGENCY_CANCEL_REASONS: string[] = [
  'Key ingredient / item suddenly ran out',
  'Kitchen / store equipment emergency',
  'Unable to prepare within safe quality standards',
  'Store forced to close unexpectedly',
];

export function resolveCancellationPolicies(
  settings?: Partial<AppSettings> | null
): CancellationPolicies {
  const num = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n) || n < min || n > max) return fallback;
    return Math.round(n);
  };

  const strOrDefault = (val: unknown, fallback: string) =>
    typeof val === 'string' && val.trim().length >= 10 ? val.trim() : fallback;

  return {
    customerFreeCancelBeforeAccept:
      typeof settings?.customerFreeCancelBeforeAccept === 'boolean'
        ? settings.customerFreeCancelBeforeAccept
        : DEFAULT_CANCELLATION_POLICIES.customerFreeCancelBeforeAccept,
    customerLateCancelFeePkr: num(
      settings?.customerLateCancelFeePkr,
      DEFAULT_CANCELLATION_POLICIES.customerLateCancelFeePkr,
      0,
      5000
    ),
    customerRefundWindowHours: num(
      settings?.customerRefundWindowHours,
      DEFAULT_CANCELLATION_POLICIES.customerRefundWindowHours,
      1,
      168
    ),
    customerPolicyRules: strOrDefault(
      settings?.customerPolicyRules,
      DEFAULT_CANCELLATION_POLICIES.customerPolicyRules
    ),
    customerPolicyRulesUr: strOrDefault(
      settings?.customerPolicyRulesUr,
      DEFAULT_CANCELLATION_POLICIES.customerPolicyRulesUr || ''
    ),
    businessResponseSlaMinutes: num(
      settings?.businessResponseSlaMinutes,
      DEFAULT_CANCELLATION_POLICIES.businessResponseSlaMinutes,
      1,
      60
    ),
    businessMaxMonthlyCancellations: num(
      settings?.businessMaxMonthlyCancellations,
      DEFAULT_CANCELLATION_POLICIES.businessMaxMonthlyCancellations,
      1,
      50
    ),
    businessCancelPenaltyPkr: num(
      settings?.businessCancelPenaltyPkr,
      DEFAULT_CANCELLATION_POLICIES.businessCancelPenaltyPkr,
      0,
      10000
    ),
    businessPolicyRules: strOrDefault(
      settings?.businessPolicyRules,
      DEFAULT_CANCELLATION_POLICIES.businessPolicyRules
    ),
    businessPolicyRulesUr: strOrDefault(
      settings?.businessPolicyRulesUr,
      DEFAULT_CANCELLATION_POLICIES.businessPolicyRulesUr || ''
    ),
    riderPolicyRules: strOrDefault(
      settings?.riderPolicyRules,
      DEFAULT_CANCELLATION_POLICIES.riderPolicyRules || ''
    ),
    riderPolicyRulesUr: strOrDefault(
      settings?.riderPolicyRulesUr,
      DEFAULT_CANCELLATION_POLICIES.riderPolicyRulesUr || ''
    ),
  };
}

export function splitPolicyLines(rulesText: string): string[] {
  return rulesText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function isValidAndroidPackageName(pkg: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(pkg.trim());
}

export function isValidSha256Fingerprint(fp: string): boolean {
  return /^([0-9A-Fa-f]{2}:){31}[0-9A-Fa-f]{2}$/.test(fp.trim());
}

export function buildAssetLinksJson(packageName: string, sha256Fingerprint: string): string {
  const pkg = packageName.trim() || 'addeliverypk.com';
  const fp =
    sha256Fingerprint.trim().toUpperCase() ||
    '00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00';
  return JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkg,
          sha256_cert_fingerprints: [fp],
        },
      },
    ],
    null,
    2
  );
}
