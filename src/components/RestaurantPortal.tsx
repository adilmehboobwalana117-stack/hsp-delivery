import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BellRing,
  Bike,
  Building2,
  Calendar,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  ImagePlus,
  KeyRound,
  LocateFixed,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Receipt,
  Save,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdCampaign,
  AppSettings,
  BusinessPayout,
  BusinessType,
  CancellationPolicies,
  LatLng,
  MenuItem,
  MenuItemVariety,
  Order,
  OrderStatus,
  Restaurant,
  Rider,
  SettlementHistoryRecord,
  StoreStaffAccount,
  StoreStaffPermissions,
} from '../types';
import {
  BUSINESS_TYPES,
  FOOD_IMAGES,
  PAKISTAN_CITIES,
  PRODUCT_CATEGORIES_BY_TYPE,
  formatPkr,
} from '../data/pakistanData';
import { playOrderReceivedSound } from '../utils/sound';
import { uploadKycIdImage, uploadMenuImage } from '../utils/storageUpload';
import { downloadCsv } from '../utils/exportPrint';
import { usePrintManager } from '../context/PrintManagerContext';
import { PrintableKitchenSlip, PrintableStoreCatalog } from './PrintableDocuments';
import {
  BUSINESS_EMERGENCY_CANCEL_REASONS,
  resolveCancellationPolicies,
} from '../utils/policies';
import {
  formatTimeRange,
  getStoreScheduleStatus,
  isValidTimeHHMM,
} from '../utils/storeHours';
import { FoodImage } from './FoodImage';
import { PinPickerMap } from './DeliveryMap';
import {
  calculateOrderFeeBreakdown,
  calculateOrdersFeeSummary,
  sanitizeFeePercent,
} from '../utils/businessFees';
import { getPendingPayoutDeductionAdsForStore, isAdCampaignCurrentlyLive } from '../utils/advertising';
import { BusinessSettlementHistoryPanel } from './BusinessSettlementHistoryPanel';
import { BusinessAdvertisingPanel } from './BusinessAdvertisingPanel';
import { EditableCategoryInput } from './EditableCategoryInput';
import {
  buildStoreDayClosingWhatsAppMessage,
  buildWhatsAppUrl,
  computeStoreDayClosingSummary,
  getPakistanNow,
} from '../utils/whatsappReports';

