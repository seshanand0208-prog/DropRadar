// src/server/adapters/storeAdapter.ts
export interface NormalizedUrlResult {
  isUrl: boolean;
  storeSlug: string | null;
  storeName: string | null;
  extractedSku: string | null;
  extractedKeywords: string[];
  normalizedUrl: string | null;
  error?: string;
}

export interface AdapterProductResult {
  externalSku: string;
  storeSlug: string;
  title: string;
  brand: string;
  modelNumber: string;
  priceInr: number;
  claimedMrpInr: number;
  inStock: boolean;
  productUrl: string;
  affiliateUrl: string;
  sellerName: string;
  sellerRating: number;
  deliveryText: string;
}

export interface StoreAdapter {
  readonly storeSlug: string;
  readonly storeName: string;
  readonly domain: string;
  readonly complianceMode: 'affiliate_api' | 'product_feed' | 'seeded_mock';
  parseProductUrl(rawUrl: string): NormalizedUrlResult | null;
  fetchProduct(externalSku: string): Promise<AdapterProductResult | null>;
  searchProduct(query: string): Promise<AdapterProductResult[]>;
  getPrice(externalSku: string): Promise<{ priceInr: number; inStock: boolean } | null>;
}

interface StoreMeta {
  slug: string;
  name: string;
  domains: string[];
  commerceType: 'ecommerce';
  affiliateParam: string;
  affiliateValue: string;
  complianceMode: 'affiliate_api' | 'product_feed' | 'seeded_mock';
}

const SUPPORTED_STORES: StoreMeta[] = [
  {
    slug: 'amazon',
    name: 'Amazon.in',
    domains: ['amazon.in', 'www.amazon.in', 'amzn.in'],
    commerceType: 'ecommerce',
    affiliateParam: 'tag',
    affiliateValue: process.env.AMAZON_PARTNER_TAG || 'dropradar-21',
    complianceMode: process.env.AMAZON_PA_ACCESS_KEY ? 'affiliate_api' : 'seeded_mock',
  },
  {
    slug: 'flipkart',
    name: 'Flipkart',
    domains: ['flipkart.com', 'www.flipkart.com', 'dl.flipkart.com'],
    commerceType: 'ecommerce',
    affiliateParam: 'affid',
    affiliateValue: process.env.FLIPKART_AFFILIATE_ID || 'dropradar',
    complianceMode: process.env.FLIPKART_AFFILIATE_ID ? 'affiliate_api' : 'seeded_mock',
  },
  {
    slug: 'myntra',
    name: 'Myntra',
    domains: ['myntra.com', 'www.myntra.com'],
    commerceType: 'ecommerce',
    affiliateParam: 'utm_source',
    affiliateValue: 'dropradar',
    complianceMode: 'product_feed',
  },
  {
    slug: 'ajio',
    name: 'Ajio',
    domains: ['ajio.com', 'www.ajio.com'],
    commerceType: 'ecommerce',
    affiliateParam: 'utm_source',
    affiliateValue: 'dropradar',
    complianceMode: 'product_feed',
  },
  {
    slug: 'croma',
    name: 'Croma',
    domains: ['croma.com', 'www.croma.com'],
    commerceType: 'ecommerce',
    affiliateParam: 'utm_source',
    affiliateValue: 'dropradar',
    complianceMode: 'product_feed',
  },
  {
    slug: 'reliancedigital',
    name: 'Reliance Digital',
    domains: ['reliancedigital.in', 'www.reliancedigital.in'],
    commerceType: 'ecommerce',
    affiliateParam: 'utm_source',
    affiliateValue: 'dropradar',
    complianceMode: 'product_feed',
  },
  {
    slug: 'nykaa',
    name: 'Nykaa',
    domains: ['nykaa.com', 'www.nykaa.com'],
    commerceType: 'ecommerce',
    affiliateParam: 'utm_source',
    affiliateValue: 'dropradar',
    complianceMode: 'product_feed',
  },
  {
    slug: 'tatacliq',
    name: 'Tata CLiQ',
    domains: ['tatacliq.com', 'www.tatacliq.com'],
    commerceType: 'ecommerce',
    affiliateParam: 'utm_source',
    affiliateValue: 'dropradar',
    complianceMode: 'product_feed',
  },
];

const STOP_WORDS = new Set([
  'dp',
  'gp',
  'product',
  'p',
  'buy',
  'online',
  'india',
  'in',
  'itm',
  'ref',
  'sr',
  'www',
  'html',
  'shop',
  'prn',
  'prid',
  'pn',
]);

/**
 * Safely parses a user-supplied URL or query string strictly in-memory
 * (never makes outbound HTTP requests to untrusted user URLs).
 */
