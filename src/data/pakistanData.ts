import { AppSettings, BusinessType, CityConfig, Language } from '../types';

export const BUSINESS_TYPES: BusinessType[] = [
  'Restaurant',
  'Grocery & Superstore',
  'Pharmacy & Medical',
  'Bakery & Sweets',
  'Electronics & Mobile',
  'Fashion & Boutique',
  'General Store',
];

export function resolveBusinessCategories(settings?: Partial<AppSettings> | null): string[] {
  const list = settings?.businessCategories;
  if (Array.isArray(list) && list.length > 0) {
    const cleaned = Array.from(
      new Set(list.map((c) => String(c || '').trim()).filter((c) => c.length >= 2 && c.length <= 60))
    );
    if (cleaned.length > 0) return cleaned;
  }
  return BUSINESS_TYPES;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  whatsappNumber: '+92 300 7741209',
  welcomeTitle: 'Welcome to HSP delivery',
  welcomeSubtitle:
    'Hasilpur’s Trusted Express Delivery for Food, Grocery, Pharmacy & Local Stores — More Cities Coming Soon.',
  businessCategories: BUSINESS_TYPES,
  customerBaseKm: 3,
  customerBaseFeePkr: 80,
  customerExtraPerKmPkr: 20,
  riderBaseKm: 3,
  riderBasePayPkr: 50,
  riderExtraPerKmPkr: 15,
  customerFreeCancelBeforeAccept: true,
  customerLateCancelFeePkr: 50,
  customerRefundWindowHours: 24,
  businessResponseSlaMinutes: 5,
  businessMaxMonthlyCancellations: 3,
  businessCancelPenaltyPkr: 150,
  playAndroidPackageName: 'hspdeliverypk.com',
  playDeveloperName: 'HSP delivery',
  platformCommissionPercent: 10,
  advertisingEnabled: true,
  adBannerDailyRatePkr: 500,
  adTopStoreDailyRatePkr: 300,
  adProductBoostDailyRatePkr: 200,
  maxActiveBannerAds: 5,
  adPaymentJazzCashName: 'HSP delivery Official',
  adPaymentJazzCashNumber: '0300-7741209',
  adPaymentEasyPaisaName: 'HSP delivery Official',
  adPaymentEasyPaisaNumber: '0345-7741209',
  adPaymentBankName: 'Meezan Bank (Hasilpur Branch)',
  adPaymentBankAccountTitle: 'HSP delivery Enterprises',
  adPaymentBankAccountNumber: 'PK42 MEZN 0002 1801 0458 9210',
  adPaymentInstructions:
    'Transfer exact campaign amount to any official HSP delivery account below and submit your Transaction ID (TID) for fast Admin verification, or choose Deduct from Payout Balance.',
};

export const PRODUCT_CATEGORIES_BY_TYPE: Record<BusinessType, string[]> = {
  Restaurant: ['Karahi', 'Biryani', 'BBQ', 'Nihari', 'Tandoor', 'Family Deals', 'Desserts & Chai'],
  'Grocery & Superstore': ['Pantry & Staples', 'Fresh Produce', 'Dairy & Breakfast', 'Beverages', 'Household Care'],
  'Pharmacy & Medical': ['Medicines & Pain Relief', 'First Aid', 'Vitamins & Wellness', 'Baby & Mother Care', 'Personal Care'],
  'Bakery & Sweets': ['Cakes & Pastries', 'Desi Mithai', 'Biscuits & Rusk', 'Savory Snacks', 'Gift Boxes'],
  'Electronics & Mobile': ['Chargers & Cables', 'Audio & Earbuds', 'Smartwatches', 'Mobile Accessories', 'Home Tech'],
  'Fashion & Boutique': ['Unstitched & Pret', 'Footwear', 'Bags & Accessories', 'Fragrances', 'Kids Wear'],
  'General Store': ['Daily Essentials', 'Stationery & Books', 'Snacks & Confectionery', 'Home Utility', 'Gift Items'],
};

export const FOOD_IMAGES = {
  heroFeast: '/src/assets/images/hero_pakistani_feast_1795013086630.jpg',
  chickenKarahi: '/src/assets/images/dish_chicken_karahi_1795013085889.jpg',
  sindhiBiryani: '/src/assets/images/dish_sindhi_biryani_1795013085662.jpg',
  seekhKebab: '/src/assets/images/dish_seekh_kebab_1795013085968.jpg',
  nihariNaan: '/src/assets/images/dish_nihari_naan_1795013085721.jpg',
  groceryMart: '/images/grocery-mart.svg',
  pharmacyCare: '/images/pharmacy-care.svg',
  bakerySweets: '/images/bakery-sweets.svg',
  electronicsHub: '/images/electronics-hub.svg',
};