interface RestaurantPortalProps {
  restaurants: Restaurant[];
  menuItems: MenuItem[];
  orders: Order[];
  riders?: Rider[];
  businessPayouts?: BusinessPayout[];
  settlementHistory?: SettlementHistoryRecord[];
  adCampaigns?: AdCampaign[];
  appSettings?: AppSettings;
  businessCategories?: string[];
  cancellationPolicies?: CancellationPolicies;
  platformCommissionPercent?: number;
  businessRegistrationEnabled?: boolean;
  onOpenPolicy?: () => void;
  isAdmin: boolean;
  lockedBusinessId?: string | null;
  activeStoreStaff?: StoreStaffAccount | null;
  defaultOpenRegisterForm?: boolean;
  soundMuted: boolean;
  businessBellCountdown?: number | null;
  onToggleMute: () => void;
  onAcceptOrderByBusiness: (orderId: string) => Promise<void>;
  onRejectOrderByBusiness: (orderId: string, reason: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onVerifyRiderCardForOrder?: (orderId: string, verifierName?: string) => Promise<void>;
  onAddMenuItem: (item: Omit<MenuItem, 'id' | 'ownerId'>) => Promise<void>;
  onUpdateMenuItem: (itemId: string, updates: Partial<MenuItem>) => Promise<void>;
  onAddRestaurant: (
    rest: Omit<Restaurant, 'id' | 'ownerId' | 'rating' | 'reviewCount' | 'isOpen'>
  ) => Promise<void>;
  onUpdateBusinessDetails?: (
    restaurantId: string,
    updates: Partial<Restaurant>
  ) => Promise<void>;
  onCreateAdCampaign?: (campaign: AdCampaign) => Promise<void>;
  onCancelPendingAdCampaign?: (adId: string) => Promise<void>;
  onNotify?: (title: string, body: string) => void;
}

const QUICK_REJECTION_REASONS = [
  'Item out of stock',
  'Kitchen / store is too busy right now',
  'Store closing soon',
  'Delivery address outside area',
];

const PRESET_GALLERY = [
  { label: 'Grocery Pack', url: FOOD_IMAGES.groceryMart },
  { label: 'Pharmacy Kit', url: FOOD_IMAGES.pharmacyCare },
  { label: 'Bakery & Mithai', url: FOOD_IMAGES.bakerySweets },
  { label: 'Electronics', url: FOOD_IMAGES.electronicsHub },
  { label: 'Chicken Karahi', url: FOOD_IMAGES.chickenKarahi },
  { label: 'Sindhi Biryani', url: FOOD_IMAGES.sindhiBiryani },
  { label: 'BBQ Platter', url: FOOD_IMAGES.seekhKebab },
  { label: 'Beef Nihari', url: FOOD_IMAGES.nihariNaan },
];

const DEFAULT_COVER_BY_TYPE: Record<BusinessType, string> = {
  Restaurant: FOOD_IMAGES.chickenKarahi,
  'Grocery & Superstore': FOOD_IMAGES.groceryMart,
  'Pharmacy & Medical': FOOD_IMAGES.pharmacyCare,
  'Bakery & Sweets': FOOD_IMAGES.bakerySweets,
  'Electronics & Mobile': FOOD_IMAGES.electronicsHub,
  'Fashion & Boutique': FOOD_IMAGES.bakerySweets,
  'General Store': FOOD_IMAGES.groceryMart,
};

interface VarietyDraftSlot {
  label: string;
  pricePkr: string;
}

const createEmptyVarietySlots = (existing?: MenuItemVariety[]): VarietyDraftSlot[] =>
  [0, 1, 2, 3].map((idx) => ({
    label: existing?.[idx]?.label || '',
    pricePkr: existing?.[idx]?.pricePkr ? String(existing[idx].pricePkr) : '',
  }));

const parseVarietySlots = (slots: VarietyDraftSlot[]): MenuItemVariety[] =>
  slots
    .map((s, idx) => ({
      id: `var-${idx + 1}`,
      label: s.label.trim().slice(0, 60),
      pricePkr: Math.round(Number(s.pricePkr) || 0),
    }))
    .filter((v) => v.label.length >= 1 && v.pricePkr > 0);

export function RestaurantPortal({
  restaurants,
  menuItems,
  orders,
  riders = [],
  businessPayouts = [],
  settlementHistory = [],
  adCampaigns = [],
  appSettings,
  businessCategories,
  cancellationPolicies,
  platformCommissionPercent = 10,
  businessRegistrationEnabled = true,
  onOpenPolicy,
  isAdmin,
  lockedBusinessId,
  activeStoreStaff = null,
  defaultOpenRegisterForm = false,
  soundMuted,
  businessBellCountdown = null,
  onToggleMute,
  onAcceptOrderByBusiness,
  onRejectOrderByBusiness,
  onUpdateOrderStatus,
  onVerifyRiderCardForOrder,
  onAddMenuItem,
  onUpdateMenuItem,
  onAddRestaurant,
  onUpdateBusinessDetails,
  onCreateAdCampaign,
  onCancelPendingAdCampaign,
  onNotify,
}: RestaurantPortalProps) {
  const policy = resolveCancellationPolicies(cancellationPolicies);
  const activeFeePercent = sanitizeFeePercent(platformCommissionPercent, 10);
  const canSelfRegisterBusiness = isAdmin || businessRegistrationEnabled !== false;
  const availableCategories =
    businessCategories && businessCategories.length > 0 ? businessCategories : BUSINESS_TYPES;
  const accessibleBusinesses = lockedBusinessId
    ? restaurants.filter((r) => r.id === lockedBusinessId)
    : restaurants;

  // Store Staff Granular Permissions (Store Owner & Admin always have full store access)
  const isStaffSession = Boolean(activeStoreStaff && !isAdmin);
  const staffPerms: StoreStaffPermissions = isStaffSession && activeStoreStaff
    ? activeStoreStaff.permissions
    : {
        canManageOrders: true,
        canVerifyRiderHandover: true,
        canManageMenu: true,
        canViewTodayIncome: true,
        canManageStoreSettings: true,
        canViewPayouts: true,
      };
  const allowStoreStaffFeature = appSettings?.allowStoreOwnerStaff !== false;
  const requireRiderCardCheck = appSettings?.requireRiderCardCheckBeforeHandover !== false;

  const { openPrintJob } = usePrintManager();
  const [portalTab, setPortalTab] = useState<
    'orders' | 'catalog' | 'staff' | 'settings' | 'reports' | 'settlements' | 'advertising'
  >('orders');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(
    lockedBusinessId || accessibleBusinesses[0]?.id || restaurants[0]?.id || ''
  );
  const [showNewRestaurantForm, setShowNewRestaurantForm] = useState(defaultOpenRegisterForm);
  const [agreedBusinessPolicy, setAgreedBusinessPolicy] = useState(true);
  const [proofPreviewOrder, setProofPreviewOrder] = useState<Order | null>(null);
  const [verifyingCardOrderId, setVerifyingCardOrderId] = useState<string | null>(null);
  const [reportMode, setReportMode] = useState<'daily' | 'monthly' | 'all'>('monthly');
  const [reportDate, setReportDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [reportMonth, setReportMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const [reportSearch, setReportSearch] = useState<string>('');
  const [reportDeliveredOnly, setReportDeliveredOnly] = useState<boolean>(true);
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('');
  const [rejectionError, setRejectionError] = useState('');
  const [emergencyCancelOrderId, setEmergencyCancelOrderId] = useState<string | null>(null);
  const [emergencyReasonText, setEmergencyReasonText] = useState('');
  const [emergencyAckChecked, setEmergencyAckChecked] = useState(false);
  const [emergencyError, setEmergencyError] = useState('');
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);

  // Store Owner 1-Staff Member Form State
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('+92 300 ');
  const [staffLoginId, setStaffLoginId] = useState('');
  const [staffActive, setStaffActive] = useState(true);
  const [staffPermsDraft, setStaffPermsDraft] = useState<StoreStaffPermissions>({
    canManageOrders: true,
    canVerifyRiderHandover: true,
    canManageMenu: false,
    canViewTodayIncome: false,
    canManageStoreSettings: false,
    canViewPayouts: false,
  });
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffNotice, setStaffNotice] = useState('');
  const [staffError, setStaffError] = useState('');

  const currentMonthIso = new Date().toISOString().slice(0, 7);
  const monthlyBusinessCancellations = orders.filter((o) => {
    if (selectedRestaurantId && o.restaurantId !== selectedRestaurantId) return false;
    if (o.status !== 'cancelled') return false;
    const isBizCancel =
      o.cancelledBy === 'business' ||
      (o.cancelledBy !== 'customer' && o.cancelledBy !== 'admin' && Boolean(o.rejectedByBusinessAt));
    if (!isBizCancel) return false;
    return (o.cancelledAt || o.rejectedByBusinessAt || o.updatedAt || o.createdAt || '').slice(0, 7) === currentMonthIso;
  }).length;

  useEffect(() => {
    if (lockedBusinessId) {
      setSelectedRestaurantId(lockedBusinessId);
    }
  }, [lockedBusinessId]);

  useEffect(() => {
    if (defaultOpenRegisterForm) {
      setShowNewRestaurantForm(true);
    }
  }, [defaultOpenRegisterForm]);

  const selectedBusiness =
    restaurants.find((r) => r.id === selectedRestaurantId) || accessibleBusinesses[0];
  const selectedBusinessType: BusinessType = selectedBusiness?.businessType || 'Restaurant';
  const categoryOptions =
    PRODUCT_CATEGORIES_BY_TYPE[selectedBusinessType] ||
    PRODUCT_CATEGORIES_BY_TYPE['General Store'] || ['General', 'Featured', 'Daily Essentials'];
  const existingStoreProductCategories = Array.from(
    new Set(
      menuItems
        .filter((m) => m.restaurantId === selectedRestaurantId)
        .map((m) => (m.category || '').trim())
        .filter(Boolean)
    )
  );
  const productCategorySuggestions = Array.from(
    new Set([
      ...existingStoreProductCategories,
      ...categoryOptions,
      'General Items',
      'Special Offers',
    ])
  );

  // Add Product / Menu Item form
  const [dishName, setDishName] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishPrice, setDishPrice] = useState('950');
  const [dishComparePrice, setDishComparePrice] = useState('');
  const [dishVarieties, setDishVarieties] = useState<VarietyDraftSlot[]>(() =>
    createEmptyVarietySlots()
  );
  const [dishCategory, setDishCategory] = useState(categoryOptions[0] || 'General');
  const [dishImage, setDishImage] = useState(FOOD_IMAGES.chickenKarahi);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingDish, setSavingDish] = useState(false);

  // Add New Business / Store form (Defaults to Hasilpur)
  const [restBusinessType, setRestBusinessType] = useState<BusinessType>('Grocery & Superstore');
  const [restName, setRestName] = useState('');
  const [restUrdu, setRestUrdu] = useState('');
  const [restCuisine, setRestCuisine] = useState('Groceries, Daily Essentials & Fresh Produce');
  const [restCity, setRestCity] = useState('Hasilpur');
  const [restAddress, setRestAddress] = useState('');
  const [restOwnerEmail, setRestOwnerEmail] = useState('');
  const [restOwnerPhone, setRestOwnerPhone] = useState('+92 300 ');
  const [restPayoutMethod, setRestPayoutMethod] = useState<'BANK' | 'JAZZCASH' | 'EASYPAISA'>('BANK');
  const [restPayoutBankName, setRestPayoutBankName] = useState('');
  const [restPayoutAccountTitle, setRestPayoutAccountTitle] = useState('');
  const [restPayoutAccountNumber, setRestPayoutAccountNumber] = useState('');
  const [restPayoutError, setRestPayoutError] = useState('');
  const [restOwnerCnic, setRestOwnerCnic] = useState('');
  const [restOwnerIdFront, setRestOwnerIdFront] = useState('');
  const [restOwnerIdBack, setRestOwnerIdBack] = useState('');
  const [uploadingBizIdFront, setUploadingBizIdFront] = useState(false);
  const [uploadingBizIdBack, setUploadingBizIdBack] = useState(false);
  const [restKycError, setRestKycError] = useState('');
  const [restBizOpen, setRestBizOpen] = useState('09:00');
  const [restBizClose, setRestBizClose] = useState('23:00');
  const [restDelOpen, setRestDelOpen] = useState('10:00');
  const [restDelClose, setRestDelClose] = useState('22:30');
  const [restCoverImage, setRestCoverImage] = useState(FOOD_IMAGES.groceryMart);
  const [restLocation, setRestLocation] = useState<LatLng>(PAKISTAN_CITIES[0].center);
  const [restLocationPinned, setRestLocationPinned] = useState<boolean>(false);
  const [restLocationError, setRestLocationError] = useState<string>('');
  const [locatingStoreGps, setLocatingStoreGps] = useState<boolean>(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingRest, setSavingRest] = useState(false);
  const [togglingStockId, setTogglingStockId] = useState<string | null>(null);

  // Selected Business Opening & Closing Timings + Receiving Bank / Wallet Payout Account
  const [schedBizOpen, setSchedBizOpen] = useState(selectedBusiness?.businessOpenTime || '09:00');
  const [schedBizClose, setSchedBizClose] = useState(selectedBusiness?.businessCloseTime || '23:00');
  const [schedDelOpen, setSchedDelOpen] = useState(selectedBusiness?.deliveryOpenTime || '10:00');
  const [schedDelClose, setSchedDelClose] = useState(selectedBusiness?.deliveryCloseTime || '22:30');
  const [schedIsOpen, setSchedIsOpen] = useState(selectedBusiness?.isOpen !== false);
  const [schedPayoutMethod, setSchedPayoutMethod] = useState<'BANK' | 'JAZZCASH' | 'EASYPAISA'>(
    selectedBusiness?.payoutAccountMethod || 'BANK'
  );
  const [schedPayoutBankName, setSchedPayoutBankName] = useState(
    selectedBusiness?.payoutBankName || ''
  );
  const [schedPayoutAccountTitle, setSchedPayoutAccountTitle] = useState(
    selectedBusiness?.payoutAccountTitle || ''
  );
  const [schedPayoutAccountNumber, setSchedPayoutAccountNumber] = useState(
    selectedBusiness?.payoutAccountNumber || ''
  );
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [schedBusinessType, setSchedBusinessType] = useState<string>(
    selectedBusiness?.businessType || 'Restaurant'
  );
  const [savingStoreCategory, setSavingStoreCategory] = useState(false);
  const [storeCategorySaved, setStoreCategorySaved] = useState(false);
  const [uploadingStoreCover, setUploadingStoreCover] = useState(false);
  const [storeCoverSaved, setStoreCoverSaved] = useState(false);
  const [editPhotoSaved, setEditPhotoSaved] = useState(false);

  useEffect(() => {
    if (!selectedBusiness) return;
    setSchedBusinessType(selectedBusiness.businessType || 'Restaurant');
    setSchedBizOpen(selectedBusiness.businessOpenTime || '09:00');
    setSchedBizClose(selectedBusiness.businessCloseTime || '23:00');
    setSchedDelOpen(selectedBusiness.deliveryOpenTime || '10:00');
    setSchedDelClose(selectedBusiness.deliveryCloseTime || '22:30');
    setSchedIsOpen(selectedBusiness.isOpen !== false);
    setSchedPayoutMethod(selectedBusiness.payoutAccountMethod || 'BANK');
    setSchedPayoutBankName(selectedBusiness.payoutBankName || '');
    setSchedPayoutAccountTitle(selectedBusiness.payoutAccountTitle || '');
    setSchedPayoutAccountNumber(selectedBusiness.payoutAccountNumber || '');
  }, [
    selectedBusiness?.id,
    selectedBusiness?.businessType,
    selectedBusiness?.businessOpenTime,
    selectedBusiness?.businessCloseTime,
    selectedBusiness?.deliveryOpenTime,
    selectedBusiness?.deliveryCloseTime,
    selectedBusiness?.isOpen,
    selectedBusiness?.payoutAccountMethod,
    selectedBusiness?.payoutBankName,
    selectedBusiness?.payoutAccountTitle,
    selectedBusiness?.payoutAccountNumber,
  ]);

  // Sync Store Owner's 1 Staff Member form whenever selectedBusiness changes
  useEffect(() => {
    const existing = selectedBusiness?.storeStaff;
    if (existing) {
      setStaffName(existing.name || '');
      setStaffEmail(existing.email || '');
      setStaffPhone(existing.phone || '+92 300 ');
      setStaffLoginId(existing.loginId || '');
      setStaffActive(existing.active !== false);
      setStaffPermsDraft({
        canManageOrders: Boolean(existing.permissions?.canManageOrders),
        canVerifyRiderHandover: Boolean(existing.permissions?.canVerifyRiderHandover),
        canManageMenu: Boolean(existing.permissions?.canManageMenu),
        canViewTodayIncome: Boolean(existing.permissions?.canViewTodayIncome),
        canManageStoreSettings: Boolean(existing.permissions?.canManageStoreSettings),
        canViewPayouts: Boolean(existing.permissions?.canViewPayouts),
      });
    } else {
      const codeSeed = (selectedBusiness?.businessLoginId || selectedBusiness?.id || '101')
        .replace(/[^A-Z0-9]/gi, '')
        .slice(-4)
        .toUpperCase();
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('+92 300 ');
      setStaffLoginId(`BSTF-${codeSeed || '101'}`);
      setStaffActive(true);
      setStaffPermsDraft({
        canManageOrders: true,
        canVerifyRiderHandover: true,
        canManageMenu: false,
        canViewTodayIncome: false,
        canManageStoreSettings: false,
        canViewPayouts: false,
      });
    }
    setStaffNotice('');
    setStaffError('');
  }, [selectedBusiness?.id, selectedBusiness?.storeStaff, selectedBusiness?.businessLoginId]);

  const handleSaveStoreStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusiness || !onUpdateBusinessDetails || isStaffSession) return;
    setStaffError('');
    setStaffNotice('');
    const cleanName = staffName.trim();
    const cleanEmail = staffEmail.trim().toLowerCase();
    const cleanPhone = staffPhone.trim();
    const cleanLogin = staffLoginId.trim().toUpperCase();
    if (cleanName.length < 2) {
      setStaffError('Please enter staff full name.');
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setStaffError('Please enter a valid staff email address.');
      return;
    }
    if (cleanLogin.length < 4) {
      setStaffError('Staff Login ID must be at least 4 characters (e.g. BSTF-101).');
      return;
    }
    setSavingStaff(true);
    try {
      const nextStaff: StoreStaffAccount = {
        name: cleanName.slice(0, 80),
        email: cleanEmail.slice(0, 120),
        phone: cleanPhone.slice(0, 30),
        loginId: cleanLogin.slice(0, 30),
        active: staffActive,
        permissions: staffPermsDraft,
        createdAt: selectedBusiness.storeStaff?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await onUpdateBusinessDetails(selectedBusiness.id, { storeStaff: nextStaff });
      setStaffNotice(
        `Store Staff saved! Share Email (${cleanEmail}) and Staff Login ID (${cleanLogin}) with your staff member.`
      );
      onNotify?.('Store Staff Updated', `${cleanName} (${cleanLogin}) permissions saved.`);
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Could not save store staff.');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleRemoveStoreStaff = async () => {
    if (!selectedBusiness || !onUpdateBusinessDetails || isStaffSession) return;
    setSavingStaff(true);
    setStaffError('');
    setStaffNotice('');
    try {
      await onUpdateBusinessDetails(selectedBusiness.id, { storeStaff: null });
      setStaffNotice('Store staff member removed. You can add 1 new staff member anytime.');
      onNotify?.('Store Staff Removed', 'Store staff access has been revoked.');
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Could not remove store staff.');
    } finally {
      setSavingStaff(false);
    }
  };

  // Edit Existing Product / Menu Item inline state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemPrice, setEditItemPrice] = useState('');
  const [editItemComparePrice, setEditItemComparePrice] = useState('');
  const [editItemVarieties, setEditItemVarieties] = useState<VarietyDraftSlot[]>(() =>
    createEmptyVarietySlots()
  );
  const [editItemCategory, setEditItemCategory] = useState('');
  const [editItemDesc, setEditItemDesc] = useState('');
  const [editItemImage, setEditItemImage] = useState('');
  const [editItemAvailable, setEditItemAvailable] = useState(true);
  const [uploadingEditImg, setUploadingEditImg] = useState(false);
  const [savingEditItem, setSavingEditItem] = useState(false);

  const activeOrders = orders.filter((o) => {
    if (o.status === 'delivered' || o.status === 'cancelled') return false;
    if (lockedBusinessId && o.restaurantId !== lockedBusinessId) return false;
    if (!lockedBusinessId && selectedRestaurantId && o.restaurantId !== selectedRestaurantId) return false;
    return true;
  });

  // Today's Orders & Today's Income (Local Date YYYY-MM-DD)
  const todayLocalIso = (() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  })();

  const todayStoreOrders = orders.filter((o) => {
    if (selectedRestaurantId && o.restaurantId !== selectedRestaurantId) return false;
    if (o.status === 'cancelled') return false;
    const orderDate = new Date(o.createdAt);
    const localKey = Number.isNaN(orderDate.getTime())
      ? (o.createdAt || '').slice(0, 10)
      : `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}-${String(orderDate.getDate()).padStart(2, '0')}`;
    return localKey === todayLocalIso;
  });

  const todayDeliveredOrders = todayStoreOrders.filter((o) => o.status === 'delivered');
  const todayIncomeSummary = calculateOrdersFeeSummary(todayDeliveredOrders, activeFeePercent);
  const todayGrossOrderValuePkr = todayStoreOrders.reduce((sum, o) => sum + o.subtotalPkr, 0);

  const businessPeriodOrders = orders.filter((o) => {
    if (selectedRestaurantId && o.restaurantId !== selectedRestaurantId) return false;
    if (o.status === 'cancelled') return false;
    if (reportMode === 'daily' && reportDate) {
      if ((o.createdAt || '').slice(0, 10) !== reportDate) return false;
    } else if (reportMode === 'monthly' && reportMonth) {
      if ((o.createdAt || '').slice(0, 7) !== reportMonth) return false;
    }
    if (reportSearch.trim()) {
      const q = reportSearch.trim().toLowerCase();
      const hit =
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.paymentMethod.toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });

  const deliveredPeriodOrders = businessPeriodOrders.filter((o) => o.status === 'delivered');
  const businessReportOrders = reportDeliveredOnly ? deliveredPeriodOrders : businessPeriodOrders;

  const storePaidPayouts = businessPayouts
    .filter((p) => p.restaurantId === selectedRestaurantId && p.status === 'paid')
    .sort((a, b) =>
      (b.paidAt || b.updatedAt || '').localeCompare(a.paidAt || a.updatedAt || '')
    );

  const totalPaidByAdminPkr = storePaidPayouts.reduce(
    (sum, p) => sum + (p.netPayablePkr || 0),
    0
  );

  const matchedBusinessPayout = businessPayouts.find((p) => {
    if (p.restaurantId !== selectedRestaurantId) return false;
    if (reportMode === 'daily') {
      return p.id === `payday-${selectedRestaurantId}-${reportDate}` || p.monthKey === reportDate;
    }
    if (reportMode === 'monthly') {
      return p.id === `pay-${selectedRestaurantId}-${reportMonth}` || p.monthKey === reportMonth;
    }
    return p.restaurantId === selectedRestaurantId && p.status === 'paid';
  }) || businessPayouts.find((p) => {
    if (p.restaurantId !== selectedRestaurantId) return false;
    if (reportMode === 'all') return true;
    return false;
  });

  const reportPeriodLabel =
    reportMode === 'daily'
      ? `Date: ${reportDate}`
      : reportMode === 'monthly'
        ? `Month: ${reportMonth}`
        : 'All Recorded Dates';

  const deliveredFeeSummary = calculateOrdersFeeSummary(deliveredPeriodOrders, activeFeePercent);
  const deliveredSubtotal = deliveredFeeSummary.grossSubtotalPkr;
  const hasLockedOrSavedFee =
    reportMode !== 'all' &&
    Boolean(
      matchedBusinessPayout &&
        (matchedBusinessPayout.status === 'paid' ||
          typeof matchedBusinessPayout.commissionPkr === 'number')
    );
  const periodCommissionPkr = hasLockedOrSavedFee
    ? Math.max(0, Math.round(matchedBusinessPayout?.commissionPkr ?? 0))
    : deliveredFeeSummary.autoFeeDeductedPkr;
  const storePendingAdDeductions = selectedRestaurantId
    ? getPendingPayoutDeductionAdsForStore(adCampaigns, selectedRestaurantId)
    : [];
  const periodAdChargesPkr =
    matchedBusinessPayout?.status === 'paid'
      ? Math.max(0, Math.round(matchedBusinessPayout.adChargesDeductedPkr ?? 0))
      : storePendingAdDeductions.reduce((sum, ad) => sum + ad.totalChargePkr, 0);
  const periodNetPayablePkr = Math.max(0, deliveredSubtotal - periodCommissionPkr - periodAdChargesPkr);
  const periodPaidPkr =
    reportMode === 'all'
      ? totalPaidByAdminPkr
      : matchedBusinessPayout?.status === 'paid'
        ? matchedBusinessPayout.netPayablePkr
        : 0;
  const reportSummary = {
    count: deliveredPeriodOrders.length,
    inProgressCount: Math.max(0, businessPeriodOrders.length - deliveredPeriodOrders.length),
    subtotalPkr: deliveredSubtotal,
    onlinePkr: deliveredFeeSummary.onlineSubtotalPkr,
    codPkr: deliveredFeeSummary.codSubtotalPkr,
    feePercent: activeFeePercent,
    commissionPkr: periodCommissionPkr,
    adChargesPkr: periodAdChargesPkr,
    netPayablePkr: periodNetPayablePkr,
    amountPaidPkr: periodPaidPkr,
    totalPaidAllTimePkr: totalPaidByAdminPkr,
    payoutStatus:
      reportMode === 'all'
        ? totalPaidByAdminPkr > 0
          ? 'paid'
          : 'pending'
        : matchedBusinessPayout?.status || 'pending',
    payoutMethod:
      matchedBusinessPayout?.payoutMethod || selectedBusiness?.payoutAccountMethod || 'BANK',
    paymentRef: matchedBusinessPayout?.paymentRef || '',
    paidAt: matchedBusinessPayout?.paidAt || '',
  };

  const storeSettlementHistory = settlementHistory.filter((rec) =>
    selectedRestaurantId ? rec.restaurantId === selectedRestaurantId : true
  );
  const storeAdCampaigns = adCampaigns.filter((c) =>
    selectedRestaurantId ? c.restaurantId === selectedRestaurantId : true
  );
  const storeLiveAdsCount = storeAdCampaigns.filter((c) => isAdCampaignCurrentlyLive(c)).length;

  // Store Owner Wallet: Lifetime Delivered Net Income minus Already Settled & Pending Ad Charges
  const allStoreDeliveredOrders = orders.filter(
    (o) =>
      (!selectedRestaurantId || o.restaurantId === selectedRestaurantId) &&
      o.status === 'delivered'
  );
  const allStoreDeliveredSummary = calculateOrdersFeeSummary(
    allStoreDeliveredOrders,
    activeFeePercent
  );
  const totalPendingAdChargesPkr = storePendingAdDeductions.reduce(
    (sum, ad) => sum + ad.totalChargePkr,
    0
  );
  const storeWalletPendingBalancePkr = Math.max(
    0,
    allStoreDeliveredSummary.autoNetPayoutPkr - totalPendingAdChargesPkr - totalPaidByAdminPkr
  );
  const todayPktDateKey = getPakistanNow().dateKey;
  const todayClosingReportSummary = selectedBusiness
    ? computeStoreDayClosingSummary(
        selectedBusiness,
        orders,
        todayPktDateKey,
        activeFeePercent,
        totalPendingAdChargesPkr
      )
    : null;
  const todayClosingWhatsAppText = todayClosingReportSummary
    ? buildStoreDayClosingWhatsAppMessage(
        todayClosingReportSummary,
        appSettings?.whatsappNumber || '+92 300 0000000'
      )
    : '';

  const selectedMenu = menuItems.filter((m) => m.restaurantId === selectedRestaurantId);

  const handlePrintSlip = (order: Order) => {
    openPrintJob({
      title: `HSP-Order-Slip-${order.orderCode}`,
      subtitle: `Kitchen Order Slip · ${order.orderCode} (${order.restaurantName})`,
      category: 'receipt',
      defaultSize: '80mm',
      content: <PrintableKitchenSlip order={order} />,
    });
  };

  const handlePrintBusinessDailyReport = () => {
    const periodKey =
      reportMode === 'daily' ? reportDate : reportMode === 'monthly' ? reportMonth : 'All-Dates';
    openPrintJob({
      title: `HSP-${reportMode}-Report-${(selectedBusiness?.name || 'Business').replace(/\s+/g, '-')}-${periodKey}`,
      subtitle: `${selectedBusiness?.name || 'Store'} · ${reportPeriodLabel} Fee & Payout Report`,
      category: 'report',
      defaultSize: 'a4',
      content: (
        <div className="space-y-4 text-slate-900">
          <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start gap-3 hsp-print-header-row">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                HSP delivery — Business{' '}
                {reportMode === 'daily'
                  ? 'End-of-Day'
                  : reportMode === 'monthly'
                    ? 'Monthly'
                    : 'Sale Orders'}{' '}
                Fee &amp; Payout Report
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Business: {selectedBusiness?.name || 'Store'} ({selectedBusiness?.city || 'Hasilpur'}) ·{' '}
                {reportPeriodLabel} · Platform Fee Rate: {activeFeePercent}% · Status:{' '}
                {reportSummary.payoutStatus.toUpperCase()}
              </p>
            </div>
            <div className="text-right text-xs font-mono-tabular">
              <p>Delivered Orders: {reportSummary.count}</p>
              <p>Gross Item Sales: {formatPkr(reportSummary.subtotalPkr)}</p>
              <p>Platform Fee Deducted: -{formatPkr(reportSummary.commissionPkr)}</p>
              <p className="font-bold">Net Business Payout: {formatPkr(reportSummary.netPayablePkr)}</p>
              <p className="font-bold">Settled by Admin: {formatPkr(reportSummary.amountPaidPkr)}</p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-300">
                <th className="py-1.5 text-left font-bold">Order Code</th>
                <th className="py-1.5 text-left font-bold">Customer</th>
                <th className="py-1.5 text-left font-bold">Items Sold</th>
                <th className="py-1.5 text-left font-bold">Method</th>
                <th className="py-1.5 text-right font-bold">Subtotal</th>
                <th className="py-1.5 text-right font-bold">Fee ({activeFeePercent}%)</th>
                <th className="py-1.5 text-right font-bold">Net Payout</th>
              </tr>
            </thead>
            <tbody>
              {businessReportOrders.map((ord) => {
                const feeInfo = calculateOrderFeeBreakdown(ord, activeFeePercent);
                return (
                  <tr key={ord.id} className="border-b border-slate-200">
                    <td className="py-1.5 font-mono-tabular font-bold">{ord.orderCode}</td>
                    <td className="py-1.5">{ord.customerName}</td>
                    <td className="py-1.5">
                      {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="py-1.5">{ord.paymentMethod}</td>
                    <td className="py-1.5 text-right font-mono-tabular">
                      {formatPkr(feeInfo.itemSubtotalPkr)}
                    </td>
                    <td className="py-1.5 text-right font-mono-tabular">
                      {feeInfo.isEligible ? `-${formatPkr(feeInfo.feeDeductedPkr)}` : '—'}
                    </td>
                    <td className="py-1.5 text-right font-mono-tabular font-bold">
                      {feeInfo.isEligible ? formatPkr(feeInfo.netBusinessPayoutPkr) : 'Pending'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="text-sm font-extrabold flex flex-wrap justify-between gap-2 pt-2 border-t-2 border-slate-900 font-mono-tabular">
            <span>
              Gross Sales: {formatPkr(reportSummary.subtotalPkr)} · Fee Deducted: -
              {formatPkr(reportSummary.commissionPkr)}
            </span>
            <span>Net Payable Total: {formatPkr(reportSummary.netPayablePkr)}</span>
          </div>
        </div>
      ),
    });
  };

  const handleDownloadBusinessReportCsv = () => {
    const periodKey =
      reportMode === 'daily' ? reportDate : reportMode === 'monthly' ? reportMonth : 'all';
    downloadCsv(
      `hsp-business-${reportMode}-report-${periodKey}.csv`,
      [
        'Order Code',
        'Date',
        'Store',
        'Customer',
        'Items',
        'Payment Method',
        'Item Subtotal (PKR)',
        `Platform Fee (${activeFeePercent}%) (PKR)`,
        'Net Business Payout (PKR)',
        'Delivery Fee (PKR)',
        'Customer Bill Total (PKR)',
        'Status',
      ],
      [
        ...businessReportOrders.map((o) => {
          const b = calculateOrderFeeBreakdown(o, activeFeePercent);
          return [
            o.orderCode,
            o.createdAt,
            o.restaurantName,
            o.customerName,
            o.items.map((i) => `${i.quantity}x ${i.name}`).join(' | '),
            o.paymentMethod,
            b.itemSubtotalPkr,
            b.feeDeductedPkr,
            b.netBusinessPayoutPkr,
            o.deliveryFeePkr,
            o.totalPkr,
            o.status,
          ];
        }),
        [
          'TOTAL (DELIVERED)',
          periodKey,
          selectedBusiness?.name || 'Business',
          `${reportSummary.count} delivered orders`,
          '',
          '',
          reportSummary.subtotalPkr,
          reportSummary.commissionPkr,
          reportSummary.netPayablePkr,
          '',
          '',
          reportSummary.payoutStatus.toUpperCase(),
        ],
      ]
    );
  };

  const handleDownloadCatalogCsv = () => {
    if (!selectedBusiness) return;
    downloadCsv(
      `hsp-catalog-${selectedBusiness.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
      [
        'Store',
        'City',
        'Category',
        'Product Name',
        'Base Price (PKR)',
        'Varieties (up to 4)',
        'Available',
        'Description',
      ],
      selectedMenu.map((item) => [
        selectedBusiness.name,
        selectedBusiness.city,
        item.category,
        item.name,
        item.pricePkr,
        (item.varieties || []).map((v) => `${v.label}: Rs.${v.pricePkr}`).join(' | '),
        item.available ? 'Yes' : 'No',
        item.description,
      ])
    );
  };

  const handleBusinessSelectChange = (nextId: string) => {
    setSelectedRestaurantId(nextId);
    const found = restaurants.find((r) => r.id === nextId);
    const bType: BusinessType = found?.businessType || 'Restaurant';
    const nextCats =
      PRODUCT_CATEGORIES_BY_TYPE[bType] ||
      PRODUCT_CATEGORIES_BY_TYPE['General Store'] || ['General'];
    if (nextCats?.length) {
      setDishCategory(nextCats[0]);
    }
    setDishImage(DEFAULT_COVER_BY_TYPE[bType] || FOOD_IMAGES.groceryMart);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const downloadUrl = await uploadMenuImage(file, selectedRestaurantId || 'store-draft', 'item');
      setDishImage(downloadUrl);
      onNotify?.(
        'Product Photo Uploaded',
        'Compressed (800px WebP/JPEG) and uploaded to Firebase Storage. Click Publish Product to save.'
      );
    } catch (err) {
      onNotify?.(
        'Photo Upload Failed',
        err instanceof Error ? err.message : 'Could not upload photo to Firebase Storage.'
      );
    } finally {
      setUploadingImg(false);
    }
  };

  const handleCoverImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const downloadUrl = await uploadMenuImage(file, 'new-store', 'cover');
      setRestCoverImage(downloadUrl);
      onNotify?.(
        'Store Photo Uploaded',
        'Store cover photo uploaded to Firebase Storage and ready for registration.'
      );
    } catch (err) {
      onNotify?.(
        'Store Photo Upload Failed',
        err instanceof Error ? err.message : 'Could not upload cover photo to Firebase Storage.'
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const handleAutoSaveStoreCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedBusiness || !onUpdateBusinessDetails) return;
    setUploadingStoreCover(true);
    setStoreCoverSaved(false);
    try {
      const downloadUrl = await uploadMenuImage(file, selectedBusiness.id, 'cover');
      await onUpdateBusinessDetails(selectedBusiness.id, { coverImage: downloadUrl });
      setStoreCoverSaved(true);
      window.setTimeout(() => setStoreCoverSaved(false), 3200);
    } catch (err) {
      onNotify?.(
        'Store Photo Upload Failed',
        err instanceof Error ? err.message : 'Could not upload store cover photo.'
      );
    } finally {
      setUploadingStoreCover(false);
    }
  };

  const handleAutoSaveStoreCategory = async (nextCategory: string) => {
    const trimmed = nextCategory.trim().slice(0, 60);
    if (!selectedBusiness || !onUpdateBusinessDetails || trimmed.length < 2) return;
    if ((selectedBusiness.businessType || 'Restaurant') === trimmed) return;
    setSavingStoreCategory(true);
    setStoreCategorySaved(false);
    try {
      await onUpdateBusinessDetails(selectedBusiness.id, { businessType: trimmed });
      setStoreCategorySaved(true);
      window.setTimeout(() => setStoreCategorySaved(false), 3200);
    } finally {
      setSavingStoreCategory(false);
    }
  };

  const handleCreateDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !dishName.trim()) return;
    const parsedVarieties = parseVarietySlots(dishVarieties);
    const basePrice = Math.max(
      10,
      Math.round(Number(dishPrice) || parsedVarieties[0]?.pricePkr || 500)
    );
    const parsedCompareAt = Math.round(Number(dishComparePrice) || 0);
    setSavingDish(true);
    try {
      await onAddMenuItem({
        restaurantId: selectedRestaurantId,
        name: dishName.trim(),
        description: dishDesc.trim() || 'Fresh stock ready for fast local delivery.',
        pricePkr: basePrice,
        ...(parsedCompareAt > basePrice ? { compareAtPricePkr: parsedCompareAt } : {}),
        ...(parsedVarieties.length > 0 ? { varieties: parsedVarieties } : {}),
        category: dishCategory,
        imageUrl: dishImage,
        available: true,
      });
      setDishName('');
      setDishDesc('');
      setDishPrice('950');
      setDishComparePrice('');
      setDishVarieties(createEmptyVarietySlots());
    } finally {
      setSavingDish(false);
    }
  };

  const startEditingItem = (item: MenuItem) => {
    setEditingItemId(item.id);
    setEditItemName(item.name);
    setEditItemPrice(String(item.pricePkr));
    setEditItemComparePrice(item.compareAtPricePkr ? String(item.compareAtPricePkr) : '');
    setEditItemVarieties(createEmptyVarietySlots(item.varieties));
    setEditItemCategory(item.category);
    setEditItemDesc(item.description);
    setEditItemImage(item.imageUrl);
    setEditItemAvailable(item.available);
  };

  const handleEditItemImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingEditImg(true);
    setEditPhotoSaved(false);
    try {
      const downloadUrl = await uploadMenuImage(
        file,
        selectedBusiness?.id || selectedRestaurantId || 'store',
        'item'
      );
      setEditItemImage(downloadUrl);
      if (editingItemId) {
        await onUpdateMenuItem(editingItemId, { imageUrl: downloadUrl });
        setEditPhotoSaved(true);
        window.setTimeout(() => setEditPhotoSaved(false), 3200);
      }
    } catch (err) {
      onNotify?.(
        'Photo Upload Failed',
        err instanceof Error ? err.message : 'Could not upload item photo.'
      );
    } finally {
      setUploadingEditImg(false);
    }
  };

  const handleSaveEditedItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItemId || !editItemName.trim()) return;
    const parsedVarieties = parseVarietySlots(editItemVarieties);
    const basePrice = Math.max(
      10,
      Math.round(Number(editItemPrice) || parsedVarieties[0]?.pricePkr || 100)
    );
    const parsedCompareAt = Math.round(Number(editItemComparePrice) || 0);
    setSavingEditItem(true);
    try {
      await onUpdateMenuItem(editingItemId, {
        name: editItemName.trim(),
        pricePkr: basePrice,
        compareAtPricePkr: parsedCompareAt > basePrice ? parsedCompareAt : undefined,
        varieties: parsedVarieties,
        category: editItemCategory.trim() || 'General Items',
        description: editItemDesc.trim() || 'Fresh stock ready for fast local delivery.',
        imageUrl: editItemImage,
        available: editItemAvailable,
      });
      setEditingItemId(null);
    } finally {
      setSavingEditItem(false);
    }
  };

  const handleLocateStoreGps = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setRestLocationError('GPS is unavailable on this browser. Please tap your store spot on the map.');
      return;
    }
    setLocatingStoreGps(true);
    setRestLocationError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRestLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setRestLocationPinned(true);
        setLocatingStoreGps(false);
      },
      () => {
        setLocatingStoreGps(false);
        setRestLocationError('Could not detect GPS automatically. Tap or drag the pin on the map to attach your store location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleBizIdUpload = async (
    side: 'front' | 'back',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestKycError('');
    if (side === 'front') setUploadingBizIdFront(true);
    else setUploadingBizIdBack(true);
    try {
      const url = await uploadKycIdImage(file, 'business-kyc', side);
      if (side === 'front') setRestOwnerIdFront(url);
      else setRestOwnerIdBack(url);
    } catch (err) {
      setRestKycError(
        err instanceof Error ? err.message : `Could not process ID ${side} photo. Try another image.`
      );
    } finally {
      if (side === 'front') setUploadingBizIdFront(false);
      else setUploadingBizIdBack(false);
      e.target.value = '';
    }
  };

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restName.trim() || !restAddress.trim()) return;
    const cleanPayoutTitle = restPayoutAccountTitle.trim();
    const cleanPayoutNumber = restPayoutAccountNumber.trim();
    const cleanBankName = restPayoutBankName.trim();
    if (restPayoutMethod === 'BANK' && cleanBankName.length < 2) {
      setRestPayoutError('Please enter your bank name (e.g., Meezan Bank, HBL, UBL, Allied Bank).');
      return;
    }
    if (cleanPayoutTitle.length < 2 || cleanPayoutNumber.length < 6) {
      setRestPayoutError('Please attach your payout account title and bank / JazzCash / EasyPaisa account number to receive order settlements.');
      return;
    }
    const cleanOwnerCnic = restOwnerCnic.trim();
    const ownerCnicDigits = cleanOwnerCnic.replace(/\D/g, '');
    if (ownerCnicDigits.length < 11 || cleanOwnerCnic.length > 25) {
      setRestKycError('Please enter a valid Business Owner CNIC / National ID number (e.g., 31203-1234567-1).');
      return;
    }
    if (!restOwnerIdFront || !restOwnerIdBack) {
      setRestKycError('Please attach clear photos of BOTH the Front and Back of the Business Owner CNIC / ID card.');
      return;
    }
    if (!restLocationPinned) {
      setRestLocationError('Please attach your exact store GPS location on the map before submitting registration.');
      return;
    }
    const cityObj = PAKISTAN_CITIES.find((c) => c.name === restCity) || PAKISTAN_CITIES[0];
    setSavingRest(true);
    setRestLocationError('');
    setRestPayoutError('');
    setRestKycError('');
    try {
      const cleanedPhone = restOwnerPhone.trim();
      const cleanedEmail = restOwnerEmail.trim().toLowerCase();
      await onAddRestaurant({
        name: restName.trim(),
        urduName: restUrdu.trim() || undefined,
        businessType: restBusinessType,
        cuisine: restCuisine.trim() || restBusinessType,
        city: cityObj.name,
        address: restAddress.trim(),
        ...(cleanedEmail.includes('@') ? { ownerEmail: cleanedEmail } : {}),
        ...(cleanedPhone.length > 6 ? { ownerPhone: cleanedPhone } : {}),
        ownerCnic: cleanOwnerCnic,
        ownerIdFrontPhoto: restOwnerIdFront,
        ownerIdBackPhoto: restOwnerIdBack,
        payoutAccountMethod: restPayoutMethod,
        ...(restPayoutMethod === 'BANK' && cleanBankName ? { payoutBankName: cleanBankName } : {}),
        payoutAccountTitle: cleanPayoutTitle,
        payoutAccountNumber: cleanPayoutNumber,
        lat: Number(restLocation.lat.toFixed(6)),
        lng: Number(restLocation.lng.toFixed(6)),
        coverImage: restCoverImage,
        deliveryTimeMin: 25,
        deliveryFeePkr: 80,
        minOrderPkr: 300,
        ...(isValidTimeHHMM(restBizOpen) ? { businessOpenTime: restBizOpen } : {}),
        ...(isValidTimeHHMM(restBizClose) ? { businessCloseTime: restBizClose } : {}),
        ...(isValidTimeHHMM(restDelOpen) ? { deliveryOpenTime: restDelOpen } : {}),
        ...(isValidTimeHHMM(restDelClose) ? { deliveryCloseTime: restDelClose } : {}),
      });
      setRestName('');
      setRestUrdu('');
      setRestAddress('');
      setRestOwnerEmail('');
      setRestOwnerPhone('+92 300 ');
      setRestOwnerCnic('');
      setRestOwnerIdFront('');
      setRestOwnerIdBack('');
      setRestKycError('');
      setRestPayoutMethod('BANK');
      setRestPayoutBankName('');
      setRestPayoutAccountTitle('');
      setRestPayoutAccountNumber('');
      setRestPayoutError('');
      setRestBizOpen('09:00');
      setRestBizClose('23:00');
      setRestDelOpen('10:00');
      setRestDelClose('22:30');
      setRestLocation(cityObj.center);
      setRestLocationPinned(false);
      setRestLocationError('');
      setShowNewRestaurantForm(false);
    } finally {
      setSavingRest(false);
    }
  };

  const handleSaveBusinessSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusiness || !onUpdateBusinessDetails) return;
    setSavingSchedule(true);
    try {
      await onUpdateBusinessDetails(selectedBusiness.id, {
        ...(schedBusinessType.trim().length >= 2
          ? { businessType: schedBusinessType.trim().slice(0, 60) }
          : {}),
        isOpen: schedIsOpen,
        ...(isValidTimeHHMM(schedBizOpen) ? { businessOpenTime: schedBizOpen } : {}),
        ...(isValidTimeHHMM(schedBizClose) ? { businessCloseTime: schedBizClose } : {}),
        ...(isValidTimeHHMM(schedDelOpen) ? { deliveryOpenTime: schedDelOpen } : {}),
        ...(isValidTimeHHMM(schedDelClose) ? { deliveryCloseTime: schedDelClose } : {}),
        payoutAccountMethod: schedPayoutMethod,
        ...(schedPayoutMethod === 'BANK' && schedPayoutBankName.trim()
          ? { payoutBankName: schedPayoutBankName.trim() }
          : {}),
        ...(schedPayoutAccountTitle.trim()
          ? { payoutAccountTitle: schedPayoutAccountTitle.trim() }
          : {}),
        ...(schedPayoutAccountNumber.trim()
          ? { payoutAccountNumber: schedPayoutAccountNumber.trim() }
          : {}),
      });
    } finally {
      setSavingSchedule(false);
    }
  };

  return (
    <div className="space-y-6 pb-28">
      <div className="space-y-6">
        {/* Clean Minimal Store Top Header — Main Focus: Store Name, Today's Orders & Today's Income */}
        <div className="bg-[#081734] border border-[#d4af37]/35 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#fde68a]">
                <span className="font-bold text-yellow-300">
                  {selectedBusiness?.name || 'Store Owner Portal'}
                </span>
                {selectedBusiness?.businessLoginId && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-yellow-200">
                      ID {selectedBusiness.businessLoginId}
                    </span>
                  </>
                )}
                {isStaffSession && activeStoreStaff && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-yellow-300">
                      Staff: {activeStoreStaff.name}
                    </span>
                  </>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                {portalTab === 'orders'
                  ? "Today's Orders & Income"
                  : portalTab === 'catalog'
                    ? 'Menu & Products'
                    : portalTab === 'staff'
                      ? 'Store Staff (Max 1 Staff)'
                      : portalTab === 'settings'
                        ? 'Store Settings, Timings & Policy'
                        : portalTab === 'reports'
                          ? 'Sales & Order Reports'
                          : portalTab === 'settlements'
                            ? 'Past Daily Settlements'
                            : 'Promote & Ads'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!lockedBusinessId && restaurants.length > 1 && (
                <select
                  value={selectedRestaurantId}
                  onChange={(e) => handleBusinessSelectChange(e.target.value)}
                  className="px-3 py-2 text-xs font-bold rounded-xl border border-[#d4af37]/40 bg-[#040d21] text-yellow-300 focus:outline-none focus:border-yellow-400"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.city})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  soundMuted
                    ? 'bg-[#040d21] text-[#fde68a]/70 border-[#d4af37]/25'
                    : 'bg-yellow-400/15 text-yellow-300 border-[#d4af37]/45'
                }`}
              >
                {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{soundMuted ? 'Alert Muted' : 'Alert On'}</span>
              </button>
              {portalTab !== 'orders' && (
                <button
                  type="button"
                  onClick={() => setPortalTab('orders')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 text-xs font-extrabold cursor-pointer"
                >
                  <ChefHat className="w-4 h-4" />
                  <span>Back to Today&apos;s Orders</span>
                </button>
              )}
            </div>
          </div>

          {/* PRIMARY HIGHLIGHT STRIP: TODAY'S ORDERS, TODAY'S INCOME & STORE WALLET */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-[#040d21] border border-[#d4af37]/40">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#fde68a]">Today&apos;s Net Income</p>
                <TrendingUp className="w-4 h-4 text-yellow-400" />
              </div>
              {staffPerms.canViewTodayIncome ? (
                <>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-black text-yellow-300 tabular-nums">
                    {formatPkr(todayIncomeSummary.autoNetPayoutPkr)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#fde68a]/80 tabular-nums">
                    Delivered: {formatPkr(todayIncomeSummary.grossSubtotalPkr)} · Today Orders Value:{' '}
                    {formatPkr(todayGrossOrderValuePkr)}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-xs font-bold text-[#fde68a]/75">
                  Hidden by Store Owner permission
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#040d21] border border-emerald-400/40">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-emerald-300">Store Wallet (Pending)</p>
                <Wallet className="w-4 h-4 text-emerald-300" />
              </div>
              {staffPerms.canViewPayouts ? (
                <>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-black text-emerald-300 tabular-nums">
                    {formatPkr(storeWalletPendingBalancePkr)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#fde68a]/80 tabular-nums">
                    Paid Total: {formatPkr(totalPaidByAdminPkr)} ·{' '}
                    {selectedBusiness?.payoutAccountMethod || 'BANK'}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-xs font-bold text-[#fde68a]/75">
                  Hidden by Store Owner permission
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#040d21] border border-[#d4af37]/30">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#fde68a]">Today&apos;s Orders</p>
                <Receipt className="w-4 h-4 text-yellow-400" />
              </div>
              <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-black text-white tabular-nums">
                {todayStoreOrders.length}
              </p>
              <p className="mt-1 text-[11px] text-[#fde68a]/80 tabular-nums">
                {todayDeliveredOrders.length} Delivered · {activeOrders.length} Live Now
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#040d21] border border-[#d4af37]/30">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#fde68a]">Live Incoming Queue</p>
                <BellRing className="w-4 h-4 text-yellow-400" />
              </div>
              <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-black text-yellow-300 tabular-nums">
                {activeOrders.length}
              </p>
              <p className="mt-1 text-[11px] text-[#fde68a]/80">
                {activeOrders.filter((o) => o.status === 'placed').length} waiting for your response
              </p>
            </div>
          </div>
        </div>

        {/* Dedicated Tab: Store Wallet, Day-Closing Report & Past Daily Settlement Reports */}
        {portalTab === 'settlements' && staffPerms.canViewPayouts && (
          <div className="space-y-5">
            {selectedBusiness && todayClosingReportSummary && (
              <section className="p-5 sm:p-6 bg-[#081734] border border-[#d4af37]/40 rounded-2xl space-y-4 shadow-xl no-print">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-yellow-300 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4" />
                      Store Owner Wallet &amp; Daily Closing Report
                    </p>
                    <h2 className="text-lg font-extrabold text-white mt-0.5">
                      Pending Payable Balance: {formatPkr(storeWalletPendingBalancePkr)}
                    </h2>
                    <p className="text-xs text-[#fde68a]/85 mt-1">
                      Registered Payout: {selectedBusiness.payoutAccountMethod || 'BANK'}
                      {selectedBusiness.payoutBankName ? ` (${selectedBusiness.payoutBankName})` : ''} ·{' '}
                      {selectedBusiness.payoutAccountTitle || selectedBusiness.name} ·{' '}
                      <span className="font-mono text-white">
                        {selectedBusiness.payoutAccountNumber || 'Update in Settings'}
                      </span>
                    </p>
                    <p className="text-[11px] text-emerald-300 font-bold mt-1">
                      Delivery Closing Time: {selectedBusiness.deliveryCloseTime || '22:30'} PKT ·
                      Auto WhatsApp Report to {selectedBusiness.ownerPhone || 'Owner Mobile'}
                      {selectedBusiness.lastClosingReportSentAt
                        ? ` · Last sent: ${new Date(selectedBusiness.lastClosingReportSentAt).toLocaleString('en-PK')}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildWhatsAppUrl(
                        selectedBusiness.ownerPhone || appSettings?.whatsappNumber,
                        todayClosingWhatsAppText
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-400 text-zinc-950 text-xs font-extrabold hover:brightness-105"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Open Today&apos;s Closing Report on WhatsApp
                    </a>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#040d21] border border-[#d4af37]/25">
                    <p className="text-[11px] font-bold text-[#fde68a]/80">Today&apos;s Orders</p>
                    <p className="text-lg font-mono font-black text-white mt-0.5">
                      {todayClosingReportSummary.totalOrdersCount}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#040d21] border border-[#d4af37]/25">
                    <p className="text-[11px] font-bold text-[#fde68a]/80">Today Gross Sales</p>
                    <p className="text-lg font-mono font-black text-yellow-300 mt-0.5">
                      {formatPkr(todayClosingReportSummary.grossSubtotalPkr)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#040d21] border border-rose-500/30">
                    <p className="text-[11px] font-bold text-rose-300">
                      Platform Fee ({activeFeePercent}%)
                    </p>
                    <p className="text-lg font-mono font-black text-rose-300 mt-0.5">
                      -{formatPkr(todayClosingReportSummary.platformFeeCutPkr)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#040d21] border border-emerald-400/35">
                    <p className="text-[11px] font-bold text-emerald-300">Today Net Payable</p>
                    <p className="text-lg font-mono font-black text-emerald-300 mt-0.5">
                      {formatPkr(todayClosingReportSummary.netPayablePkr)}
                    </p>
                  </div>
                </div>
              </section>
            )}

            <BusinessSettlementHistoryPanel
              records={storeSettlementHistory}
              storeName={selectedBusiness?.name}
            />
          </div>
        )}

        {/* Dedicated Tab: Business Owner Advertising Studio */}
        {portalTab === 'advertising' &&
          !isStaffSession &&
          selectedBusiness &&
          onCreateAdCampaign &&
          onCancelPendingAdCampaign && (
            <BusinessAdvertisingPanel
              restaurant={selectedBusiness}
              menuItems={selectedMenu}
              campaigns={storeAdCampaigns}
              appSettings={appSettings}
              pendingPayoutBalancePkr={reportSummary.netPayablePkr}
              onCreateCampaign={onCreateAdCampaign}
              onCancelPendingCampaign={onCancelPendingAdCampaign}
            />
          )}

        {/* Dedicated Tab: Store Owner 1-Staff Member & Permissions */}
        {portalTab === 'staff' && !isStaffSession && allowStoreStaffFeature && selectedBusiness && (
          <section className="p-5 sm:p-6 bg-[#081734] border border-[#d4af37]/35 rounded-2xl space-y-5 shadow-xl no-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-400/15 border border-[#d4af37]/40 text-yellow-300 flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-white">
                    Store Staff Account (Maximum 1 Staff Member)
                  </h2>
                  <p className="text-xs text-[#fde68a]/85">
                    Add 1 trusted staff member for {selectedBusiness.name} and choose exactly what they can access.
                  </p>
                </div>
              </div>
              {selectedBusiness.storeStaff && (
                <button
                  type="button"
                  disabled={savingStaff}
                  onClick={handleRemoveStoreStaff}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#040d21] border border-yellow-400/40 text-xs font-bold text-yellow-300 hover:bg-yellow-400/15 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Staff
                </button>
              )}
            </div>

            <form onSubmit={handleSaveStoreStaff} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#fde68a] mb-1">
                    Staff Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="e.g., Bilal Ahmed"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#040d21] text-white rounded-xl border border-[#d4af37]/35 focus:outline-none focus:border-yellow-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#fde68a] mb-1">
                    Staff Login Email *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={120}
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="staff@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#040d21] text-white rounded-xl border border-[#d4af37]/35 focus:outline-none focus:border-yellow-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#fde68a] mb-1">
                    Staff Mobile Number
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={staffPhone}
                    onChange={(e) => setStaffPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full px-3.5 py-2.5 text-sm font-mono font-semibold bg-[#040d21] text-white rounded-xl border border-[#d4af37]/35 focus:outline-none focus:border-yellow-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#fde68a] mb-1">
                    Staff Login ID (Used in Business Portal Login) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    value={staffLoginId}
                    onChange={(e) => setStaffLoginId(e.target.value.toUpperCase())}
                    placeholder="BSTF-101"
                    className="w-full px-3.5 py-2.5 text-sm font-mono font-bold uppercase bg-[#040d21] text-yellow-300 rounded-xl border border-[#d4af37]/45 focus:outline-none focus:border-yellow-400"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#040d21] border border-[#d4af37]/30 cursor-pointer">
                <input
                  type="checkbox"
                  checked={staffActive}
                  onChange={(e) => setStaffActive(e.target.checked)}
                  className="accent-yellow-400 w-4 h-4"
                />
                <span className="text-xs font-bold text-white">
                  Staff Login Active (uncheck to temporarily block this staff member without deleting)
                </span>
              </label>

              <div className="space-y-2.5">
                <p className="text-xs font-extrabold text-yellow-300">
                  Grant Store Permissions to This Staff Member
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        key: 'canManageOrders',
                        label: 'Accept, Reject & Prepare Live Orders',
                      },
                      {
                        key: 'canVerifyRiderHandover',
                        label: 'Check Rider HSP Card & Hand Off Orders',
                      },
                      {
                        key: 'canManageMenu',
                        label: 'Add / Edit Products & Stock Availability',
                      },
                      {
                        key: 'canViewTodayIncome',
                        label: "View Today's Income & Order Amounts",
                      },
                      {
                        key: 'canManageStoreSettings',
                        label: 'Edit Store Open/Close & Timings',
                      },
                      {
                        key: 'canViewPayouts',
                        label: 'View Sales Reports & Daily Settlements',
                      },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 p-3 rounded-xl bg-[#040d21] border border-[#d4af37]/25 hover:border-yellow-400/50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={staffPermsDraft[item.key]}
                        onChange={(e) =>
                          setStaffPermsDraft((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="accent-yellow-400 w-4 h-4 shrink-0"
                      />
                      <span className="text-xs font-semibold text-white">{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {staffError && (
                <p className="text-xs font-bold text-yellow-200 bg-yellow-400/15 border border-yellow-400/40 rounded-xl px-3 py-2">
                  {staffError}
                </p>
              )}
              {staffNotice && (
                <p className="text-xs font-bold text-yellow-300 bg-yellow-400/15 border border-[#d4af37]/45 rounded-xl px-3 py-2">
                  {staffNotice}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingStaff}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingStaff
                    ? 'Saving Staff...'
                    : selectedBusiness.storeStaff
                      ? 'Update Staff & Permissions'
                      : 'Add Store Staff Member'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Store Policy Compliance Strip (Inside Settings View so Top Stays Ultra-Clean) */}
        {portalTab === 'settings' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#081734] border border-[#d4af37]/30 shadow-lg space-y-3 no-print">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-yellow-400 shrink-0" />
                <h2 className="text-xs sm:text-sm font-extrabold text-white">
                  Store Owner Policy Compliance (English &amp; اردو)
                </h2>
              </div>
              {onOpenPolicy && (
                <button
                  type="button"
                  onClick={onOpenPolicy}
                  className="text-xs font-extrabold text-yellow-300 hover:text-yellow-200 underline underline-offset-2 cursor-pointer"
                >
                  Read Full Policy (EN / اردو)
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="px-3.5 py-2.5 rounded-xl bg-[#040d21] border border-[#d4af37]/25 flex items-center justify-between gap-2">
                <span className="text-[#fde68a] font-semibold">Response SLA</span>
                <span className="font-mono font-extrabold text-yellow-300 tabular-nums">
                  Within {policy.businessResponseSlaMinutes} min
                </span>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-[#040d21] border border-[#d4af37]/25 flex items-center justify-between gap-2">
                <span className="text-[#fde68a] font-semibold">This Month Cancellations</span>
                <span className="font-mono font-extrabold text-yellow-300 tabular-nums">
                  {monthlyBusinessCancellations} / {policy.businessMaxMonthlyCancellations}
                </span>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-[#040d21] border border-[#d4af37]/25 flex items-center justify-between gap-2">
                <span className="text-[#fde68a] font-semibold">Post-Accept Penalty</span>
                <span className="font-mono font-extrabold text-yellow-300 tabular-nums">
                  {policy.businessCancelPenaltyPkr > 0
                    ? `${formatPkr(policy.businessCancelPenaltyPkr)} / order`
                    : 'Admin Warning'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Selected Business Approval Banner */}
        {selectedBusiness?.approvalStatus === 'pending' && (
          <div className="p-4 rounded-2xl bg-amber-950/70 border border-amber-500/40 text-amber-200 flex items-center gap-3 text-xs sm:text-sm font-semibold no-print">
            <Clock className="w-5 h-5 text-yellow-400 shrink-0" />
            <div>
              <strong className="text-yellow-300">{selectedBusiness.name}</strong> is pending{' '}
              <strong>HSP Admin Office permission</strong>. Once approved, the HSP Admin Office will grant your Business Login ID and customers will see your store live.
            </div>
          </div>
        )}
        {selectedBusiness?.approvalStatus === 'rejected' && (
          <div className="p-4 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-200 flex items-center gap-3 text-xs sm:text-sm font-semibold no-print">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              Registration for <strong>{selectedBusiness.name}</strong> was not approved by the HSP Admin Office. Please contact HSP delivery support or submit updated details.
            </div>
          </div>
        )}

        {/* Add New Business / Store Form */}
        {showNewRestaurantForm && (
          <form
            onSubmit={handleCreateRestaurant}
            className="p-6 bg-[#0E0E14] border border-amber-500/35 rounded-2xl space-y-4 shadow-xl no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-white">
                Register New Business or Store in {restCity}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold border ${
                  isAdmin
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-amber-500/15 text-yellow-300 border-amber-500/35'
                }`}
              >
                {isAdmin ? 'HSP Admin Office · Instant Approval' : 'Requires HSP Admin Office Permission & Login ID'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <EditableCategoryInput
                  label="Business Category"
                  value={restBusinessType}
                  onChange={(nextType) => {
                    setRestBusinessType(nextType as BusinessType);
                    if (DEFAULT_COVER_BY_TYPE[nextType as BusinessType]) {
                      setRestCoverImage(DEFAULT_COVER_BY_TYPE[nextType as BusinessType]);
                    }
                    setRestCuisine(
                      nextType === 'Restaurant'
                        ? 'Desi Karahi, BBQ & Fast Food'
                        : nextType === 'Grocery & Superstore'
                          ? 'Groceries, Rice, Oil & Fresh Produce'
                          : nextType === 'Pharmacy & Medical'
                            ? 'Medicines, First Aid & Wellness'
                            : nextType === 'Bakery & Sweets'
                              ? 'Cakes, Mithai & Fresh Pastries'
                              : nextType === 'Electronics & Mobile'
                                ? 'Phones, Chargers, Audio & Tech'
                                : nextType === 'Fashion & Boutique'
                                  ? 'Clothing, Footwear & Accessories'
                                  : nextType.trim() || 'Daily Essentials & General Goods'
                    );
                  }}
                  suggestions={availableCategories}
                  placeholder="Pick or type store category"
                  required
                  compact
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                  Business / Store Name
                </label>
                <input
                  type="text"
                  required
                  value={restName}
                  onChange={(e) => setRestName(e.target.value)}
                  placeholder="e.g., Hasilpur Mega Mart"
                  className="w-full px-3.5 py-2.5 text-sm font-semibold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                  Urdu Name (Optional)
                </label>
                <input
                  type="text"
                  value={restUrdu}
                  onChange={(e) => setRestUrdu(e.target.value)}
                  placeholder="حاصل پور میگا مارٹ"
                  className="w-full px-3.5 py-2.5 text-sm font-urdu font-bold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1.5">
                  Select Your City
                </label>
                <select
                  value={restCity}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    setRestCity(nextCity);
                    const matched = PAKISTAN_CITIES.find((c) => c.name === nextCity);
                    if (matched) {
                      setRestLocation(matched.center);
                      setRestLocationPinned(false);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 text-sm font-bold bg-zinc-900 text-white rounded-xl border border-amber-500/45 focus:outline-none focus:border-amber-400"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}{c.comingSoon ? ' (Coming Soon)' : ' (Live)'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                  Specialty / Tags
                </label>
                <input
                  type="text"
                  required
                  value={restCuisine}
                  onChange={(e) => setRestCuisine(e.target.value)}
                  placeholder="e.g., Medicines & Baby Care"
                  className="w-full px-3.5 py-2.5 text-sm font-semibold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-bold text-yellow-300 hover:bg-amber-500/25 cursor-pointer transition-colors">
                <ImagePlus className="w-4 h-4 text-yellow-400" />
                {uploadingCover ? 'Saving Store Photo...' : 'Upload Store Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverImageFile}
                  className="hidden"
                />
              </label>
              <input
                type="email"
                required
                value={restOwnerEmail}
                onChange={(e) => setRestOwnerEmail(e.target.value)}
                placeholder="Business Owner Email ID"
                className="px-3.5 py-2.5 text-sm font-semibold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
              <input
                type="tel"
                value={restOwnerPhone}
                onChange={(e) => setRestOwnerPhone(e.target.value)}
                placeholder="Owner Phone / WhatsApp (+92 300 ...)"
                className="px-3.5 py-2.5 text-sm font-mono-tabular font-semibold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
              <input
                type="text"
                required
                value={restAddress}
                onChange={(e) => setRestAddress(e.target.value)}
                placeholder="Full street address (e.g., Main Baldia Road, Hasilpur)"
                className="px-3.5 py-2.5 text-sm font-semibold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="p-4 rounded-xl bg-zinc-900/90 border border-amber-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-yellow-300 flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    Business &amp; Delivery Opening / Closing Timings
                  </p>
                  <p className="text-[11px] font-medium text-zinc-400">
                    Set separate shop opening/closing times and delivery service hours so customers know when you are open.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRestDelOpen(restBizOpen);
                    setRestDelClose(restBizClose);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-amber-500/40 text-[11px] font-extrabold text-amber-300 hover:bg-amber-500 hover:text-zinc-950 transition-colors"
                >
                  Same Delivery Hours as Business
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                    Business Opening Time
                  </label>
                  <input
                    type="time"
                    value={restBizOpen}
                    onChange={(e) => setRestBizOpen(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                    Business Closing Time
                  </label>
                  <input
                    type="time"
                    value={restBizClose}
                    onChange={(e) => setRestBizClose(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-amber-300 mb-1">
                    Delivery Opening Time
                  </label>
                  <input
                    type="time"
                    value={restDelOpen}
                    onChange={(e) => setRestDelOpen(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-yellow-300 rounded-xl border border-amber-500/40 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-amber-300 mb-1">
                    Delivery Closing Time
                  </label>
                  <input
                    type="time"
                    value={restDelClose}
                    onChange={(e) => setRestDelClose(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-yellow-300 rounded-xl border border-amber-500/40 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </div>

            {/* Mandatory Business Owner Bank / Wallet Receiving Account for Payouts */}
            <div className="p-4 rounded-xl bg-zinc-900/90 border border-emerald-500/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-400" />
                    Bank / Receiving Payout Account Details (Required for Receiving Payments)
                  </p>
                  <p className="text-[11px] font-medium text-zinc-400">
                    Attach your Bank IBAN, JazzCash, or EasyPaisa account where HSP delivery Admin will transfer your End-of-Day order payouts.
                  </p>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35">
                  Mandatory
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                    Payout Account Type *
                  </label>
                  <select
                    required
                    value={restPayoutMethod}
                    onChange={(e) => {
                      setRestPayoutMethod(e.target.value as 'BANK' | 'JAZZCASH' | 'EASYPAISA');
                      setRestPayoutError('');
                    }}
                    className="w-full px-3 py-2.5 text-xs font-bold bg-zinc-950 text-yellow-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                  >
                    <option value="BANK">Bank Account / IBAN</option>
                    <option value="JAZZCASH">JazzCash Account</option>
                    <option value="EASYPAISA">EasyPaisa Account</option>
                  </select>
                </div>
                {restPayoutMethod === 'BANK' && (
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                      Bank Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={restPayoutBankName}
                      onChange={(e) => {
                        setRestPayoutBankName(e.target.value);
                        setRestPayoutError('');
                      }}
                      placeholder="e.g., Meezan Bank / HBL / UBL"
                      className="w-full px-3 py-2.5 text-xs font-semibold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                )}
                <div className={restPayoutMethod !== 'BANK' ? 'lg:col-span-1' : ''}>
                  <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                    Account Holder Title *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={restPayoutAccountTitle}
                    onChange={(e) => {
                      setRestPayoutAccountTitle(e.target.value);
                      setRestPayoutError('');
                    }}
                    placeholder="e.g., Muhammad Bilal"
                    className="w-full px-3 py-2.5 text-xs font-semibold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className={restPayoutMethod !== 'BANK' ? 'sm:col-span-2 lg:col-span-2' : ''}>
                  <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                    {restPayoutMethod === 'BANK'
                      ? 'Bank Account # / IBAN *'
                      : `${restPayoutMethod === 'JAZZCASH' ? 'JazzCash' : 'EasyPaisa'} Mobile Account # *`}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={restPayoutAccountNumber}
                    onChange={(e) => {
                      setRestPayoutAccountNumber(e.target.value);
                      setRestPayoutError('');
                    }}
                    placeholder={
                      restPayoutMethod === 'BANK'
                        ? 'PK00 MEZN 0000 0000 0000 0000'
                        : '0300-1234567'
                    }
                    className="w-full px-3 py-2.5 text-xs font-mono-tabular font-bold bg-zinc-950 text-emerald-300 placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
              {restPayoutError && (
                <p className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {restPayoutError}
                </p>
              )}
            </div>

            {/* Required Owner Identity Verification (CNIC / ID Number + Front & Back Photos) */}
            <div className="p-4 rounded-xl bg-zinc-900/90 border border-amber-500/35 space-y-3">
              <div>
                <p className="text-xs font-extrabold text-yellow-300 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-yellow-400" />
                  Owner Identity Verification — CNIC / National ID (Required)
                </p>
                <p className="text-[11px] font-medium text-zinc-400">
                  Enter the business owner&apos;s CNIC / ID number and upload clear photos of both the Front and Back of the ID card for HSP Admin verification.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                  Business Owner CNIC / National ID Number *
                </label>
                <input
                  type="text"
                  required
                  maxLength={25}
                  value={restOwnerCnic}
                  onChange={(e) => {
                    setRestOwnerCnic(e.target.value);
                    setRestKycError('');
                  }}
                  placeholder="e.g., 31203-1234567-1"
                  className="w-full sm:max-w-sm px-3 py-2.5 text-xs font-mono-tabular font-bold bg-zinc-950 text-yellow-300 placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block p-3 rounded-xl bg-zinc-950 border border-dashed border-amber-500/45 hover:border-yellow-400 cursor-pointer transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleBizIdUpload('front', e)}
                    className="hidden"
                  />
                  {restOwnerIdFront ? (
                    <div className="space-y-2">
                      <img
                        src={restOwnerIdFront}
                        alt="Business owner ID front"
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded-lg border border-emerald-500/45"
                      />
                      <p className="text-[11px] font-extrabold text-emerald-300 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        ID Front Attached · Tap to replace
                      </p>
                    </div>
                  ) : (
                    <div className="h-28 flex flex-col items-center justify-center gap-1.5 text-center">
                      <ImagePlus className="w-5 h-5 text-amber-400" />
                      <p className="text-xs font-extrabold text-white">
                        {uploadingBizIdFront ? 'Optimizing Front Photo...' : 'Attach ID Front Photo *'}
                      </p>
                      <p className="text-[10px] font-medium text-zinc-400">
                        Front side of CNIC / National ID
                      </p>
                    </div>
                  )}
                </label>

                <label className="block p-3 rounded-xl bg-zinc-950 border border-dashed border-amber-500/45 hover:border-yellow-400 cursor-pointer transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleBizIdUpload('back', e)}
                    className="hidden"
                  />
                  {restOwnerIdBack ? (
                    <div className="space-y-2">
                      <img
                        src={restOwnerIdBack}
                        alt="Business owner ID back"
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded-lg border border-emerald-500/45"
                      />
                      <p className="text-[11px] font-extrabold text-emerald-300 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        ID Back Attached · Tap to replace
                      </p>
                    </div>
                  ) : (
                    <div className="h-28 flex flex-col items-center justify-center gap-1.5 text-center">
                      <ImagePlus className="w-5 h-5 text-amber-400" />
                      <p className="text-xs font-extrabold text-white">
                        {uploadingBizIdBack ? 'Optimizing Back Photo...' : 'Attach ID Back Photo *'}
                      </p>
                      <p className="text-[10px] font-medium text-zinc-400">
                        Back side of CNIC / National ID
                      </p>
                    </div>
                  )}
                </label>
              </div>

              {restKycError && (
                <p className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {restKycError}
                </p>
              )}
            </div>

            {/* Required Store GPS Location Attachment */}
            <div className="p-4 rounded-xl bg-zinc-900/90 border border-amber-500/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-yellow-300 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-yellow-400" />
                    Attach Store Live GPS Location (Required for Riders)
                  </p>
                  <p className="text-[11px] font-medium text-zinc-400">
                    Tap your exact shop location on the map or use your device GPS so riders can navigate straight to your store.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={locatingStoreGps}
                    onClick={handleLocateStoreGps}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-[11px] font-extrabold text-yellow-300 hover:bg-amber-500/25 inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    {locatingStoreGps ? 'Detecting GPS...' : 'Use My Store GPS'}
                  </button>
                  {!restLocationPinned && (
                    <button
                      type="button"
                      onClick={() => {
                        setRestLocationPinned(true);
                        setRestLocationError('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-[11px] font-bold text-zinc-200 hover:border-emerald-400 hover:text-emerald-300"
                    >
                      Confirm Pin Here
                    </button>
                  )}
                </div>
              </div>

              <PinPickerMap
                center={
                  (PAKISTAN_CITIES.find((c) => c.name === restCity) || PAKISTAN_CITIES[0]).center
                }
                pinnedLocation={restLocation}
                onPinChange={(nextPin: LatLng) => {
                  setRestLocation(nextPin);
                  setRestLocationPinned(true);
                  setRestLocationError('');
                }}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular font-bold text-zinc-300">
                  Pinned GPS: {restLocation.lat.toFixed(5)}, {restLocation.lng.toFixed(5)}
                </span>
                {restLocationPinned ? (
                  <span className="inline-flex items-center gap-1 font-extrabold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Store Location Attached
                  </span>
                ) : (
                  <span className="font-bold text-amber-300">
                    Required: Tap map or press Use My Store GPS to attach location
                  </span>
                )}
              </div>

              {restLocationError && (
                <p className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {restLocationError}
                </p>
              )}
            </div>

            {/* Business Owner Policy Agreement */}
            <div className="p-3.5 rounded-xl bg-zinc-950 border border-amber-500/30 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-start gap-2.5 text-xs font-bold text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={agreedBusinessPolicy}
                    onChange={(e) => setAgreedBusinessPolicy(e.target.checked)}
                    className="accent-yellow-400 w-4 h-4 mt-0.5 shrink-0"
                  />
                  <span>
                    I agree to HSP delivery&apos;s Business Owner Order &amp; Cancellation Policy
                    (respond within {policy.businessResponseSlaMinutes} min, mandatory rejection
                    reason, max {policy.businessMaxMonthlyCancellations} cancellations/month
                    {policy.businessCancelPenaltyPkr > 0
                      ? `, ${formatPkr(policy.businessCancelPenaltyPkr)} penalty for unjustified post-acceptance cancellations`
                      : ''}
                    ).
                  </span>
                </label>
                {onOpenPolicy && (
                  <button
                    type="button"
                    onClick={onOpenPolicy}
                    className="text-[11px] font-extrabold text-yellow-400 hover:underline shrink-0"
                  >
                    Read Policy
                  </button>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingRest || !agreedBusinessPolicy}
                className="px-6 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 disabled:opacity-50 transition-all shrink-0"
              >
                {savingRest ? 'Submitting...' : isAdmin ? 'Publish Business' : 'Submit for Owner Approval'}
              </button>
            </div>
            {!isAdmin && (
              <p className="text-xs font-semibold text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2">
                Note: New business registrations require HSP Admin Office approval &amp; Login ID assignment before going live.
              </p>
            )}
          </form>
        )}

        {/* Business Profile (Auto-Save Store Photo & Category) + Opening / Closing Timings */}
        {portalTab === 'settings' && staffPerms.canManageStoreSettings && selectedBusiness && onUpdateBusinessDetails && (
          <form
            onSubmit={handleSaveBusinessSchedule}
            className="p-5 sm:p-6 bg-[#0E0E14] border border-amber-500/30 rounded-2xl space-y-4 shadow-xl no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                  <Clock className="w-5 h-5 text-yellow-400" />
                  Store Profile, Category &amp; Timings — {selectedBusiness.name}
                </h2>
                <p className="text-xs font-semibold text-zinc-400 mt-0.5">
                  Store photo and category changes save automatically to Firebase. Set timings and payout account below.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const status = getStoreScheduleStatus({
                    isOpen: schedIsOpen,
                    businessOpenTime: schedBizOpen,
                    businessCloseTime: schedBizClose,
                    deliveryOpenTime: schedDelOpen,
                    deliveryCloseTime: schedDelClose,
                  });
                  return (
                    <>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                          status.isBusinessOpenNow
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                        }`}
                      >
                        Shop: {status.isBusinessOpenNow ? 'Open Now' : 'Closed'}
                        {status.businessRange ? ` · ${status.businessRange}` : ''}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                          status.isDeliveryOpenNow
                            ? 'bg-amber-500/15 text-yellow-300 border-amber-500/35'
                            : 'bg-zinc-900 text-zinc-400 border-zinc-700'
                        }`}
                      >
                        Delivery: {status.isDeliveryOpenNow ? 'Active' : 'Closed'}
                        {status.deliveryRange ? ` · ${status.deliveryRange}` : ''}
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Auto-Saving Store Cover Photo & Editable Store Category */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 rounded-xl bg-zinc-900/75 border border-zinc-800">
              <div className="flex items-center gap-3.5">
                <div className="w-20 h-16 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0">
                  <FoodImage src={selectedBusiness.coverImage} alt={selectedBusiness.name} />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-white">Store Cover Photo</p>
                    {storeCoverSaved && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        Saved automatically
                      </span>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-yellow-300 hover:bg-amber-500/25 cursor-pointer transition-colors">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {uploadingStoreCover ? 'Saving WebP Photo...' : 'Upload & Auto-Save Store Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAutoSaveStoreCover}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <EditableCategoryInput
                  label="Store Category (Pick or Type Custom · Auto-Saves)"
                  value={schedBusinessType}
                  onChange={setSchedBusinessType}
                  suggestions={availableCategories}
                  placeholder="Pick suggestion or type custom store category..."
                  onCommit={handleAutoSaveStoreCategory}
                  saving={savingStoreCategory}
                  savedLabel={storeCategorySaved ? 'Saved automatically' : undefined}
                  compact
                />
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                  Business Opening Time
                </label>
                <input
                  type="time"
                  required
                  value={schedBizOpen}
                  onChange={(e) => setSchedBizOpen(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                  Business Closing Time
                </label>
                <input
                  type="time"
                  required
                  value={schedBizClose}
                  onChange={(e) => setSchedBizClose(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-white rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1.5">
                  Delivery Opening Time
                </label>
                <input
                  type="time"
                  required
                  value={schedDelOpen}
                  onChange={(e) => setSchedDelOpen(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-amber-500/40 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1.5">
                  Delivery Closing Time
                </label>
                <input
                  type="time"
                  required
                  value={schedDelClose}
                  onChange={(e) => setSchedDelClose(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-amber-500/40 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {/* Receiving Bank / Wallet Account for Order Payouts */}
            <div className="p-4 rounded-xl bg-zinc-900/70 border border-emerald-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                  Receiving Bank / Wallet Account (For Admin Payout Transfers)
                </p>
                {selectedBusiness.payoutAccountNumber ? (
                  <span className="text-[11px] font-mono-tabular font-bold text-emerald-300">
                    Attached: {selectedBusiness.payoutAccountMethod || 'BANK'} ·{' '}
                    {selectedBusiness.payoutAccountNumber}
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-amber-300">
                    Add your account to receive settlements
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={schedPayoutMethod}
                  onChange={(e) =>
                    setSchedPayoutMethod(e.target.value as 'BANK' | 'JAZZCASH' | 'EASYPAISA')
                  }
                  className="px-3 py-2 text-xs font-bold bg-zinc-950 text-yellow-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                >
                  <option value="BANK">Bank Account / IBAN</option>
                  <option value="JAZZCASH">JazzCash</option>
                  <option value="EASYPAISA">EasyPaisa</option>
                </select>
                {schedPayoutMethod === 'BANK' && (
                  <input
                    type="text"
                    maxLength={100}
                    value={schedPayoutBankName}
                    onChange={(e) => setSchedPayoutBankName(e.target.value)}
                    placeholder="Bank Name (e.g., Meezan Bank)"
                    className="px-3 py-2 text-xs font-semibold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                  />
                )}
                <input
                  type="text"
                  maxLength={120}
                  value={schedPayoutAccountTitle}
                  onChange={(e) => setSchedPayoutAccountTitle(e.target.value)}
                  placeholder="Account Title"
                  className="px-3 py-2 text-xs font-semibold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={schedPayoutAccountNumber}
                  onChange={(e) => setSchedPayoutAccountNumber(e.target.value)}
                  placeholder={
                    schedPayoutMethod === 'BANK' ? 'Account # / IBAN' : '03XX-XXXXXXX'
                  }
                  className={`px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-emerald-300 placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-emerald-400 ${
                    schedPayoutMethod !== 'BANK' ? 'lg:col-span-2' : ''
                  }`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={schedIsOpen}
                    onChange={(e) => setSchedIsOpen(e.target.checked)}
                    className="accent-yellow-400 w-4 h-4"
                  />
                  Accepting Orders (Uncheck to Temporarily Close Store)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setSchedDelOpen(schedBizOpen);
                    setSchedDelClose(schedBizClose);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-amber-300 hover:border-amber-400 transition-colors"
                >
                  Copy Business Hours to Delivery
                </button>
              </div>
              <div className="flex items-center gap-3">
                {formatTimeRange(schedBizOpen, schedBizClose) && (
                  <span className="hidden sm:inline text-xs font-mono-tabular font-semibold text-zinc-400">
                    Shop {formatTimeRange(schedBizOpen, schedBizClose)}
                  </span>
                )}
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 transition-all shadow-lg shadow-amber-500/20"
                >
                  <Save className="w-4 h-4" />
                  {savingSchedule ? 'Saving...' : 'Save Timings & Payout Account'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Clean Dedicated Orders Queue (Primary Default View) */}
        {portalTab === 'orders' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-yellow-400" />
                Live Incoming &amp; Active Orders ({activeOrders.length})
              </h2>
              {businessBellCountdown !== null && (
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-yellow-300 font-mono-tabular">
                  <BellRing className="w-3.5 h-3.5 text-yellow-400 animate-bounce" />
                  Bell in {businessBellCountdown}s
                </span>
              )}
            </div>

            {activeOrders.length === 0 ? (
              <div className="p-8 bg-[#081734] border border-[#d4af37]/25 rounded-2xl text-center text-sm font-semibold text-[#fde68a]">
                No active store orders right now. New customer orders ring every 15s until you accept or reject.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {activeOrders.map((ord) => {
                  const isAwaitingResponse = ord.status === 'placed';
                  const isRejectFormOpen = rejectingOrderId === ord.id;
                  const isBusy = processingOrderId === ord.id;

                  return (
                    <div
                      key={ord.id}
                      className={`p-5 bg-[#0E0E14] rounded-2xl space-y-3 shadow-xl transition-colors border ${
                        isAwaitingResponse
                          ? 'border-yellow-400/70 shadow-amber-500/10'
                          : 'border-zinc-800 hover:border-amber-500/35'
                      }`}
                    >
                      {isAwaitingResponse && (
                        <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-yellow-300 flex items-center gap-1.5">
                            <BellRing className="w-3.5 h-3.5 text-yellow-400 animate-bounce" />
                            New Order · Ringing every 15s until response
                          </span>
                          {businessBellCountdown !== null && (
                            <span className="font-mono-tabular font-bold text-amber-200">
                              {businessBellCountdown}s
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 truncate">
                          <span className="font-mono-tabular font-extrabold text-sm text-yellow-400">
                            {ord.orderCode}
                          </span>
                          <span className="mx-1.5 text-zinc-600">·</span>
                          <span className="text-xs font-bold text-zinc-300">{ord.restaurantName}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-extrabold text-amber-300 capitalize">
                            {ord.status.replace(/_/g, ' ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => handlePrintSlip(ord)}
                            title="Print order slip"
                            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-yellow-300 hover:border-amber-400 transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <ul className="text-xs font-semibold text-zinc-300 space-y-1.5 border-y border-zinc-800 py-2.5">
                        {ord.items.map((item, i) => (
                          <li key={i} className="flex justify-between gap-2">
                            <span>
                              {item.quantity}× {item.name}
                            </span>
                            <span className="font-mono-tabular font-bold text-white">
                              {formatPkr(item.pricePkr * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="flex items-center justify-between text-xs font-semibold text-zinc-400 gap-2">
                        <span>
                          {ord.customerName} · {ord.paymentMethod}
                          {ord.paymentRef ? ` · Ref ${ord.paymentRef}` : ''}
                        </span>
                        <span className="font-mono-tabular font-extrabold text-sm text-yellow-400 shrink-0">
                          {formatPkr(ord.totalPkr)}
                        </span>
                      </div>

                      {ord.paymentProofImage && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs">
                          <span className="font-bold text-emerald-300 inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            Customer Payment Proof Attached
                          </span>
                          <button
                            type="button"
                            onClick={() => setProofPreviewOrder(ord)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-emerald-500/40 text-[11px] font-extrabold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Screenshot
                          </button>
                        </div>
                      )}

                      {/* Step 3 / Step 4: Mandatory HSP Rider ID Card Handover Verification */}
                      {!isAwaitingResponse && (
                        ord.riderId && ord.riderName ? (() => {
                          const matchedRider = riders.find((r) => r.id === ord.riderId);
                          const riderPhoto = ord.riderPhoto || matchedRider?.selfiePhoto;
                          const riderLoginId = ord.riderLoginId || matchedRider?.loginId || 'Pending ID';
                          const isVerified = Boolean(ord.riderCardVerifiedByBusiness);
                          const isVerifying = verifyingCardOrderId === ord.id;
                          return (
                            <div className="p-3.5 rounded-xl bg-[#040d21] border border-[#d4af37]/45 space-y-3 text-xs">
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-yellow-400/70 bg-[#0b204a] shrink-0 flex items-center justify-center">
                                    {riderPhoto ? (
                                      <img
                                        src={riderPhoto}
                                        alt={`${ord.riderName} photo`}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <User className="w-6 h-6 text-yellow-300/80" />
                                    )}
                                  </div>
                                  <div className="min-w-0 space-y-0.5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-yellow-300">
                                      Check HSP Rider Card Before Handover
                                    </p>
                                    <p className="text-sm font-extrabold text-white truncate">
                                      {ord.riderName}
                                    </p>
                                    <p className="font-mono text-[11px] text-[#fde68a] tabular-nums">
                                      HSP App ID: <strong className="text-yellow-300">{riderLoginId}</strong> · Order{' '}
                                      <strong className="text-white">#{ord.orderCode}</strong>
                                    </p>
                                    {ord.riderPhone && (
                                      <p className="font-mono text-[11px] text-white/85 tabular-nums">
                                        {ord.riderPhone}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {ord.riderPhone && (
                                  <a
                                    href={`tel:${ord.riderPhone.replace(/\s+/g, '')}`}
                                    className="p-2 rounded-lg bg-yellow-400/15 border border-[#d4af37]/40 text-yellow-300 hover:bg-yellow-400 hover:text-zinc-950 transition-colors shrink-0"
                                    aria-label="Call assigned rider"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>

                              {/* Mandatory Rider Card Verification Checkbox / Button */}
                              {(ord.status === 'confirmed' || ord.status === 'preparing') && (
                                isVerified ? (
                                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-yellow-400/15 border border-yellow-400/50 text-yellow-200 font-bold">
                                    <span className="inline-flex items-center gap-1.5">
                                      <ShieldCheck className="w-4 h-4 text-yellow-300 shrink-0" />
                                      HSP Rider Card Checked (Photo, App ID &amp; Order # Verified)
                                    </span>
                                    {ord.riderCardVerifiedByName && (
                                      <span className="text-[10px] text-[#fde68a] shrink-0">
                                        by {ord.riderCardVerifiedByName}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={
                                      isVerifying ||
                                      !onVerifyRiderCardForOrder ||
                                      !staffPerms.canVerifyRiderHandover
                                    }
                                    onClick={async () => {
                                      if (!onVerifyRiderCardForOrder) return;
                                      setVerifyingCardOrderId(ord.id);
                                      try {
                                        const verifier =
                                          isStaffSession && activeStoreStaff
                                            ? `${activeStoreStaff.name} (Staff)`
                                            : selectedBusiness?.name || 'Store Owner';
                                        await onVerifyRiderCardForOrder(ord.id, verifier);
                                      } finally {
                                        setVerifyingCardOrderId(null);
                                      }
                                    }}
                                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/60 text-yellow-200 font-extrabold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                                  >
                                    <ShieldCheck className="w-4 h-4 text-yellow-300 shrink-0" />
                                    {isVerifying
                                      ? 'Confirming Rider Card Check...'
                                      : !staffPerms.canVerifyRiderHandover
                                        ? 'Rider Card Check Requires Permission'
                                        : "Mark Rider's HSP Card Checked (ID, Photo & Order # Matched)"}
                                  </button>
                                )
                              )}
                            </div>
                          );
                        })() : (
                          <div className="px-3 py-2 rounded-xl bg-[#040d21] border border-[#d4af37]/30 text-xs font-semibold text-yellow-300 flex items-center gap-1.5">
                            <BellRing className="w-3.5 h-3.5 shrink-0" />
                            Notifying all available riders every 15s until accepted...
                          </div>
                        )
                      )}

                      {/* Step 2: Mandatory Rejection Reason Panel (Presets + Custom Written Text) */}
                      {isAwaitingResponse && isRejectFormOpen && (
                        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/40 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-extrabold text-rose-300">
                              Select or Write Rejection Reason (Sent to Customer)
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingOrderId(null);
                                setRejectionReasonText('');
                                setRejectionError('');
                              }}
                              className="text-zinc-400 hover:text-white p-1"
                              aria-label="Cancel reject"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <p className="text-[11px] font-semibold text-amber-200 bg-zinc-950/80 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                            Partner Policy: Rejection counts toward your monthly allowance ({monthlyBusinessCancellations}/{policy.businessMaxMonthlyCancellations} used). Update stock offline if an item is unavailable.
                          </p>

                          <div className="flex flex-wrap gap-1.5">
                            {QUICK_REJECTION_REASONS.map((preset) => {
                              const selected = rejectionReasonText === preset;
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => {
                                    setRejectionReasonText(preset);
                                    setRejectionError('');
                                  }}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                                    selected
                                      ? 'bg-rose-500 text-white border-rose-300'
                                      : 'bg-zinc-900 text-zinc-200 border-zinc-700 hover:border-rose-400'
                                  }`}
                                >
                                  {preset}
                                </button>
                              );
                            })}
                          </div>

                          <textarea
                            rows={2}
                            maxLength={280}
                            value={rejectionReasonText}
                            onChange={(e) => {
                              setRejectionReasonText(e.target.value);
                              setRejectionError('');
                            }}
                            placeholder="Write exact reason for customer (required)..."
                            className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-zinc-950 border border-zinc-700 text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-400"
                          />

                          {rejectionError && (
                            <p className="text-[11px] font-bold text-rose-300">{rejectionError}</p>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                const clean = rejectionReasonText.trim();
                                if (clean.length < 3) {
                                  setRejectionError('Please select or write a reason (at least 3 characters).');
                                  return;
                                }
                                setProcessingOrderId(ord.id);
                                try {
                                  await onRejectOrderByBusiness(ord.id, clean);
                                  setRejectingOrderId(null);
                                  setRejectionReasonText('');
                                  setRejectionError('');
                                } finally {
                                  setProcessingOrderId(null);
                                }
                              }}
                              className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold disabled:opacity-50 transition-colors"
                            >
                              {isBusy ? 'Sending Reason...' : 'Confirm Reject & Send to Customer'}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {isAwaitingResponse && !isRejectFormOpen && staffPerms.canManageOrders && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setProcessingOrderId(ord.id);
                                try {
                                  await onAcceptOrderByBusiness(ord.id);
                                } finally {
                                  setProcessingOrderId(null);
                                }
                              }}
                              className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-50 transition-all cursor-pointer"
                            >
                              {isBusy ? 'Accepting...' : 'Accept & Alert Riders'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingOrderId(ord.id);
                                setRejectionReasonText('');
                                setRejectionError('');
                              }}
                              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-[#040d21] border border-yellow-400/45 text-yellow-200 text-xs font-extrabold hover:bg-yellow-400/20 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {ord.status === 'confirmed' && staffPerms.canManageOrders && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord.id, 'preparing')}
                            className="flex-1 min-h-[42px] py-2.5 px-3 rounded-xl bg-[#040d21] border border-[#d4af37]/45 text-yellow-300 text-xs font-extrabold hover:bg-yellow-400/15 transition-colors cursor-pointer"
                          >
                            Start Preparing
                          </button>
                        )}
                        {(ord.status === 'confirmed' || ord.status === 'preparing') && ord.riderId && (
                          <button
                            type="button"
                            disabled={
                              !staffPerms.canVerifyRiderHandover ||
                              (requireRiderCardCheck && !ord.riderCardVerifiedByBusiness)
                            }
                            onClick={() => onUpdateOrderStatus(ord.id, 'picked_up')}
                            className="flex-1 min-h-[42px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                            title={
                              requireRiderCardCheck && !ord.riderCardVerifiedByBusiness
                                ? "Check and mark the Rider's HSP Card verified before handing over the order"
                                : 'Hand off order to verified HSP Rider'
                            }
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {requireRiderCardCheck && !ord.riderCardVerifiedByBusiness
                              ? 'Check Rider Card First to Hand Off'
                              : 'Hand Off to Rider (Picked Up)'}
                          </button>
                        )}
                        {(ord.status === 'confirmed' || ord.status === 'preparing') &&
                          staffPerms.canManageOrders &&
                          emergencyCancelOrderId !== ord.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setEmergencyCancelOrderId(ord.id);
                                setEmergencyReasonText(BUSINESS_EMERGENCY_CANCEL_REASONS[0]);
                                setEmergencyAckChecked(false);
                                setEmergencyError('');
                              }}
                              className="min-h-[42px] py-2 px-3 rounded-xl bg-[#040d21] border border-[#d4af37]/30 text-[#fde68a] text-xs font-bold hover:border-yellow-400 transition-colors cursor-pointer"
                            >
                              Emergency Cancel
                            </button>
                          )}
                      </div>

                      {/* Emergency Post-Acceptance Cancellation Panel (Strictly Before Pickup) */}
                      {(ord.status === 'confirmed' || ord.status === 'preparing') &&
                        emergencyCancelOrderId === ord.id && (
                          <div className="p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/45 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-extrabold text-rose-300 flex items-center gap-1.5">
                                <ShieldAlert className="w-4 h-4 shrink-0" />
                                Emergency Post-Acceptance Cancel (Before Pickup Only)
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setEmergencyCancelOrderId(null);
                                  setEmergencyError('');
                                }}
                                className="text-zinc-400 hover:text-white p-1"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-[11px] font-semibold text-amber-200 leading-relaxed">
                              Policy Warning: Cancelling an already-accepted order notifies the
                              customer &amp; rider immediately and may incur a partner penalty of{' '}
                              <span className="font-mono-tabular font-extrabold text-white">
                                {formatPkr(policy.businessCancelPenaltyPkr)}
                              </span>{' '}
                              under Business Owner Policy ({monthlyBusinessCancellations}/
                              {policy.businessMaxMonthlyCancellations} monthly allowance used).
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {BUSINESS_EMERGENCY_CANCEL_REASONS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => {
                                    setEmergencyReasonText(preset);
                                    setEmergencyError('');
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                    emergencyReasonText === preset
                                      ? 'bg-rose-500 text-white border-rose-300'
                                      : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-rose-400'
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              maxLength={280}
                              value={emergencyReasonText}
                              onChange={(e) => {
                                setEmergencyReasonText(e.target.value);
                                setEmergencyError('');
                              }}
                              placeholder="Write emergency cancellation reason..."
                              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-zinc-950 border border-zinc-700 text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-400"
                            />
                            <label className="flex items-start gap-2 text-[11px] font-semibold text-zinc-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={emergencyAckChecked}
                                onChange={(e) => {
                                  setEmergencyAckChecked(e.target.checked);
                                  setEmergencyError('');
                                }}
                                className="accent-rose-500 w-3.5 h-3.5 mt-0.5 shrink-0"
                              />
                              <span>
                                I understand this post-acceptance cancellation is logged under
                                HSP&apos;s Business Owner Policy.
                              </span>
                            </label>
                            {emergencyError && (
                              <p className="text-[11px] font-bold text-rose-300">{emergencyError}</p>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                const clean = emergencyReasonText.trim();
                                if (clean.length < 3) {
                                  setEmergencyError('Please enter a valid cancellation reason.');
                                  return;
                                }
                                if (!emergencyAckChecked) {
                                  setEmergencyError('Please acknowledge the Business Owner Cancellation Policy.');
                                  return;
                                }
                                setProcessingOrderId(ord.id);
                                try {
                                  await onRejectOrderByBusiness(ord.id, clean);
                                  setEmergencyCancelOrderId(null);
                                  setEmergencyReasonText('');
                                  setEmergencyAckChecked(false);
                                } finally {
                                  setProcessingOrderId(null);
                                }
                              }}
                              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold disabled:opacity-50"
                            >
                              {isBusy ? 'Cancelling Order...' : 'Confirm Emergency Cancellation'}
                            </button>
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Dedicated Extra Option View: Product Catalog & Menu Manager */}
        {portalTab === 'catalog' && staffPerms.canManageMenu && (
          <section className="space-y-5">
            <div className="p-6 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-5 shadow-xl no-print">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-white">
                    Add Product / Item &amp; Upload Photo
                  </h2>
                  <p className="text-xs font-semibold text-zinc-400 mt-0.5">
                    Upload any product for {selectedBusiness?.name || 'your selected business'} ({selectedBusinessType})
                  </p>
                </div>
                {!lockedBusinessId ? (
                  <select
                    value={selectedRestaurantId}
                    onChange={(e) => handleBusinessSelectChange(e.target.value)}
                    className="px-3.5 py-2 text-xs font-bold rounded-xl border border-amber-500/35 bg-zinc-900 text-yellow-300 focus:outline-none focus:border-amber-400"
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.businessType || 'Restaurant'} · {r.city}
                        {r.approvalStatus === 'pending'
                          ? ' · Pending Approval'
                          : r.approvalStatus === 'rejected'
                            ? ' · Rejected'
                            : ''}
                        )
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-extrabold text-yellow-300">
                    {selectedBusiness?.name}
                  </span>
                )}
              </div>

              <form onSubmit={handleCreateDish} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                      Product / Dish Name
                    </label>
                    <input
                      type="text"
                      required
                      value={dishName}
                      onChange={(e) => setDishName(e.target.value)}
                      placeholder="e.g., Super Basmati 5kg / Panadol Pack / Chocolate Cake"
                      className="w-full px-3.5 py-2.5 text-sm font-semibold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                      Offer / Sale Price (PKR)
                    </label>
                    <input
                      type="number"
                      required
                      min={10}
                      max={100000}
                      value={dishPrice}
                      onChange={(e) => setDishPrice(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-emerald-300 mb-1.5 flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      Compare-at Price (Optional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={200000}
                      value={dishComparePrice}
                      onChange={(e) => setDishComparePrice(e.target.value)}
                      placeholder="Original Rs."
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular font-bold bg-zinc-900 text-zinc-200 placeholder:text-zinc-500 rounded-xl border border-emerald-500/35 focus:outline-none focus:border-emerald-400"
                    />
                    {Number(dishComparePrice) > Number(dishPrice) && Number(dishPrice) > 0 && (
                      <p className="text-[10px] font-mono-tabular font-extrabold text-emerald-400 mt-1">
                        Customer sees{' '}
                        {Math.round(
                          ((Number(dishComparePrice) - Number(dishPrice)) /
                            Number(dishComparePrice)) *
                            100
                        )}
                        % OFF (Save {formatPkr(Number(dishComparePrice) - Number(dishPrice))})
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <EditableCategoryInput
                      label="Product Category (Pick or Type Custom)"
                      value={dishCategory}
                      onChange={setDishCategory}
                      suggestions={productCategorySuggestions}
                      placeholder="Type any category or pick below..."
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                      Product Description
                    </label>
                    <input
                      type="text"
                      value={dishDesc}
                      onChange={(e) => setDishDesc(e.target.value)}
                      placeholder="Weight, brand, pack size, flavor, or product specifications"
                      className="w-full px-3.5 py-2.5 text-sm font-semibold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {/* 4 Manual Product Varieties with Price (Optional) */}
                <div className="p-4 rounded-xl bg-zinc-900/90 border border-amber-500/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-yellow-300">
                        Product Varieties &amp; Sizes (Up to 4 Manual Options with Price)
                      </p>
                      <p className="text-[11px] font-medium text-zinc-400">
                        Optional: add up to 4 sizes/packs (e.g., Half / Full / 1 kg / 5 kg). Customers will see all varieties with prices and pick one for their cart.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {dishVarieties.map((slot, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2 rounded-xl bg-zinc-950 border border-zinc-800"
                      >
                        <span className="text-[10px] font-mono-tabular font-extrabold text-amber-400 px-1.5 shrink-0">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={slot.label}
                          onChange={(e) =>
                            setDishVarieties((prev) =>
                              prev.map((v, i) => (i === idx ? { ...v, label: e.target.value } : v))
                            )
                          }
                          placeholder={`Variety ${idx + 1} (e.g., Small / 1 kg)`}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-semibold bg-zinc-900 text-white placeholder:text-zinc-500 rounded-lg border border-zinc-700 focus:outline-none focus:border-amber-400"
                        />
                        <input
                          type="number"
                          min={10}
                          max={100000}
                          value={slot.pricePkr}
                          onChange={(e) =>
                            setDishVarieties((prev) =>
                              prev.map((v, i) =>
                                i === idx ? { ...v, pricePkr: e.target.value } : v
                              )
                            )
                          }
                          placeholder="Rs."
                          className="w-24 px-2.5 py-1.5 text-xs font-mono-tabular font-extrabold bg-zinc-900 text-yellow-300 placeholder:text-zinc-500 rounded-lg border border-amber-500/35 focus:outline-none focus:border-yellow-400"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* High-Quality Product Photo Upload / Studio Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
                  <div className="sm:col-span-4 aspect-[4/3] rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800">
                    <FoodImage src={dishImage} alt={dishName || 'Product preview'} />
                  </div>
                  <div className="sm:col-span-8 space-y-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-bold text-yellow-300 hover:bg-amber-500/25 cursor-pointer transition-colors">
                      <ImagePlus className="w-4 h-4 text-yellow-400" />
                      {uploadingImg ? 'Saving Product Photo...' : 'Upload Product Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFile}
                        className="hidden"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_GALLERY.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setDishImage(preset.url)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                            dishImage === preset.url
                              ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 border-yellow-300'
                              : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-amber-400'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingDish}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-sm font-extrabold hover:brightness-105 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  {savingDish ? 'Publishing Product...' : 'Publish Product to Store'}
                </button>
              </form>
            </div>

            {/* Current Business Product Catalog List */}
            <div className="bg-[#0E0E14] border border-zinc-800 rounded-2xl p-5 space-y-3 shadow-xl print-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-white">
                    Active Store Products ({selectedMenu.length})
                  </h3>
                  {selectedBusiness?.approvalStatus === 'pending' && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-[11px] font-bold text-amber-300">
                      Pending Approval
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={handleDownloadCatalogCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:border-amber-400 hover:text-yellow-300 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Catalog CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openPrintJob({
                        title: `HSP-Catalog-${selectedBusiness?.name.replace(/\s+/g, '-') || 'Store'}`,
                        subtitle: `${selectedBusiness?.name || 'Store'} · Product Price List (${selectedMenu.length} items)`,
                        category: 'report',
                        defaultSize: 'a4',
                        content: (
                          <PrintableStoreCatalog
                            business={selectedBusiness}
                            items={selectedMenu}
                          />
                        ),
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:border-amber-400 hover:text-yellow-300 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Catalog
                  </button>
                </div>
              </div>
              <div className="divide-y divide-zinc-800">
                {selectedMenu.map((item) => {
                  const isEditing = editingItemId === item.id;
                  return (
                    <div key={item.id} className="py-3.5 space-y-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 bg-zinc-900 border border-zinc-800">
                          <FoodImage src={item.imageUrl} alt={item.name} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-white truncate">{item.name}</p>
                            {!item.available && (
                              <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-bold text-rose-300">
                                Out of Stock
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-zinc-400 truncate">
                            {item.category} · {item.description}
                          </p>
                          {item.varieties && item.varieties.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {item.varieties.map((v) => (
                                <span
                                  key={v.id}
                                  className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[10px] font-bold text-yellow-300 font-mono-tabular"
                                >
                                  {v.label}: {formatPkr(v.pricePkr)}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono-tabular text-sm font-extrabold text-yellow-400 block">
                            {formatPkr(item.pricePkr)}
                          </span>
                          {typeof item.compareAtPricePkr === 'number' &&
                            item.compareAtPricePkr > item.pricePkr && (
                              <span className="font-mono-tabular text-[10px] font-bold text-emerald-400 block">
                                <span className="line-through text-zinc-500 mr-1">
                                  {formatPkr(item.compareAtPricePkr)}
                                </span>
                                -{Math.round(((item.compareAtPricePkr - item.pricePkr) / item.compareAtPricePkr) * 100)}%
                              </span>
                            )}
                        </div>
                        <button
                          type="button"
                          disabled={togglingStockId === item.id}
                          onClick={async () => {
                            setTogglingStockId(item.id);
                            try {
                              await onUpdateMenuItem(item.id, { available: !item.available });
                            } finally {
                              setTogglingStockId(null);
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border transition-colors no-print shrink-0 ${
                            item.available
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-rose-500/15 hover:border-rose-500/35 hover:text-rose-300'
                              : 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-emerald-500/15 hover:border-emerald-500/35 hover:text-emerald-300'
                          }`}
                          title="Toggle item availability for customers"
                        >
                          {togglingStockId === item.id
                            ? '...'
                            : item.available
                              ? 'In Stock'
                              : 'Out of Stock'}
                        </button>
                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingItemId(null) : startEditingItem(item))}
                          className="p-2 rounded-lg bg-zinc-900 border border-zinc-700 text-amber-300 hover:border-yellow-400 no-print"
                          title="Edit product price & photo"
                        >
                          {isEditing ? <X className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                        </button>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={handleSaveEditedItem}
                          className="p-4 rounded-xl bg-zinc-900/90 border border-amber-500/35 space-y-3 no-print"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                            <input
                              type="text"
                              required
                              value={editItemName}
                              onChange={(e) => setEditItemName(e.target.value)}
                              placeholder="Product Name"
                              className="sm:col-span-2 px-3 py-2 text-xs font-bold bg-zinc-950 text-white rounded-lg border border-zinc-700 focus:outline-none focus:border-amber-400"
                            />
                            <input
                              type="number"
                              required
                              min={10}
                              max={100000}
                              value={editItemPrice}
                              onChange={(e) => setEditItemPrice(e.target.value)}
                              placeholder="Offer Price PKR"
                              className="px-3 py-2 text-xs font-mono-tabular font-extrabold bg-zinc-950 text-yellow-300 rounded-lg border border-amber-500/40 focus:outline-none focus:border-yellow-400"
                            />
                            <input
                              type="number"
                              min={0}
                              max={200000}
                              value={editItemComparePrice}
                              onChange={(e) => setEditItemComparePrice(e.target.value)}
                              placeholder="Compare-at Rs. (Opt)"
                              title="Original price before discount (must be higher than offer price)"
                              className="px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-emerald-300 placeholder:text-zinc-500 rounded-lg border border-emerald-500/40 focus:outline-none focus:border-emerald-400"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <EditableCategoryInput
                                value={editItemCategory}
                                onChange={setEditItemCategory}
                                suggestions={productCategorySuggestions}
                                placeholder="Pick or type custom category"
                                compact
                              />
                            </div>
                            <input
                              type="text"
                              value={editItemDesc}
                              onChange={(e) => setEditItemDesc(e.target.value)}
                              placeholder="Description"
                              className="sm:col-span-2 px-3 py-2 text-xs font-semibold bg-zinc-950 text-white rounded-lg border border-zinc-700 focus:outline-none focus:border-amber-400 self-start"
                            />
                          </div>

                          <div className="p-3 rounded-lg bg-zinc-950/90 border border-zinc-800 space-y-2">
                            <p className="text-[11px] font-extrabold text-yellow-300">
                              4 Manual Variety Options &amp; Prices (Leave blank if none)
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {editItemVarieties.map((slot, idx) => (
                                <div key={idx} className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-mono-tabular text-amber-400 w-5">
                                    #{idx + 1}
                                  </span>
                                  <input
                                    type="text"
                                    value={slot.label}
                                    onChange={(e) =>
                                      setEditItemVarieties((prev) =>
                                        prev.map((v, i) =>
                                          i === idx ? { ...v, label: e.target.value } : v
                                        )
                                      )
                                    }
                                    placeholder={`Variety ${idx + 1}`}
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-lg border border-zinc-700"
                                  />
                                  <input
                                    type="number"
                                    min={10}
                                    max={100000}
                                    value={slot.pricePkr}
                                    onChange={(e) =>
                                      setEditItemVarieties((prev) =>
                                        prev.map((v, i) =>
                                          i === idx ? { ...v, pricePkr: e.target.value } : v
                                        )
                                      )
                                    }
                                    placeholder="Rs."
                                    className="w-20 px-2 py-1.5 text-xs font-mono-tabular font-bold bg-zinc-900 text-yellow-300 rounded-lg border border-amber-500/35"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div className="w-16 h-12 rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0">
                              <FoodImage src={editItemImage} alt={editItemName} />
                            </div>
                            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs font-bold text-yellow-300 hover:bg-amber-500/25 cursor-pointer">
                              <ImagePlus className="w-3.5 h-3.5" />
                              {uploadingEditImg ? 'Saving WebP...' : 'Upload & Auto-Save Photo'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleEditItemImageFile}
                                className="hidden"
                              />
                            </label>
                            {editPhotoSaved && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-300">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Photo Saved
                              </span>
                            )}
                            <div className="flex flex-wrap gap-1 flex-1">
                              {PRESET_GALLERY.slice(0, 4).map((p) => (
                                <button
                                  key={p.label}
                                  type="button"
                                  onClick={async () => {
                                    setEditItemImage(p.url);
                                    if (editingItemId) {
                                      await onUpdateMenuItem(editingItemId, { imageUrl: p.url });
                                      setEditPhotoSaved(true);
                                      window.setTimeout(() => setEditPhotoSaved(false), 3200);
                                    }
                                  }}
                                  className={`px-2 py-1 rounded text-[10px] font-bold border ${
                                    editItemImage === p.url
                                      ? 'bg-yellow-400 text-zinc-950 border-yellow-300'
                                      : 'bg-zinc-950 text-zinc-300 border-zinc-700'
                                  }`}
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>
                            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editItemAvailable}
                                onChange={(e) => setEditItemAvailable(e.target.checked)}
                                className="accent-yellow-400 w-4 h-4"
                              />
                              In Stock
                            </label>
                            <button
                              type="submit"
                              disabled={savingEditItem}
                              className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                            >
                              <Save className="w-3.5 h-3.5" />
                              {savingEditItem ? 'Saving...' : 'Save Changes'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Dedicated Extra Option View: Business Sale Orders & Daily / Monthly Reports */}
        {portalTab === 'reports' && staffPerms.canViewPayouts && (
        <section className="bg-[#0E0E14] border border-amber-500/30 rounded-2xl overflow-hidden shadow-xl no-print">
          <div className="p-5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-white">
                  {selectedBusiness?.name || 'Business'} — Sale Orders &amp; {reportMode === 'daily' ? 'Daily' : reportMode === 'monthly' ? 'Monthly' : 'All-Time'} Report ({reportSummary.count})
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border ${
                    reportSummary.payoutStatus === 'paid'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-amber-500/15 text-yellow-300 border-amber-500/35'
                  }`}
                >
                  Payout: {reportSummary.payoutStatus}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono-tabular font-extrabold bg-rose-500/15 text-rose-300 border border-rose-500/35">
                  Platform Fee: {activeFeePercent}% / delivered order
                </span>
              </div>
              <p className="text-xs font-semibold text-zinc-400 mt-0.5">
                End-of-day &amp; monthly report of delivered orders showing item subtotal, {activeFeePercent}% platform fee deduction, and exact net payout.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadBusinessReportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:border-amber-400 hover:text-yellow-300 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                {reportMode === 'daily' ? 'Daily CSV' : reportMode === 'monthly' ? 'Monthly CSV' : 'Export CSV'}
              </button>
              <button
                type="button"
                onClick={handlePrintBusinessDailyReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 transition-all"
              >
                <Printer className="w-3.5 h-3.5" />
                Print {reportMode === 'daily' ? 'Daily' : reportMode === 'monthly' ? 'Monthly' : 'Full'} Report
              </button>
            </div>
          </div>

          <div className="p-4 border-b border-zinc-800 bg-zinc-900/50 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
              {(
                [
                  { id: 'daily', label: 'Daily Report' },
                  { id: 'monthly', label: 'Monthly Report' },
                  { id: 'all', label: 'All Dates' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setReportMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                    reportMode === m.id
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950'
                      : 'text-zinc-300 hover:text-yellow-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
              <button
                type="button"
                onClick={() => setReportDeliveredOnly(true)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                  reportDeliveredOnly
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Delivered Only ({reportSummary.count})
              </button>
              <button
                type="button"
                onClick={() => setReportDeliveredOnly(false)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                  !reportDeliveredOnly
                    ? 'bg-zinc-800 text-yellow-300'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                All Orders ({businessPeriodOrders.length})
              </button>
            </div>

            {reportMode === 'daily' && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-400" />
                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-white rounded-xl border border-zinc-700"
                />
              </div>
            )}

            {reportMode === 'monthly' && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-400" />
                <input
                  type="month"
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                  className="px-3 py-2 text-xs font-mono-tabular font-bold bg-zinc-950 text-white rounded-xl border border-zinc-700"
                />
              </div>
            )}

            <div className="relative flex-1 min-w-[210px]">
              <Search className="w-4 h-4 text-yellow-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Search order code, customer name, or item..."
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 p-4 border-b border-zinc-800">
            <div className="p-3 rounded-xl bg-zinc-900/80 border border-emerald-500/30">
              <p className="text-[11px] font-bold text-zinc-400">Delivered Orders</p>
              <p className="text-lg font-extrabold font-mono-tabular text-emerald-400">
                {reportSummary.count}
              </p>
              <p className="text-[10px] font-semibold text-zinc-500">
                {reportSummary.inProgressCount > 0
                  ? `+${reportSummary.inProgressCount} in progress (excluded)`
                  : 'Delivered orders only'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <p className="text-[11px] font-bold text-zinc-400">Gross Item Sales</p>
              <p className="text-lg font-extrabold font-mono-tabular text-white">
                {formatPkr(reportSummary.subtotalPkr)}
              </p>
              <p className="text-[10px] font-mono-tabular font-semibold text-zinc-500">
                Onl {formatPkr(reportSummary.onlinePkr)} · COD {formatPkr(reportSummary.codPkr)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35">
              <p className="text-[11px] font-bold text-rose-300">
                Platform Fee Deducted ({activeFeePercent}%)
              </p>
              <p className="text-lg font-extrabold font-mono-tabular text-rose-300">
                -{formatPkr(reportSummary.commissionPkr)}
              </p>
              <p className="text-[10px] font-semibold text-zinc-400">
                Auto-deducted at end of day
              </p>
            </div>
            <div className="p-3 rounded-xl bg-zinc-900/80 border border-amber-500/40">
              <p className="text-[11px] font-bold text-amber-300">Net Payable to Business</p>
              <p className="text-lg font-extrabold font-mono-tabular text-yellow-400">
                {formatPkr(reportSummary.netPayablePkr)}
              </p>
              <p className="text-[10px] font-semibold text-zinc-400">
                {reportSummary.adChargesPkr > 0
                  ? `Includes -${formatPkr(reportSummary.adChargesPkr)} ad deduction`
                  : 'After platform fee deduction'}
              </p>
            </div>
            <div
              className={`p-3 rounded-xl border col-span-2 lg:col-span-1 ${
                reportSummary.amountPaidPkr > 0
                  ? 'bg-emerald-500/12 border-emerald-400/50'
                  : 'bg-zinc-900/80 border-zinc-800'
              }`}
            >
              <p className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                <Banknote className="w-3.5 h-3.5 text-emerald-400" />
                Amount Settled by Admin
              </p>
              <p
                className={`text-lg font-extrabold font-mono-tabular ${
                  reportSummary.amountPaidPkr > 0 ? 'text-emerald-300' : 'text-zinc-300'
                }`}
              >
                {formatPkr(reportSummary.amountPaidPkr)}
              </p>
              <p className="text-[10px] font-semibold text-zinc-400 truncate">
                {reportSummary.amountPaidPkr > 0
                  ? `${reportSummary.payoutMethod}${reportSummary.paymentRef ? ` · Ref ${reportSummary.paymentRef}` : ''}${reportSummary.paidAt ? ` · ${new Date(reportSummary.paidAt).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}` : ''}`
                  : reportSummary.totalPaidAllTimePkr > 0
                    ? `Pending · Total Settled: ${formatPkr(reportSummary.totalPaidAllTimePkr)}`
                    : 'Awaiting end-of-day settlement'}
              </p>
            </div>
          </div>

          {/* Paid Settlements Received from HSP Admin */}
          {storePaidPayouts.length > 0 && (
            <div className="px-4 py-3 border-b border-zinc-800 bg-emerald-500/5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Admin Payments Received ({storePaidPayouts.length}{' '}
                  {storePaidPayouts.length === 1 ? 'settlement' : 'settlements'})
                </p>
                <span className="text-xs font-mono-tabular font-extrabold text-emerald-300">
                  Total Paid by Admin: {formatPkr(totalPaidByAdminPkr)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {storePaidPayouts.slice(0, 6).map((pay) => (
                  <div
                    key={pay.id}
                    className="px-3 py-2 rounded-xl bg-zinc-950/90 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono-tabular font-extrabold text-emerald-300">
                        Paid {formatPkr(pay.netPayablePkr)}
                      </p>
                      <p className="text-[10px] font-semibold text-zinc-400 truncate">
                        Period {pay.monthKey} · {pay.payoutMethod}
                        {pay.paymentRef ? ` · Ref ${pay.paymentRef}` : ''}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono-tabular font-bold text-emerald-400 shrink-0">
                      {pay.paidAt
                        ? new Date(pay.paidAt).toLocaleDateString('en-PK', {
                            day: 'numeric',
                            month: 'short',
                          })
                        : 'PAID'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {businessReportOrders.length === 0 ? (
            <div className="p-8 text-center text-xs font-semibold text-zinc-400">
              No {reportDeliveredOnly ? 'delivered ' : ''}orders found for {reportPeriodLabel}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-900/70 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                    <th className="py-3 px-4 font-extrabold">Sale Order</th>
                    <th className="py-3 px-4 font-extrabold">Customer</th>
                    <th className="py-3 px-4 font-extrabold">Items Sold</th>
                    <th className="py-3 px-4 font-extrabold">Payment</th>
                    <th className="py-3 px-4 font-extrabold text-right">Item Subtotal</th>
                    <th className="py-3 px-4 font-extrabold text-right">Fee ({activeFeePercent}%)</th>
                    <th className="py-3 px-4 font-extrabold text-right">Net Payout</th>
                    <th className="py-3 px-4 font-extrabold">Status</th>
                    <th className="py-3 px-4 font-extrabold text-right">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {businessReportOrders.map((ord) => {
                    const feeInfo = calculateOrderFeeBreakdown(ord, activeFeePercent);
                    return (
                      <tr key={ord.id} className="hover:bg-zinc-900/40">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono-tabular font-extrabold text-yellow-400">
                            {ord.orderCode}
                          </span>
                          <div className="text-[10px] text-zinc-500">
                            {new Date(ord.createdAt).toLocaleDateString('en-PK', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">{ord.customerName}</div>
                        </td>
                        <td className="py-3 px-4 max-w-[200px] truncate text-zinc-300">
                          {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                              ord.paymentMethod === 'COD'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {ord.paymentMethod}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-bold text-zinc-200 whitespace-nowrap">
                          {formatPkr(feeInfo.itemSubtotalPkr)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-bold text-rose-300 whitespace-nowrap">
                          {feeInfo.isEligible ? `-${formatPkr(feeInfo.feeDeductedPkr)}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-extrabold text-yellow-300 whitespace-nowrap">
                          {feeInfo.isEligible ? formatPkr(feeInfo.netBusinessPayoutPkr) : 'Pending'}
                        </td>
                        <td className="py-3 px-4 capitalize font-bold text-amber-300 whitespace-nowrap">
                          {ord.status.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handlePrintSlip(ord)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-amber-400 hover:text-yellow-300 font-bold"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print Order
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-zinc-950/90 border-t-2 border-amber-500/35 text-xs font-extrabold">
                    <td colSpan={4} className="py-3 px-4 text-zinc-300">
                      End-of-Period Delivered Totals ({reportSummary.count} delivered orders)
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-white whitespace-nowrap">
                      {formatPkr(reportSummary.subtotalPkr)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-rose-300 whitespace-nowrap">
                      -{formatPkr(reportSummary.commissionPkr)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-yellow-400 whitespace-nowrap">
                      {formatPkr(reportSummary.netPayablePkr)}
                    </td>
                    <td colSpan={2} className="py-3 px-4 text-right text-[11px] uppercase text-emerald-400">
                      {reportSummary.payoutStatus === 'paid' ? 'Settled' : 'Pending Settlement'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
        )}

        {/* ALL EXTRA STORE OWNER OPTIONS — NEATLY ORGANIZED AT BOTTOM OF THE STORE APP */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#081734] border border-[#d4af37]/35 shadow-xl space-y-3.5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-yellow-300">
                Store Options &amp; Extra Tools
              </h2>
              <p className="text-xs text-[#fde68a]/80">
                Quickly switch between Today&apos;s Orders, Menu, 1-Staff Permissions, Settings, Reports, Settlements &amp; Policies.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playOrderReceivedSound(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#040d21] border border-[#d4af37]/30 text-xs font-bold text-yellow-200 hover:border-yellow-400 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-yellow-400" />
              Test Alert Sound
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setPortalTab('orders')}
              className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                portalTab === 'orders'
                  ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 font-extrabold'
                  : 'bg-[#040d21] text-white border-[#d4af37]/25 hover:border-yellow-400/60 font-bold'
              }`}
            >
              <ChefHat className="w-4 h-4 shrink-0" />
              <span className="text-xs truncate">Today &amp; Orders ({activeOrders.length})</span>
            </button>

            {staffPerms.canManageMenu && (
              <button
                type="button"
                onClick={() => setPortalTab('catalog')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  portalTab === 'catalog'
                    ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 font-extrabold'
                    : 'bg-[#040d21] text-white border-[#d4af37]/25 hover:border-yellow-400/60 font-bold'
                }`}
              >
                <Tag className="w-4 h-4 shrink-0" />
                <span className="text-xs truncate">Menu &amp; Products ({selectedMenu.length})</span>
              </button>
            )}

            {!isStaffSession && allowStoreStaffFeature && (
              <button
                type="button"
                onClick={() => setPortalTab('staff')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  portalTab === 'staff'
                    ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 font-extrabold'
                    : 'bg-[#040d21] text-white border-[#d4af37]/25 hover:border-yellow-400/60 font-bold'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span className="text-xs truncate">
                  Store Staff ({selectedBusiness?.storeStaff ? '1/1' : '0/1'})
                </span>
              </button>
            )}

            {staffPerms.canManageStoreSettings && (
              <button
                type="button"
                onClick={() => setPortalTab('settings')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  portalTab === 'settings'
                    ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 font-extrabold'
                    : 'bg-[#040d21] text-white border-[#d4af37]/25 hover:border-yellow-400/60 font-bold'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="text-xs truncate">Store Settings &amp; Timings</span>
              </button>
            )}

            {staffPerms.canViewPayouts && (
              <button
                type="button"
                onClick={() => setPortalTab('reports')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  portalTab === 'reports'
                    ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 font-extrabold'
                    : 'bg-[#040d21] text-white border-[#d4af37]/25 hover:border-yellow-400/60 font-bold'
                }`}
              >
                <Receipt className="w-4 h-4 shrink-0" />
                <span className="text-xs truncate">Sales Reports</span>
              </button>
            )}

            {staffPerms.canViewPayouts && (
              <button
                type="button"
                onClick={() => setPortalTab('settlements')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  portalTab === 'settlements'
                    ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 font-extrabold'
                    : 'bg-[#040d21] text-white border-[#d4af37]/25 hover:border-yellow-400/60 font-bold'
                }`}
              >
                <Banknote className="w-4 h-4 shrink-0" />
                <span className="text-xs truncate">
                  Settlements ({storeSettlementHistory.length})
                </span>
              </button>
            )}

            {!isStaffSession && (
              <button
                type="button"
                onClick={() => setPortalTab('advertising')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  portalTab === 'advertising'
                    ? 'bg-gradient-to-r from-yellow-400 to-[#d4af37] text-zinc-950 border-yellow-300 font-extrabold'
                    : 'bg-[#040d21] text-white border-[#d4af37]/25 hover:border-yellow-400/60 font-bold'
                }`}
              >
                <Megaphone className="w-4 h-4 shrink-0" />
                <span className="text-xs truncate">
                  Promote &amp; Ads {storeLiveAdsCount > 0 ? `(${storeLiveAdsCount})` : ''}
                </span>
              </button>
            )}

            {onOpenPolicy && (
              <button
                type="button"
                onClick={onOpenPolicy}
                className="flex items-center gap-2.5 p-3 rounded-xl border bg-[#040d21] text-yellow-200 border-[#d4af37]/30 hover:border-yellow-400 font-bold text-left cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0 text-yellow-400" />
                <span className="text-xs truncate">Store Policy (EN / اردو)</span>
              </button>
            )}

            {!isStaffSession && canSelfRegisterBusiness && (
              <button
                type="button"
                onClick={() => setShowNewRestaurantForm((v) => !v)}
                className="flex items-center gap-2.5 p-3 rounded-xl border bg-[#040d21] text-yellow-300 border-[#d4af37]/35 hover:border-yellow-400 font-bold text-left cursor-pointer"
              >
                <Store className="w-4 h-4 shrink-0 text-yellow-400" />
                <span className="text-xs truncate">
                  {showNewRestaurantForm ? 'Close Add Store Form' : 'Register New Store'}
                </span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Customer Payment Proof Screenshot Verification Modal */}
      {proofPreviewOrder?.paymentProofImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setProofPreviewOrder(null)}
        >
          <div
            className="relative max-w-lg w-full bg-zinc-950 border border-emerald-500/45 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-2 bg-zinc-900/90">
              <div>
                <p className="text-xs font-extrabold text-emerald-300">
                  Customer Payment Proof · {proofPreviewOrder.orderCode}
                </p>
                <p className="text-[11px] font-mono-tabular text-zinc-400">
                  {proofPreviewOrder.paymentMethod} · {formatPkr(proofPreviewOrder.totalPkr)}
                  {proofPreviewOrder.paymentRef ? ` · Ref: ${proofPreviewOrder.paymentRef}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofPreviewOrder(null)}
                className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-zinc-300 hover:text-yellow-300"
                aria-label="Close payment proof"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={proofPreviewOrder.paymentProofImage}
              alt={`Payment proof for ${proofPreviewOrder.orderCode}`}
              className="w-full max-h-[75vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
