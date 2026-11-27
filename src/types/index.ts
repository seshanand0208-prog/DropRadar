// src/types/index.ts
export type VerdictLabel = 'Great Deal' | 'Fair Price' | 'Wait' | 'Overpriced';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: string;
  themePreference: 'light' | 'dark';
  totalSavedInr: number;
  rewardPoints: number;
  referralCode: string | null;
  emailAlertsEnabled: boolean;
  pushAlertsEnabled: boolean;
}

export interface StoreInfo {
  id: number;
  slug: string;
  name: string;
  domain: string;
  directUrl: string;
  commerceType: 'ecommerce';
  deliveryLabel: string;
  accentColor: string;
  avgDeliveryDays?: number;
}

export interface ProductCardItem {
  id: number;
  slug: string;
  title: string;
  brand: string;
  modelNumber: string;
  category: string;
  imageUrl: string;
  mrpInr: number;
  currentBestInr: number;
  lowestEverInr: number;
  avg90dInr: number;
  rating: number;
  storeCount: number;
  bestStoreName: string;
  bestStoreSlug: string;
  dropPercent: number;
  isLowestEver: boolean;
  isFakeDiscount: boolean;
  trustScore: number;
  verdict: VerdictLabel;
  verdictReason: string;
}

export interface HomeFeedResponse {
  stats: {
    trackedProducts: number;
    activeStores: number;
    lowestEverCount: number;
    flaggedFakeCount: number;
  };
  stores: StoreInfo[];
  ecommerceStores: StoreInfo[];
  adapters: Array<{
    slug: string;
    name: string;
    domain: string;
    complianceMode: string;
  }>;
  categoryCounts: Record<string, number>;
  heroDrops: ProductCardItem[];
  featuredCatalog: ProductCardItem[];
  flaggedShowcase: ProductCardItem[];
}

export interface UrlAnalysis {
  isUrl: boolean;
  storeSlug: string | null;
  storeName: string | null;
  extractedSku: string | null;
  extractedKeywords: string[];
  normalizedUrl: string | null;
  error?: string;
}

export interface SearchResponse {
  query: string;
  urlAnalysis: UrlAnalysis | null;
  exactMatchSlug: string | null;
  results: ProductCardItem[];
}

export interface StoreListingDetail {
  id: number;
  productId: number;
  storeId: number;
  externalSku: string;
  productUrl: string;
  affiliateUrl: string;
  currentPriceInr: number;
  claimedMrpInr: number;
  inStock: boolean;
  sellerName: string;
  sellerRating: number;
  deliveryText: string;
  bankOfferText: string | null;
  lastCheckedAt: string;
  isBestPrice: boolean;
  store: StoreInfo | null;
}

export interface PriceHistoryPoint {
  id: number;
  priceInr: number;
  claimedMrpInr: number;
  saleEvent: string | null;
  recordedAt: string;
}

export interface AlertRecord {
  id: number;
  userId: number;
  productId: number;
  targetPriceInr: number | null;
  alertType: 'target_price' | 'any_drop';
  notifyEmail: boolean;
  notifyPush: boolean;
  isPaused: boolean;
  triggeredAt: string | null;
  createdAt: string;
  product?: {
    id: number;
    slug: string;
    title: string;
    imageUrl: string;
    currentBestInr: number;
    lowestEverInr: number;
  } | null;
}

export interface ProductDetailResponse {
  product: {
    id: number;
    slug: string;
    title: string;
    brand: string;
    modelNumber: string;
    category: string;
    description: string;
    imageUrl: string;
    galleryUrls: string[];
    specs: Record<string, string>;
    mrpInr: number;
    lowestEverInr: number;
    highestEverInr: number;
    avg90dInr: number;
    currentBestInr: number;
    rating: number;
    reviewCount: number;
  };
  listings: StoreListingDetail[];
  history: PriceHistoryPoint[];
  buyVerdict: {
    verdict: VerdictLabel;
    score: number;
    deltaFromAvgPct: number;
    deltaFromLowPct: number;
    reason: string;
  };
  fakeDiscount: {
    isFakeDiscount: boolean;
    trustScore: number;
    trustLabel: string;
    claimedDiscountPct: number;
    realDiscountPct: number;
    reason: string;
  };
  userAlert: AlertRecord | null;
  isWishlisted: boolean;
  related: Array<{
    id: number;
    slug: string;
    title: string;
    brand: string;
    imageUrl: string;
    currentBestInr: number;
    avg90dInr: number;
  }>;
}

export interface LinkedDeviceRecord {
  id: number;
  userId: number;
  deviceId: string;
  deviceName: string;
  platform: string;
  notificationsEnabled: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export interface NotificationLogRecord {
  id: number;
  userId: number;
  alertId: number | null;
  productId: number | null;
  productSlug: string | null;
  title: string;
  newPriceInr: number | null;
  oldPriceInr: number | null;
  isRead: boolean;
  channel: string;
  status: string;
  message: string;
  sentAt: string;
}
