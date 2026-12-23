export type AppTab = 'order' | 'track' | 'restaurant' | 'rider' | 'dashboard';
export type UserRoleMode = 'customer' | 'rider' | 'business' | 'staff' | 'admin';
export type Language = 'en' | 'ur';
export type BusinessApprovalStatus = 'pending' | 'approved' | 'rejected';

export type PaymentMethod = 'COD' | 'JAZZCASH' | 'EASYPAISA' | 'CARD' | 'WALLET';
export type PaymentStatus = 'pending_cod' | 'paid' | 'refunded';

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'preparing'
  | 'picked_up'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface CityConfig {
  id: string;
  name: string;
  urduName: string;
  center: LatLng;
  popularAreas: string[];
  comingSoon?: boolean;
}

export type BusinessType = string;

export interface Restaurant {
  id: string;
  name: string;
  urduName?: string;
  businessType?: BusinessType;
  cuisine: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  coverImage: string;
  rating: number;
  reviewCount: number;
  deliveryTimeMin: number;
  deliveryFeePkr: number;
  minOrderPkr: number;
  isOpen: boolean;
  businessOpenTime?: string;
  businessCloseTime?: string;
  deliveryOpenTime?: string;
  deliveryCloseTime?: string;
  ownerId: string;
  ownerEmail?: string;
  ownerPhone?: string;
  ownerCnic?: string;
  ownerIdFrontPhoto?: string;
  ownerIdBackPhoto?: string;
  businessLoginId?: string;
  hasPassword?: boolean;
  passwordUpdatedAt?: string;
  approvalStatus?: BusinessApprovalStatus;
  suspendedUntil?: string;
  suspendedAt?: string;
  suspensionReason?: string;
  suspendedByEmail?: string;
  payoutAccountMethod?: 'BANK' | 'JAZZCASH' | 'EASYPAISA';
  payoutBankName?: string;
  payoutAccountTitle?: string;
  payoutAccountNumber?: string;
  freeDelivery?: boolean;
  freeDeliveryMinOrderPkr?: number;
  useCustomDeliveryRates?: boolean;
  customBaseKm?: number;
  customBaseFeePkr?: number;
  customExtraPerKmPkr?: number;
  storeStaff?: StoreStaffAccount | null;
  lastClosingReportDate?: string;
  lastClosingReportSentAt?: string;
  menuItems?: MenuItem[];
  isSeed?: boolean;
}

export interface StoreStaffPermissions {
  canManageOrders: boolean;
  canVerifyRiderHandover: boolean;
  canManageMenu: boolean;
  canViewTodayIncome: boolean;
  canManageStoreSettings: boolean;
  canViewPayouts: boolean;
}

export interface StoreStaffAccount {
  name: string;
  email: string;
  phone: string;
  loginId: string;
  active: boolean;
  hasPassword?: boolean;
  passwordUpdatedAt?: string;
  permissions: StoreStaffPermissions;
  createdAt: string;
  updatedAt?: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  updatedAt: string;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email?: string;
  phone?: string;
  customerCode?: string;
  walletBalancePkr?: number;
  city: string;
  language: Language;
  role: UserRoleMode;
  savedAddresses?: SavedAddress[];
  createdAt?: string;
  updatedAt?: string;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  customerCode: string;
  customerName: string;
  type: 'credit' | 'debit';
  amountPkr: number;
  balanceAfterPkr: number;
  reason: string;
  orderCode?: string;
  performedByName: string;
  performedByRole: 'admin' | 'accountant' | 'customer';
  createdAt: string;
}

export interface MenuItemVariety {
  id: string;
  label: string;
  pricePkr: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  pricePkr: number;
  compareAtPricePkr?: number;
  varieties?: MenuItemVariety[];
  category: string;
  imageUrl: string;
  available: boolean;
  ownerId: string;
  updatedAt?: string;
}