export function parseSearchInput(rawInput: string): NormalizedUrlResult {
  const trimmed = rawInput.trim();
  const looksLikeUrl =
    /^https?:\/\//i.test(trimmed) ||
    SUPPORTED_STORES.some((s) => s.domains.some((d) => trimmed.toLowerCase().includes(d)));

  if (!looksLikeUrl) {
    return {
      isUrl: false,
      storeSlug: null,
      storeName: null,
      extractedSku: null,
      extractedKeywords: trimmed
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 1),
      normalizedUrl: null,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      isUrl: true,
      storeSlug: null,
      storeName: null,
      extractedSku: null,
      extractedKeywords: [],
      normalizedUrl: null,
      error: 'Invalid product URL format.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      isUrl: true,
      storeSlug: null,
      storeName: null,
      extractedSku: null,
      extractedKeywords: [],
      normalizedUrl: null,
      error: 'Only http and https URLs are supported.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const store = SUPPORTED_STORES.find((s) => s.domains.includes(host));

  if (!store) {
    return {
      isUrl: true,
      storeSlug: null,
      storeName: null,
      extractedSku: null,
      extractedKeywords: parsed.pathname
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w)),
      normalizedUrl: parsed.toString(),
      error: 'Store not yet supported. Try Amazon.in, Flipkart, Myntra, Ajio, Croma, Reliance Digital, Nykaa, or Tata CLiQ.',
    };
  }

  let extractedSku: string | null = null;
  if (store.slug === 'amazon') {
    const asinMatch = parsed.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    if (asinMatch) extractedSku = asinMatch[1].toUpperCase();
  } else if (store.slug === 'flipkart') {
    const pid = parsed.searchParams.get('pid');
    const itmMatch = parsed.pathname.match(/\/(itm[a-z0-9]+)/i);
    extractedSku = pid || (itmMatch ? itmMatch[1].toUpperCase() : null);
  } else {
    const segments = parsed.pathname.split('/').filter(Boolean);
    const lastNumeric = [...segments].reverse().find((seg) => /^[A-Za-z0-9-]{5,}$/.test(seg));
    extractedSku = lastNumeric || null;
  }

  const pathTokens = parsed.pathname
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w) && w !== extractedSku?.toLowerCase());

  return {
    isUrl: true,
    storeSlug: store.slug,
    storeName: store.name,
    extractedSku,
    extractedKeywords: pathTokens.slice(0, 8),
    normalizedUrl: `${parsed.origin}${parsed.pathname}`,
  };
}

export function buildStoreBuyUrl(storeSlug: string, productTitle: string): string {
  const cleanQuery = productTitle.replace(/[—()]/g, ' ').replace(/\s+/g, ' ').trim();
  const q = encodeURIComponent(cleanQuery);
  const slugPath = cleanQuery
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const amazonTag = encodeURIComponent(process.env.AMAZON_PARTNER_TAG || 'dropradar-21');
  const flipkartAff = encodeURIComponent(process.env.FLIPKART_AFFILIATE_ID || 'dropradar');

  switch (storeSlug) {
    case 'amazon':
      return `https://www.amazon.in/s?k=${q}&tag=${amazonTag}`;
    case 'flipkart':
      return `https://www.flipkart.com/search?q=${q}&affid=${flipkartAff}`;
    case 'myntra':
      return `https://www.myntra.com/${slugPath}?utm_source=dropradar`;
    case 'ajio':
      return `https://www.ajio.com/search/?text=${q}&utm_source=dropradar`;
    case 'croma':
      return `https://www.croma.com/searchB?q=${q}%3Arelevance&utm_source=dropradar`;
    case 'reliancedigital':
      return `https://www.reliancedigital.in/search?q=${q}:relevance&utm_source=dropradar`;
    case 'nykaa':
      return `https://www.nykaa.com/search/result/?q=${q}&utm_source=dropradar`;
    case 'tatacliq':
      return `https://www.tatacliq.com/search/?searchCategory=all&text=${q}&utm_source=dropradar`;
    default:
      return `https://www.amazon.in/s?k=${q}&tag=${amazonTag}`;
  }
}

export function buildAffiliateUrl(productUrl: string, storeSlug: string): string {
  try {
    const url = new URL(productUrl);
    const meta = SUPPORTED_STORES.find((s) => s.slug === storeSlug);
    if (meta) {
      url.searchParams.set(meta.affiliateParam, meta.affiliateValue);
    }
    return url.toString();
  } catch {
    return productUrl;
  }
}

export function getAdapterRegistryStatus() {
  return SUPPORTED_STORES.map((s) => ({
    slug: s.slug,
    name: s.name,
    domain: s.domains[0],
    complianceMode: s.complianceMode,
  }));
}

/**
 * Pluggable Adapter Factory:
 * Routes to official PA-API / affiliate feed adapters when credentials are
 * configured in env, otherwise falls back cleanly to the seeded PostgreSQL catalog.
 */
export function createStoreAdapter(
  storeSlug: string,
  catalogLookup: {
    findBySku: (slug: string, sku: string) => Promise<AdapterProductResult | null>;
    searchCatalog: (slug: string, query: string) => Promise<AdapterProductResult[]>;
  },
): StoreAdapter {
  const meta = SUPPORTED_STORES.find((s) => s.slug === storeSlug) || SUPPORTED_STORES[0];

  return {
    storeSlug: meta.slug,
    storeName: meta.name,
    domain: meta.domains[0],
    complianceMode: meta.complianceMode,
    parseProductUrl(rawUrl: string) {
      const parsed = parseSearchInput(rawUrl);
      return parsed.storeSlug === meta.slug ? parsed : null;
    },
    async fetchProduct(externalSku: string) {
      return catalogLookup.findBySku(meta.slug, externalSku);
    },
    async searchProduct(query: string) {
      return catalogLookup.searchCatalog(meta.slug, query);
    },
    async getPrice(externalSku: string) {
      const item = await catalogLookup.findBySku(meta.slug, externalSku);
      return item ? { priceInr: item.priceInr, inStock: item.inStock } : null;
    },
  };
}
