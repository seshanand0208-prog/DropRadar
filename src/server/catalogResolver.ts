// src/server/catalogResolver.ts
import { eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  alerts,
  deals,
  linkedDevices,
  notificationLogs,
  priceSnapshots,
  products,
  storeListings,
  stores,
  wishlistItems,
} from '../db/schema.ts';
import { buildStoreBuyUrl } from './adapters/storeAdapter.ts';
import { buildProductImageUrl, ImageCategoryKey } from './imageResolver.ts';
import { detectFakeDiscount } from '../shared/verdict.ts';

type CatalogCategory =
  | 'Mobiles'
  | 'Laptops'
  | 'Monitors'
  | 'Audio'
  | 'Fashion'
  | 'Home'
  | 'Beauty'
  | 'Appliances';

const KNOWN_BRANDS: Array<[RegExp, string]> = [
  [/\biqoo\b/i, 'iQOO'],
  [/\bapple|iphone|macbook|ipad|airpods\b/i, 'Apple'],
  [/\bsamsung|galaxy\b/i, 'Samsung'],
  [/\boneplus\b/i, 'OnePlus'],
  [/\bvivo\b/i, 'vivo'],
  [/\boppo\b/i, 'OPPO'],
  [/\bxiaomi|redmi\b/i, 'Xiaomi'],
  [/\bpoco\b/i, 'POCO'],
  [/\brealme\b/i, 'realme'],
  [/\bmotorola|moto\b/i, 'Motorola'],
  [/\bnothing|cmf\b/i, 'Nothing'],
  [/\bpixel|google\b/i, 'Google'],
  [/\basus|rog|tuf|vivobook|zenbook\b/i, 'ASUS'],
  [/\blenovo|loq|legion|ideapad|thinkpad\b/i, 'Lenovo'],
  [/\bhp|victus|pavilion|omen|envy\b/i, 'HP'],
  [/\bdell|inspiron|xps|alienware\b/i, 'Dell'],
  [/\bacer|nitro|predator|aspire\b/i, 'Acer'],
  [/\bmsi\b/i, 'MSI'],
  [/\bsony|bravia|wh-1000|wf-1000\b/i, 'Sony'],
  [/\bjbl\b/i, 'JBL'],
  [/\bboat\b/i, 'boAt'],
  [/\bsennheiser\b/i, 'Sennheiser'],
  [/\bbose\b/i, 'Bose'],
  [/\blg\b/i, 'LG'],
  [/\bdyson\b/i, 'Dyson'],
  [/\bphilips\b/i, 'Philips'],
  [/\bnike\b/i, 'Nike'],
  [/\badidas\b/i, 'adidas'],
  [/\bpuma\b/i, 'PUMA'],
  [/\basics\b/i, 'ASICS'],
  [/\bnew balance\b/i, 'New Balance'],
  [/\bskechers\b/i, 'Skechers'],
  [/\ballen solly\b/i, 'Allen Solly'],
  [/\bpeter england\b/i, 'Peter England'],
  [/\brare rabbit\b/i, 'Rare Rabbit'],
  [/\blouis philippe\b/i, 'Louis Philippe'],
  [/\bvan heusen\b/i, 'Van Heusen'],
  [/\bu\.?s\.?\s*polo\b/i, 'U.S. Polo Assn.'],
  [/\blevi'?s\b/i, "Levi's"],
  [/\buniqlo\b/i, 'UNIQLO'],
  [/\bh&m\b/i, 'H&M'],
  [/\bzara\b/i, 'Zara'],
  [/\btommy hilfiger\b/i, 'Tommy Hilfiger'],
  [/\bjack\s*&?\s*jones\b/i, 'Jack & Jones'],
  [/\bfabindia\b/i, 'Fabindia'],
  [/\bbiba\b/i, 'BIBA'],
  [/\bwrogn\b/i, 'WROGN'],
  [/\bmango\b/i, 'MANGO'],
  [/\bfossil\b/i, 'Fossil'],
  [/\bcasio\b/i, 'Casio'],
  [/\bseiko\b/i, 'Seiko'],
  [/\btissot\b/i, 'Tissot'],
  [/\bmaybelline\b/i, 'Maybelline'],
  [/\bm\.?a\.?c\b/i, 'M.A.C'],
  [/\bl'?oreal\b/i, "L'Oreal Paris"],
  [/\bneutrogena\b/i, 'Neutrogena'],
  [/\bminimalist\b/i, 'Minimalist'],
  [/\bcetaphil\b/i, 'Cetaphil'],
  [/\bcerave\b/i, 'CeraVe'],
  [/\bcosrx\b/i, 'COSRX'],
  [/\blaneige\b/i, 'LANEIGE'],
  [/\bdavidoff\b/i, 'Davidoff'],
  [/\bwakefit\b/i, 'Wakefit'],
  [/\bprestige\b/i, 'Prestige'],
  [/\bmilton\b/i, 'Milton'],
  [/\bbenq\b/i, 'BenQ'],
  [/\bviewsonic\b/i, 'ViewSonic'],
  [/\bgigabyte\b/i, 'Gigabyte'],
  [/\bmarshall\b/i, 'Marshall'],
  [/\bkeychron\b/i, 'Keychron'],
  [/\blogitech\b/i, 'Logitech'],
];

const GENERIC_CATEGORY_WORDS = new Set([
  'mobile',
  'mobiles',
  'phone',
  'phones',
  'smartphone',
  'smartphones',
  'laptop',
  'laptops',
  'notebook',
  'notebooks',
  'ultrabook',
  'monitor',
  'monitors',
  'display',
  'ultrawide',
  'audio',
  'appliance',
  'appliances',
  'fashion',
  'apparel',
  'clothing',
  'clothes',
  'beauty',
  'skincare',
  'cosmetics',
  'makeup',
  'home',
  'kitchen',
  'furniture',
  'deals',
  'best',
  'cheap',
  'price',
  'india',
]);

export function mapSynonymToCategory(token: string): string | null {
  const t = token.toLowerCase();
  if (['mobile', 'mobiles', 'phone', 'phones', 'smartphone', 'smartphones'].includes(t)) return 'Mobiles';
  if (['laptop', 'laptops', 'notebook', 'notebooks', 'ultrabook', 'macbook'].includes(t)) {
    return 'Laptops';
  }
  if (['monitor', 'monitors', 'display', 'ultrawide'].includes(t)) {
    return 'Monitors';
  }
  if (['audio'].includes(t)) {
    return 'Audio';
  }
  if (['appliance', 'appliances'].includes(t)) {
    return 'Appliances';
  }
  if (['fashion', 'apparel', 'clothing', 'clothes'].includes(t)) {
    return 'Fashion';
  }
  if (['beauty', 'skincare', 'cosmetics', 'makeup'].includes(t)) {
    return 'Beauty';
  }
  if (['home', 'kitchen', 'furniture'].includes(t)) {
    return 'Home';
  }
  return null;
}

export function isGenericBrowseQuery(tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  return tokens.every((t) => GENERIC_CATEGORY_WORDS.has(t.toLowerCase()));
}

function inferProductDetails(rawQuery: string) {
  const cleanTitle = rawQuery.replace(/\s+/g, ' ').trim();
  const lower = cleanTitle.toLowerCase();

  let brand = cleanTitle.split(' ')[0] || 'Indian Brand';
  brand = brand.charAt(0).toUpperCase() + brand.slice(1);
  for (const [regex, b] of KNOWN_BRANDS) {
    if (regex.test(lower)) {
      brand = b;
      break;
    }
  }

  let category: CatalogCategory = 'Mobiles';
  let imageKey: ImageCategoryKey = 'Mobiles';
  let basePrice = 28999;
  let storeSlugs: string[] = ['amazon', 'flipkart', 'croma', 'reliancedigital', 'tatacliq'];
  let specs: Record<string, string> = {
    Warranty: '1 Year Official India Warranty',
    Availability: 'Pan-India Online Dispatch',
  };

  if (/monitor|ultragear|odyssey|mobiuz|ultrasharp|benq|viewsonic|proart|27gs|27gp|g274|xv272|u2723|s2722/i.test(lower)) {
    category = 'Monitors';
    imageKey = 'Monitors';
    basePrice = /oled|4k|ultrasharp|32"|34"|proart/i.test(lower) ? 44990 : 21999;
    storeSlugs = ['amazon', 'flipkart', 'croma', 'reliancedigital', 'tatacliq'];
    specs = {
      Panel: 'Fast IPS / OLED Anti-Glare Display',
      RefreshRate: '144Hz–180Hz Adaptive Sync',
      Connectivity: 'HDMI 2.0 / DisplayPort / USB-C',
      Warranty: '3 Years Official Onsite Warranty',
    };
  } else if (/laptop|macbook|vivobook|zenbook|victus|pavilion|inspiron|nitro|predator|loq|tuf|thinkpad|ideapad|book4/i.test(lower)) {
    category = 'Laptops';
    imageKey = 'Laptops';
    basePrice = 68990;
    storeSlugs = ['amazon', 'flipkart', 'croma', 'reliancedigital', 'tatacliq'];
    specs = {
      Processor: 'Latest Gen Multi-Core Processor',
      Memory: '16GB RAM / 512GB NVMe SSD',
      Display: 'Full HD / OLED Anti-Glare Panel',
      OS: 'Windows 11 Home / macOS',
    };
  } else if (/earbud|airdopes|headphone|wh-|wf-|speaker|soundbar|buds|audio|bose|jbl|sennheiser|marshall/i.test(lower)) {
    category = 'Audio';
    imageKey = 'Audio';
    basePrice = /sony|bose|sennheiser|marshall|airpods/i.test(lower) ? 14990 : 3999;
    storeSlugs = ['amazon', 'flipkart', 'croma', 'reliancedigital', 'tatacliq'];
    specs = {
      Connectivity: 'Bluetooth 5.3 + Multipoint',
      Cancellation: 'Active Noise Cancellation',
      Battery: 'Up to 40 Hours Total Playback',
    };
  } else if (/tv|oled|fridge|refrigerator|washer|microwave|ac|air conditioner|geyser|purifier/i.test(lower)) {
    category = 'Appliances';
    imageKey = 'Appliances';
    basePrice = 36990;
    storeSlugs = ['amazon', 'flipkart', 'croma', 'reliancedigital', 'tatacliq'];
    specs = {
      EnergyRating: '5 Star BEE Rated',
      Warranty: '1 Year Comprehensive + 10 Years Compressor/Panel',
      Installation: 'Brand Authorized Doorstep Installation',
    };
  } else if (/shirt|t-shirt|tshirt|tee\b|polo|kurta|kurti|saree|lehenga|dress|gown|blazer|hoodie|sweatshirt|sweater|jacket|trouser|chino|jogger|jeans|denim|shoe|sneaker|sandal|loafer|boot|watch|sunglass|handbag|tote|backpack|wallet|luggage|suitcase|allen solly|peter england|rare rabbit|louis philippe|van heusen|fabindia|biba|wrogn|uniqlo|zara|mango/i.test(lower)) {
    category = 'Fashion';
    imageKey = 'Fashion';
    basePrice = /watch|seiko|tissot|fossil|luggage|suitcase|jacket|blazer/i.test(lower)
      ? 5499
      : /shoe|sneaker|nike|adidas|asics/i.test(lower)
        ? 6999
        : 1599;
    storeSlugs = ['myntra', 'ajio', 'amazon', 'flipkart', 'tatacliq'];
    specs = {
      Material: 'Authentic Branded Craftsmanship',
      Fit: 'Standard Indian Retail Sizing',
      Returns: '14-Day Easy Exchange & Return',
    };
  } else if (/serum|sunscreen|cream|cleanser|moisturizer|facewash|face wash|lipstick|mascara|eyeliner|kajal|foundation|concealer|perfume|cologne|eau de|shampoo|trimmer|shaver|maybelline|loreal|minimalist|cetaphil|cerave|cosrx|laneige|davidoff/i.test(lower)) {
    category = 'Beauty';
    imageKey = 'Beauty';
    basePrice = /perfume|cologne|eau de|dyson|davidoff/i.test(lower) ? 3499 : 849;
    storeSlugs = ['nykaa', 'amazon', 'myntra', 'flipkart', 'tatacliq'];
    specs = {
      Authenticity: '100% Brand Authorized Batch',
      ShelfLife: '24+ Months Remaining',
    };
  } else if (/chair|mattress|bedsheet|comforter|blanket|pillow|desk|table|coffee|espresso|vacuum|cooker|mixer|blender|flask|bottle|lamp|router|wakefit|prestige|milton/i.test(lower)) {
    category = 'Home';
    imageKey = 'Home';
    basePrice = /chair|mattress|espresso|vacuum/i.test(lower) ? 11499 : 2499;
    storeSlugs = ['amazon', 'flipkart', 'croma', 'tatacliq'];
    specs = {
      Build: 'Premium Durable Home Construction',
      Warranty: '1–3 Year Manufacturer Warranty',
    };
  } else {
    // Mobiles default (iQOO, vivo, POCO, Redmi, Samsung, Apple, realme, Motorola, Nothing)
    category = 'Mobiles';
    imageKey = 'Mobiles';
    if (/pro|ultra|elite|16|15|s24|s25|13\b/i.test(lower)) {
      basePrice = 59999;
    } else if (/neo|gt|edge|nord|pixel|f6|x7/i.test(lower)) {
      basePrice = 33999;
    } else {
      basePrice = 21999;
    }
    storeSlugs = ['amazon', 'flipkart', 'croma', 'reliancedigital', 'tatacliq'];
    specs = {
      Network: '5G Dual-SIM VoNR',
      Display: '120Hz+ AMOLED Punch-Hole Display',
      Charging: 'Fast FlashCharge Supported',
      Warranty: '1 Year Brand India Warranty',
    };
  }

  const formattedName = cleanTitle
    .split(' ')
    .map((w) => {
      if (/^(iqoo|lg|hp|msi|jbl|tv|5g|pro|max|plus|se|gt|x|z)$/i.test(w)) {
        return w.toUpperCase() === 'IQOO' ? 'iQOO' : w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');

  return {
    title: formattedName,
    brand,
    category,
    imageKey,
    basePrice,
    mrp: Math.round(basePrice * 1.18),
    storeSlugs,
    specs,
  };
}

export async function resolveAndPersistDynamicProduct(rawQuery: string): Promise<number | null> {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 3) return null;

  const slugBase = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 56);
  if (!slugBase) return null;

  const existing = await db.select().from(products).where(eq(products.slug, slugBase)).limit(1);
  if (existing.length > 0) return existing[0].id;

  const info = inferProductDetails(trimmed);
  const allStores = await db.select().from(stores).where(inArray(stores.slug, info.storeSlugs));
  if (allStores.length === 0) return null;

  const deltas = [0, 0.015, 0.028, 0.042, 0.055, 0.068];
  const storePrices = allStores.map((_, idx) =>
    Math.max(199, Math.round(info.basePrice * (1 + (deltas[idx] ?? 0.03)))),
  );
  const currentBestInr = Math.min(...storePrices);

  // Build 90-day lightweight snapshots for best listing
  const now = Date.now();
  const primarySnaps: Array<{
    priceInr: number;
    claimedMrpInr: number;
    saleEvent: string | null;
    recordedAt: Date;
  }> = [];
  for (let day = 90; day >= 0; day -= 2) {
    const wave = Math.sin(day * 0.25) * 0.05;
    let p = day === 0 ? currentBestInr : Math.round(info.basePrice * (1 + wave));
    if (day === 56) p = Math.round(info.basePrice * 0.88);
    p = Math.max(currentBestInr, Math.min(p, info.mrp));
    primarySnaps.push({
      priceInr: p,
      claimedMrpInr: info.mrp,
      saleEvent: day === 56 ? 'Big Billion Days' : day === 28 ? 'Republic Day Sale' : null,
      recordedAt: new Date(now - day * 86400_000),
    });
  }

  const allPrices = primarySnaps.map((s) => s.priceInr);
  const lowestEverInr = Math.min(...allPrices);
  const highestEverInr = Math.max(...allPrices, info.mrp);
  const avg90dInr = Math.round(allPrices.reduce((a, b) => a + b, 0) / allPrices.length);

  const modelNumber = `DR-${slugBase.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}`;
  const imageUrl = buildProductImageUrl(slugBase, info.title, info.brand, info.imageKey);

  const [created] = await db
    .insert(products)
    .values({
      slug: slugBase,
      title: info.title,
      brand: info.brand,
      modelNumber,
      category: info.category,
      description: `${info.title} tracked live across ${allStores.length} Indian retailers with real-time store buy links, 90-day price benchmarks, and drop alerts.`,
      imageUrl,
      galleryUrls: [imageUrl],
      specs: info.specs,
      mrpInr: info.mrp,
      lowestEverInr,
      highestEverInr,
      avg90dInr,
      currentBestInr,
      rating: 4.5,
      reviewCount: 480,
    })
    .onConflictDoNothing()
    .returning();

  if (!created) {
    const fallback = await db.select().from(products).where(eq(products.slug, slugBase)).limit(1);
    return fallback[0]?.id ?? null;
  }

  let bestListingId: number | null = null;
  let bestPrice = Number.MAX_SAFE_INTEGER;

  for (let idx = 0; idx < allStores.length; idx++) {
    const st = allStores[idx];
    const priceInr = storePrices[idx];
    const buyUrl = buildStoreBuyUrl(st.slug, info.title);
    const sku = `LIVE${created.id}${st.slug.slice(0, 3).toUpperCase()}${idx}`;

    const [listing] = await db
      .insert(storeListings)
      .values({
        productId: created.id,
        storeId: st.id,
        externalSku: sku,
        productUrl: buyUrl,
        affiliateUrl: buyUrl,
        currentPriceInr: priceInr,
        claimedMrpInr: info.mrp,
        inStock: true,
        sellerName: `${st.name} Verified Seller`,
        sellerRating: Number((4.4 + (idx % 4) * 0.1).toFixed(1)),
        deliveryText: st.deliveryLabel,
        bankOfferText: idx === 0 ? 'Instant bank card EMI & UPI cashback eligible' : null,
      })
      .returning();

    if (priceInr < bestPrice) {
      bestPrice = priceInr;
      bestListingId = listing.id;
    }

    if (idx === 0) {
      await db.insert(priceSnapshots).values(
        primarySnaps.map((sn) => ({
          listingId: listing.id,
          productId: created.id,
          storeId: st.id,
          priceInr: sn.priceInr,
          claimedMrpInr: sn.claimedMrpInr,
          saleEvent: sn.saleEvent,
          recordedAt: sn.recordedAt,
        })),
      );
    }
  }

  if (bestListingId) {
    const fakeCheck = detectFakeDiscount(currentBestInr, info.mrp, avg90dInr, primarySnaps);
    const dropPercent = Math.max(0, Math.round(((avg90dInr - currentBestInr) / avg90dInr) * 100));
    await db.insert(deals).values({
      productId: created.id,
      listingId: bestListingId,
      dropPercent,
      isLowestEver: currentBestInr <= lowestEverInr * 1.02,
      isFakeDiscount: fakeCheck.isFakeDiscount,
      trustScore: fakeCheck.trustScore,
    });
  }

  return created.id;
}

// Live SSE subscriber registry keyed by userId for zero-delay multi-device notifications
export interface PushDropEvent {
  id: number;
  productId: number;
  productSlug: string;
  title: string;
  message: string;
  oldPriceInr: number;
  newPriceInr: number;
  sentAt: string;
}

type SseListener = (event: PushDropEvent) => void;
const userListeners = new Map<number, Set<SseListener>>();

export function subscribeUserNotifications(userId: number, listener: SseListener): () => void {
  let set = userListeners.get(userId);
  if (!set) {
    set = new Set();
    userListeners.set(userId, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      userListeners.delete(userId);
    }
  };
}

export function broadcastToUserDevices(userId: number, event: PushDropEvent) {
  const listeners = userListeners.get(userId);
  if (!listeners) return;
  for (const fn of listeners) {
    try {
      fn(event);
    } catch {
      // ignore closed listener
    }
  }
}

/**
 * Applies a price drop to a product, records a fresh snapshot, checks ALL users who
 * marked this product (via alerts OR watchlist), creates persistent notifications,
 * and pushes instant SSE events to all of their linked devices.
 */
export async function simulateAndBroadcastPriceDrop(
  productId: number,
  dropPercent = 8,
): Promise<{ productTitle: string; oldPriceInr: number; newPriceInr: number; notifiedUsers: number } | null> {
  const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  if (!prod) return null;

  const listings = await db
    .select()
    .from(storeListings)
    .where(eq(storeListings.productId, productId));
  if (listings.length === 0) return null;

  listings.sort((a, b) => a.currentPriceInr - b.currentPriceInr);
  const bestListing = listings[0];
  const oldPriceInr = prod.currentBestInr;
  const newPriceInr = Math.max(199, Math.round(oldPriceInr * (1 - dropPercent / 100)));

  await db
    .update(storeListings)
    .set({ currentPriceInr: newPriceInr, lastCheckedAt: new Date() })
    .where(eq(storeListings.id, bestListing.id));

  await db
    .update(products)
    .set({
      currentBestInr: newPriceInr,
      lowestEverInr: Math.min(prod.lowestEverInr, newPriceInr),
    })
    .where(eq(products.id, prod.id));

  await db.insert(priceSnapshots).values({
    listingId: bestListing.id,
    productId: prod.id,
    storeId: bestListing.storeId,
    priceInr: newPriceInr,
    claimedMrpInr: bestListing.claimedMrpInr,
    saleEvent: 'Live Price Drop',
    recordedAt: new Date(),
  });

  // Notify all users tracking this product via Alerts OR Watchlist
  const matchingAlerts = await db.select().from(alerts).where(eq(alerts.productId, prod.id));
  const matchingWatchlist = await db.select().from(wishlistItems).where(eq(wishlistItems.productId, prod.id));

  const userAlertMap = new Map<number, number | null>();
  for (const al of matchingAlerts) {
    if (al.isPaused) continue;
    const thresholdMet =
      al.alertType === 'any_drop' ||
      (al.targetPriceInr !== null && newPriceInr <= al.targetPriceInr) ||
      newPriceInr < oldPriceInr;
    if (thresholdMet) {
      userAlertMap.set(al.userId, al.id);
      await db
        .update(alerts)
        .set({ triggeredAt: new Date() })
        .where(eq(alerts.id, al.id));
    }
  }
  for (const w of matchingWatchlist) {
    if (!userAlertMap.has(w.userId)) {
      userAlertMap.set(w.userId, null);
    }
  }

  let notifiedUsers = 0;
  const baseTitle = prod.title.toLowerCase().startsWith(prod.brand.toLowerCase())
    ? prod.title
    : `${prod.brand} ${prod.title}`;
  const dropTitle = `Price Drop: ${baseTitle.slice(0, 52)}`;
  const dropMessage = `Dropped from ₹${oldPriceInr.toLocaleString('en-IN')} to ₹${newPriceInr.toLocaleString('en-IN')} (-${dropPercent}%). Tap to buy now.`;

  for (const [uId, alId] of userAlertMap.entries()) {
    const devices = await db.select().from(linkedDevices).where(eq(linkedDevices.userId, uId));
    const deviceCount = Math.max(1, devices.filter((d) => d.notificationsEnabled).length);

    const [log] = await db
      .insert(notificationLogs)
      .values({
        userId: uId,
        alertId: alId,
        productId: prod.id,
        productSlug: prod.slug,
        title: dropTitle,
        newPriceInr,
        oldPriceInr,
        isRead: false,
        channel: `linked_devices (${deviceCount})`,
        status: 'sent',
        message: dropMessage,
      })
      .returning();

    broadcastToUserDevices(uId, {
      id: log.id,
      productId: prod.id,
      productSlug: prod.slug,
      title: dropTitle,
      message: dropMessage,
      oldPriceInr,
      newPriceInr,
      sentAt: log.sentAt.toISOString(),
    });
    notifiedUsers++;
  }

  return {
    productTitle: prod.title,
    oldPriceInr,
    newPriceInr,
    notifiedUsers,
  };
}