export const PAKISTAN_CITIES: CityConfig[] = [
  {
    id: 'Hasilpur',
    name: 'Hasilpur',
    urduName: 'حاصل پور',
    center: { lat: 29.6922, lng: 72.5456 },
    popularAreas: ['Baldia Road', 'Chishtian Road', 'Bahawalpur Road', 'Old Hasilpur', 'Model Town'],
    comingSoon: false,
  },
  {
    id: 'Lahore',
    name: 'Lahore',
    urduName: 'لاہور',
    center: { lat: 31.5204, lng: 74.3587 },
    popularAreas: ['Gulberg III', 'DHA Phase 5', 'Model Town', 'Johar Town', 'Lakshmi Chowk'],
    comingSoon: true,
  },
  {
    id: 'Karachi',
    name: 'Karachi',
    urduName: 'کراچی',
    center: { lat: 24.8607, lng: 67.0011 },
    popularAreas: ['Clifton Block 4', 'DHA Phase 6', 'PECHS', 'Gulshan-e-Iqbal', 'Saddar'],
    comingSoon: true,
  },
  {
    id: 'Islamabad',
    name: 'Islamabad',
    urduName: 'اسلام آباد',
    center: { lat: 33.6844, lng: 73.0479 },
    popularAreas: ['F-7 Markaz', 'F-10 Markaz', 'Blue Area', 'G-11', 'DHA Phase 2'],
    comingSoon: true,
  },
  {
    id: 'Rawalpindi',
    name: 'Rawalpindi',
    urduName: 'راولپنڈی',
    center: { lat: 33.5651, lng: 73.0169 },
    popularAreas: ['Saddar', 'Bahria Town Phase 7', 'Chaklala Scheme 3', 'Satellite Town'],
    comingSoon: true,
  },
  {
    id: 'Faisalabad',
    name: 'Faisalabad',
    urduName: 'فیصل آباد',
    center: { lat: 31.4504, lng: 73.135 },
    popularAreas: ['D-Ground', 'Peoples Colony', 'Kohinoor City', 'Madina Town'],
    comingSoon: true,
  },
  {
    id: 'Multan',
    name: 'Multan',
    urduName: 'ملتان',
    center: { lat: 30.1575, lng: 71.5249 },
    popularAreas: ['Cantt', 'Model Town', 'Gulgasht Colony', 'Shah Rukn-e-Alam'],
    comingSoon: true,
  },
];

export interface HeroPromoDeal {
  id: string;
  city: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  restaurantId: string;
  restaurantName: string;
  menuItemId: string;
  area: string;
  dealPricePkr: number;
  originalPricePkr: number;
  imageUrl: string;
}

export function formatPkr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export const TRANSLATIONS: Record<
  Language,
  {
    navOrder: string;
    navTrack: string;
    navRestaurant: string;
    navRider: string;
    navDashboard: string;
    heroTitle: string;
    heroSubtitle: string;
    codBanner: string;
    searchPlaceholder: string;
    placeOrder: string;
    addToCart: string;
    liveTracking: string;
    supportChat: string;
    signIn: string;
    signOut: string;
  }
> = {
  en: {
    navOrder: 'Shop & Order',
    navTrack: 'Live Track',
    navRestaurant: 'Business Portal',
    navRider: 'Rider Hub',
    navDashboard: 'HSP Admin Office',
    heroTitle: 'Hasilpur & Pakistan’s local stores and kitchens, tracked live to your door.',
    heroSubtitle:
      'Now live in Hasilpur! Restaurants, grocery marts, pharmacies, bakeries & electronics shops can list products and photos while customers pay via Cash on Delivery, JazzCash, or EasyPaisa.',
    codBanner: 'Hasilpur Live · All Local Businesses · Cash on Delivery & Live GPS',
    searchPlaceholder: 'Search food, groceries, pharmacy, bakery, electronics, or local shops...',
    placeOrder: 'Confirm Order',
    addToCart: 'Add',
    liveTracking: 'Live GPS Tracking',
    supportChat: 'Support',
    signIn: 'Sign In',
    signOut: 'Sign Out',
  },
  ur: {
    navOrder: 'آرڈر اور شاپ',
    navTrack: 'لائیو ٹریکنگ',
    navRestaurant: 'بزنس پورٹل',
    navRider: 'رائیڈر ہب',
    navDashboard: 'ایچ ایس پی ایڈمن آفس',
    heroTitle: 'حاصل پور اور پاکستان کے ریسٹورنٹس اور اسٹورز، لائیو جی پی ایس کے ساتھ آپ کے دروازے پر۔',
    heroSubtitle:
      'اب حاصل پور میں لائیو! ریسٹورنٹس، گروسری، فارمیسی، بیکری اور دیگر کاروبار اپنی مصنوعات شامل کریں اور صارفین کیش آن ڈیلیوری، جیز کیش یا ایزی پیسہ سے آرڈر کریں۔',
    codBanner: 'حاصل پور میں دستیاب · تمام کاروبار · کیش آن ڈیلیوری اور لائیو جی پی ایس',
    searchPlaceholder: 'کھانا، گروسری، فارمیسی، بیکری، الیکٹرانکس یا دکان تلاش کریں...',
    placeOrder: 'آرڈر کنفرم کریں',
    addToCart: 'شامل کریں',
    liveTracking: 'لائیو آرڈر ٹریکنگ',
    supportChat: 'سپورٹ چیٹ',
    signIn: 'سائن ان',
    signOut: 'سائن آؤٹ',
  },
};