export interface RestaurantReview {
  id: string;
  restaurantId: string;
  authorId: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  varietyLabel?: string;
  pricePkr: number;
  quantity: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId: string;
  customerCode?: string;
  customerName: string;
  customerPhone: string;
  restaurantId: string;
  restaurantName: string;
  restaurantOwnerId?: string;
  restaurantOwnerEmail?: string;
  restaurantLat: number;
  restaurantLng: number;
  city: string;
  items: OrderItem[];
  subtotalPkr: number;
  deliveryFeePkr: number;
  tipPkr?: number;
  riderEarningPkr?: number;
  totalPkr: number;
  walletUsedPkr?: number;
  cashDueAfterWalletPkr?: number;
  cancelledRefundCreditedToWallet?: boolean;
  cancelledRefundAmountPkr?: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string;
  paymentProofImage?: string;
  status: OrderStatus;
  awaitingRiderDispatch?: boolean;
  acceptedByBusinessAt?: string;
  rejectedByBusinessAt?: string;
  rejectionReason?: string;
  cancelledBy?: 'customer' | 'business' | 'admin';
  cancelledAt?: string;
  cancellationReason?: string;
  riderAcceptedAt?: string;
  pickedUpAt?: string;
  deliveryAddress: string;
  deliveryNotes?: string;
  deliveryLat: number;
  deliveryLng: number;
  riderId?: string;
  riderName?: string;
  riderPhone?: string;
  riderEmail?: string;
  riderPhoto?: string;
  riderLoginId?: string;
  riderCnic?: string;
  riderCardVerifiedByBusiness?: boolean;
  riderCardVerifiedAt?: string;
  riderCardVerifiedByName?: string;
  riderLat?: number;
  riderLng?: number;
  etaMinutes?: number;
  distanceKm?: number;
  driverRating?: number;
  driverReview?: string;
  driverTags?: string[];
  officeSettled?: boolean;
  officeSettledAt?: string;
  orderSource?: 'app' | 'whatsapp';
  whatsappItemPhoto?: string;
  whatsappItemNote?: string;
  whatsappOrderLink?: string;
  whatsappAmountAlreadyPaid?: boolean;
  whatsappAmountAlreadyPaidAt?: string;
  hasDeliveryProof?: boolean;
  deliveryProofCapturedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryProofRecord {
  orderId: string;
  orderCode: string;
  riderId: string;
  riderName: string;
  photoDataUrl: string;
  capturedAt: string;
}

export interface SupportMessage {
  id: string;
  userId: string;
  customerCode?: string;
  senderName: string;
  senderRole: 'customer' | 'support';
  orderCode?: string;
  text: string;
  createdAt: string;
}

export interface PushNotification {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  type: 'order' | 'status' | 'payment' | 'support';
  read: boolean;
}

export type RiderVehicleType = 'motorbike' | 'car' | 'bicycle';
export type RiderStatus = 'available' | 'on_delivery' | 'offline';

export interface Rider {
  id: string;
  name: string;
  email?: string;
  phone: string;
  cnic?: string;
  selfiePhoto?: string;
  idFrontPhoto?: string;
  idBackPhoto?: string;
  approvalStatus?: BusinessApprovalStatus;
  riderPolicyAccepted?: boolean;
  riderPolicyAcceptedAt?: string;
  applicantUid?: string;
  city: string;
  vehicleType: RiderVehicleType;
  vehiclePlate: string;
  loginId?: string;
  monthlySalaryPkr?: number;
  walletBonusPkr?: number;
  status: RiderStatus;
  suspendedUntil?: string;
  suspendedAt?: string;
  suspensionReason?: string;
  suspendedByEmail?: string;
  rating: number;
  completedDeliveries: number;
  createdAt: string;
}

export interface StaffPermissions {
  canApproveBusinesses: boolean;
  canManageRiders: boolean;
  canEditRiderEarnings: boolean;
  canManageSalaries: boolean;
  canManageOrders: boolean;
  canViewAnalytics: boolean;
  canManageAccounting?: boolean;
  canManageCustomerWallets?: boolean;
  canHandleCustomerCare?: boolean;
  canHandleWhatsAppOrders?: boolean;
  canManageAppControls?: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role: 'manager' | 'staff';
  email?: string;
  phone: string;
  city: string;
  loginId: string;
  hasPassword?: boolean;
  passwordUpdatedAt?: string;
  monthlySalaryPkr: number;
  permissions: StaffPermissions;
  active: boolean;
  createdAt: string;
}

export interface SalaryPayment {
  id: string;
  targetType: 'rider' | 'staff';
  targetId: string;
  targetName: string;
  roleLabel: string;
  monthKey: string;
  baseSalaryPkr: number;
  bonusPkr: number;
  deductionPkr: number;
  netAmountPkr: number;
  status: 'pending' | 'paid';
  paidAt?: string;
  createdAt: string;
}

export interface AccessPass {
  passId: string;
  roleType: 'rider' | 'business' | 'staff' | 'store_staff';
  targetId: string;
  businessId?: string;
  label: string;
  emailHash?: string;
  active: boolean;
  suspendedUntil?: string;
  suspensionReason?: string;
  permissions?: StaffPermissions;
  storeStaffPermissions?: StoreStaffPermissions;
  passwordSalt?: string;
  passwordHash?: string;
  passwordAlgo?: string;
  passwordUpdatedAt?: string;
}

export interface CredentialHandoffPayload {
  roleLabel: string;
  accountName: string;
  email?: string;
  loginId: string;
  password: string;
  phone?: string;
  storeName?: string;
}

export interface DeliveryRates {
  customerBaseKm: number;
  customerBaseFeePkr: number;
  customerExtraPerKmPkr: number;
  riderBaseKm: number;
  riderBasePayPkr: number;
  riderExtraPerKmPkr: number;
}

export type PolicyLanguage = 'en' | 'ur' | 'both';

export interface CancellationPolicies {
  customerFreeCancelBeforeAccept: boolean;
  customerLateCancelFeePkr: number;
  customerRefundWindowHours: number;
  customerPolicyRules: string;
  customerPolicyRulesUr?: string;
  businessResponseSlaMinutes: number;
  businessMaxMonthlyCancellations: number;
  businessCancelPenaltyPkr: number;
  businessPolicyRules: string;
  businessPolicyRulesUr?: string;
  riderPolicyRules?: string;
  riderPolicyRulesUr?: string;
}

export interface AppSettings {
  whatsappNumber: string;
  welcomeTitle?: string;
  welcomeSubtitle?: string;
  deletedBusinessIds?: string[];
  businessCategories?: string[];
  customerBaseKm?: number;
  customerBaseFeePkr?: number;
  customerExtraPerKmPkr?: number;
  riderBaseKm?: number;
  riderBasePayPkr?: number;
  riderExtraPerKmPkr?: number;
  customerFreeCancelBeforeAccept?: boolean;
  customerLateCancelFeePkr?: number;
  customerRefundWindowHours?: number;
  customerPolicyRules?: string;
  customerPolicyRulesUr?: string;
  businessResponseSlaMinutes?: number;
  businessMaxMonthlyCancellations?: number;
  businessCancelPenaltyPkr?: number;
  businessPolicyRules?: string;
  businessPolicyRulesUr?: string;
  riderPolicyRules?: string;
  riderPolicyRulesUr?: string;
  playAndroidPackageName?: string;
  playSha256Fingerprint?: string;
  playDeveloperName?: string;
  playSupportEmail?: string;
  playProductionUrl?: string;
  // Full Admin App Control & Play Console Legal Settings
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  announcementEnabled?: boolean;
  announcementText?: string;
  acceptingOrders?: boolean;
  whatsappOrdersEnabled?: boolean;
  businessRegistrationEnabled?: boolean;
  codEnabled?: boolean;
  jazzCashEnabled?: boolean;
  easyPaisaEnabled?: boolean;
  cardEnabled?: boolean;
  globalMinOrderPkr?: number;
  platformCommissionPercent?: number;
  legalEntityName?: string;
  legalJurisdiction?: string;
  legalBusinessAddress?: string;
  minimumAgeYears?: number;
  termsOfServiceRules?: string;
  termsOfServiceRulesUr?: string;
  // In-App Advertising Control System & Admin Payment Accounts
  advertisingEnabled?: boolean;
  adBannerDailyRatePkr?: number;
  adTopStoreDailyRatePkr?: number;
  adProductBoostDailyRatePkr?: number;
  maxActiveBannerAds?: number;
  adPaymentJazzCashName?: string;
  adPaymentJazzCashNumber?: string;
  adPaymentEasyPaisaName?: string;
  adPaymentEasyPaisaNumber?: string;
  adPaymentBankName?: string;
  adPaymentBankAccountTitle?: string;
  adPaymentBankAccountNumber?: string;
  adPaymentInstructions?: string;
  // App-Wide Promotional Delivery Offers (Admin-controlled in Delivery Rates & Offers)
  firstOrderFreeDeliveryEnabled?: boolean;
  firstOrderFreeDeliveryMinOrderPkr?: number;
  globalFreeDeliveryEnabled?: boolean;
  globalFreeDeliveryMinOrderPkr?: number;
  deliveryOfferBannerText?: string;
  // Security, Rider Verification, Store Staff & Dispatch Controls
  requireRiderCardCheckBeforeHandover?: boolean;
  showRiderPhotoToCustomers?: boolean;
  allowStoreOwnerStaff?: boolean;
  riderSelfRegistrationEnabled?: boolean;
  requireRiderSelfieOnRegistration?: boolean;
  maxActiveOrdersPerRider?: number;
  riderCodCashLimitPkr?: number;
  orderAutoAlertMinutes?: number;
  customerCareHelpline?: string;
  autoDayClosingReportEnabled?: boolean;
  updatedAt?: string;
}

export interface AdvertisingConfig {
  advertisingEnabled: boolean;
  adBannerDailyRatePkr: number;
  adTopStoreDailyRatePkr: number;
  adProductBoostDailyRatePkr: number;
  maxActiveBannerAds: number;
  adPaymentJazzCashName: string;
  adPaymentJazzCashNumber: string;
  adPaymentEasyPaisaName: string;
  adPaymentEasyPaisaNumber: string;
  adPaymentBankName: string;
  adPaymentBankAccountTitle: string;
  adPaymentBankAccountNumber: string;
  adPaymentInstructions: string;
}

export interface BusinessPayout {
  id: string;
  restaurantId: string;
  restaurantName: string;
  ownerId?: string;
  ownerEmail?: string;
  city: string;
  businessLoginId?: string;
  monthKey: string;
  grossSubtotalPkr: number;
  commissionPkr: number;
  adChargesDeductedPkr?: number;
  netPayablePkr: number;
  payoutMethod: 'BANK' | 'JAZZCASH' | 'EASYPAISA' | 'CASH';
  paymentRef?: string;
  status: 'pending' | 'paid';
  paidAt?: string;
  lastSettlementDate?: string;
  updatedAt: string;
  createdAt: string;
}

export interface SettlementOrderSnapshot {
  orderId: string;
  orderCode: string;
  createdAt: string;
  customerName: string;
  itemSubtotalPkr: number;
  feePkr: number;
  netPayoutPkr: number;
}

export interface SettlementAdDeductionSnapshot {
  adId: string;
  title: string;
  placement: AdPlacement;
  durationDays: number;
  chargePkr: number;
}

export interface SettlementHistoryRecord {
  id: string;
  payoutId: string;
  restaurantId: string;
  restaurantName: string;
  ownerId?: string;
  ownerEmail?: string;
  city: string;
  businessLoginId?: string;
  reportDate: string; // YYYY-MM-DD
  dateRangeLabel: string;
  deliveredOrderCount: number;
  grossSubtotalPkr: number;
  commissionPercent: number;
  commissionPkr: number;
  adChargesDeductedPkr: number;
  netPayablePkr: number;
  payoutMethod: 'BANK' | 'JAZZCASH' | 'EASYPAISA' | 'CASH';
  paymentRef?: string;
  status: 'paid';
  settledAt: string;
  settledByEmail?: string;
  orders: SettlementOrderSnapshot[];
  adDeductions: SettlementAdDeductionSnapshot[];
  createdAt: string;
}

export type AdPlacement = 'banner' | 'top_store' | 'product_boost';
export type AdBillingMethod = 'payout_deduction' | 'direct_transfer';
export type AdBillingStatus =
  | 'pending_deduction'
  | 'deducted_from_payout'
  | 'pending_verification'
  | 'paid_direct'
  | 'waived';
export type AdCampaignStatus =
  | 'pending_approval'
  | 'active'
  | 'paused'
  | 'rejected'
  | 'completed';

export interface AdCampaign {
  id: string;
  restaurantId: string;
  restaurantName: string;
  ownerId: string;
  ownerEmail?: string;
  city: string;
  placement: AdPlacement;
  targetMenuItemId?: string;
  targetMenuItemName?: string;
  headline: string;
  tagline?: string;
  bannerImageUrl?: string;
  ctaLabel?: string;
  durationDays: number;
  dailyRatePkr: number;
  totalChargePkr: number;
  billingMethod: AdBillingMethod;
  billingStatus: AdBillingStatus;
  paymentAccountUsed?: 'JAZZCASH' | 'EASYPAISA' | 'BANK';
  paymentRef?: string;
  deductedInSettlementId?: string;
  status: AdCampaignStatus;
  rejectionReason?: string;
  startsAt?: string;
  endsAt?: string;
  approvedByEmail?: string;
  createdByAdmin?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RiderEarningEntry {
  id: string;
  orderCode: string;
  riderId: string;
  restaurantName: string;
  dropoffArea: string;
  city: string;
  deliveryFeePkr: number;
  tipPkr: number;
  paymentMethod: PaymentMethod;
  completedAt: string;
  distanceKm?: number;
  source?: 'live' | 'history' | 'bonus';
}

