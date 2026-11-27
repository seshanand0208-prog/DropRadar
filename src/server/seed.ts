// src/server/seed.ts
import { count, eq, like } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  deals,
  priceSnapshots,
  products,
  storeListings,
  stores,
} from '../db/schema.ts';
import { buildStoreBuyUrl } from './adapters/storeAdapter.ts';
import { ALL_PRODUCT_DEFS, SeedProductDef, STORE_SEEDS } from './catalogData.ts';
import { buildProductImageUrl, ImageCategoryKey } from './imageResolver.ts';
import { detectFakeDiscount } from '../shared/verdict.ts';

const SALE_EVENTS: Array<{ daysAgo: number; label: string; discountFactor: number }> = [
  { daysAgo: 82, label: 'Freedom Sale', discountFactor: 0.92 },
  { daysAgo: 56, label: 'Big Billion Days', discountFactor: 0.89 },
  { daysAgo: 55, label: 'Great Indian Festival', discountFactor: 0.90 },
  { daysAgo: 28, label: 'Republic Day Sale', discountFactor: 0.93 },
  { daysAgo: 12, label: 'End of Reason Sale', discountFactor: 0.94 },
];

interface GeneratedSnapshot {
  priceInr: number;
  claimedMrpInr: number;
  saleEvent: string | null;
  recordedAt: Date;
}

function generateSnapshotsForListing(
  exactPrice: number,
  mrp: number,
  profile: SeedProductDef['profile'],
  currentPrice: number,
  seedOffset: number,
): GeneratedSnapshot[] {
  const rows: GeneratedSnapshot[] = [];
  const now = Date.now();

  let historicalBase = exactPrice;
  if (profile === 'great_deal') {
    historicalBase = Math.min(mrp, Math.round(exactPrice * 1.15));
  } else if (profile === 'fair') {
    historicalBase = Math.min(mrp, Math.round(exactPrice * 1.03));
  } else if (profile === 'wait') {
    historicalBase = Math.round(exactPrice * 0.91);
  } else if (profile === 'overpriced') {
    historicalBase = Math.round(exactPrice * 0.82);
  } else if (profile === 'fake_discount') {
    historicalBase = Math.min(mrp, Math.round(exactPrice * 0.99));
  }

  // 90 days daily snapshots + 6-hour granularity for last 7 days
  for (let day = 90; day >= 0; day--) {
    const intervals = day <= 6 ? [18, 12, 6, 0] : [12];
    for (const hourBack of intervals) {
      const recordedAt = new Date(now - day * 86400_000 - hourBack * 3600_000);
      const sale = SALE_EVENTS.find((s) => s.daysAgo === day);

      const wave = Math.sin((day + seedOffset) * 0.35) * 0.035;
      const microNoise = (((seedOffset * 17 + day * 31 + hourBack) % 7) - 3) * 0.003;

      let price: number;
      if (day === 0 && hourBack === 0) {
        price = currentPrice;
      } else if (sale) {
        price = Math.round(historicalBase * sale.discountFactor);
      } else {
        price = Math.round(historicalBase * (1 + wave + microNoise));
      }

      let claimedMrp = mrp;
      if (profile === 'fake_discount' && day <= 7) {
        claimedMrp = Math.round(mrp * 1.28);
      }

      // Preserve currentPrice as the true floor for great_deal items
      if (profile === 'great_deal') {
        price = Math.max(currentPrice, Math.min(price, claimedMrp));
      } else if (day === 0 && hourBack === 0) {
        price = currentPrice;
      } else {
        price = Math.max(199, Math.min(price, claimedMrp));
      }

      rows.push({
        priceInr: price,
        claimedMrpInr: claimedMrp,
        saleEvent: sale ? sale.label : null,
        recordedAt,
      });
    }
  }

  return rows;
}

let seedPromise: Promise<void> | null = null;
let seedCompleted = false;

export async function ensureDatabaseSeeded() {
  if (seedCompleted) return;
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty()
      .then(() => {
        seedCompleted = true;
      })
      .catch((err) => {
        seedPromise = null;
        throw err;
      });
  }
  return seedPromise;
}

async function runSeedIfEmpty() {
  // Remove any legacy quick_commerce stores cleanly if still present in DB
  await db.delete(stores).where(eq(stores.commerceType, 'quick_commerce'));

  // Backfill any legacy category-shared placeholder URLs to per-product image URLs
  const legacyRows = await db
    .select({
      id: products.id,
      slug: products.slug,
      title: products.title,
      brand: products.brand,
      category: products.category,
      imageUrl: products.imageUrl,
    })
    .from(products)
    .where(like(products.imageUrl, '/src/assets/images/%'));

  if (legacyRows.length > 0) {
    const defImageKeyBySlug = new Map(ALL_PRODUCT_DEFS.map((d) => [d.slug, d.imageKey]));
    for (const row of legacyRows) {
      const catKey: ImageCategoryKey =
        defImageKeyBySlug.get(row.slug) ??
        (row.imageUrl.includes('wireless_audio')
          ? 'Audio'
          : (row.category as ImageCategoryKey));
      const newUrl = buildProductImageUrl(row.slug, row.title, row.brand, catKey);
      await db
        .update(products)
        .set({ imageUrl: newUrl, galleryUrls: [newUrl] })
        .where(eq(products.id, row.id));
    }
  }

  const existing = await db.select({ total: count() }).from(products);
  if ((existing[0]?.total ?? 0) >= ALL_PRODUCT_DEFS.length) {
    return;
  }

  // Ensure stores exist
  await db.insert(stores).values(STORE_SEEDS).onConflictDoNothing();
  const allStores = await db.select().from(stores);
  const storeBySlug = new Map(allStores.map((s) => [s.slug, s]));

  interface PreparedProductMeta {
    def: SeedProductDef;
    storePrices: number[];
    currentBestInr: number;
    lowestEverInr: number;
    highestEverInr: number;
    avg90dInr: number;
    primarySnaps: GeneratedSnapshot[];
    index: number;
  }

  const preparedMetaBySlug = new Map<string, PreparedProductMeta>();
  const productInsertValues: Array<typeof products.$inferInsert> = [];

  for (let i = 0; i < ALL_PRODUCT_DEFS.length; i++) {
    const def = ALL_PRODUCT_DEFS[i];
    const imageUrl = buildProductImageUrl(def.slug, def.title, def.brand, def.imageKey);

    const storePrices = def.stores.map((st) =>
      st.exactPriceInr
        ? st.exactPriceInr
        : Math.max(199, Math.round(def.basePrice * (1 + st.priceDeltaPct))),
    );
    const currentBestInr = Math.min(...storePrices);

    const primarySnaps = generateSnapshotsForListing(
      def.basePrice,
      def.mrp,
      def.profile,
      currentBestInr,
      i + 1,
    );
    const allPrices = primarySnaps.map((s) => s.priceInr);
    const lowestEverInr = Math.min(...allPrices);
    const highestEverInr = Math.max(...allPrices, def.mrp);
    const avg90dInr = Math.round(allPrices.reduce((a, b) => a + b, 0) / allPrices.length);

    preparedMetaBySlug.set(def.slug, {
      def,
      storePrices,
      currentBestInr,
      lowestEverInr,
      highestEverInr,
      avg90dInr,
      primarySnaps,
      index: i,
    });

    productInsertValues.push({
      slug: def.slug,
      title: def.title,
      brand: def.brand,
      modelNumber: def.modelNumber,
      category: def.category,
      description: `${def.title} (${def.modelNumber}). Tracked live across ${def.stores.length} major Indian online stores with accurate MRP comparison, 90-day price history, and fake-discount checks.`,
      imageUrl,
      galleryUrls: [imageUrl],
      specs: def.specs,
      mrpInr: def.mrp,
      lowestEverInr,
      highestEverInr,
      avg90dInr,
      currentBestInr,
      rating: Number((4.2 + ((i * 7) % 8) * 0.1).toFixed(1)),
      reviewCount: 240 + i * 73,
    });
  }

  const insertedProducts: Array<typeof products.$inferSelect> = [];
  for (let c = 0; c < productInsertValues.length; c += 50) {
    const chunk = productInsertValues.slice(c, c + 50);
    const rows = await db
      .insert(products)
      .values(chunk)
      .onConflictDoNothing()
      .returning();
    insertedProducts.push(...rows);
  }

  if (insertedProducts.length === 0) return;

  const listingInsertValues: Array<typeof storeListings.$inferInsert> = [];
  for (const prod of insertedProducts) {
    const meta = preparedMetaBySlug.get(prod.slug);
    if (!meta) continue;
    const { def, storePrices } = meta;

    for (let sIdx = 0; sIdx < def.stores.length; sIdx++) {
      const stDef = def.stores[sIdx];
      const storeRow = storeBySlug.get(stDef.slug);
      if (!storeRow) continue;

      const priceInr = storePrices[sIdx];
      const claimedMrpInr =
        def.profile === 'fake_discount' && sIdx === 0 ? Math.round(def.mrp * 1.28) : def.mrp;
      const buyUrl = buildStoreBuyUrl(stDef.slug, def.title);

      listingInsertValues.push({
        productId: prod.id,
        storeId: storeRow.id,
        externalSku: stDef.sku,
        productUrl: buyUrl,
        affiliateUrl: buyUrl,
        currentPriceInr: priceInr,
        claimedMrpInr,
        inStock: true,
        sellerName: stDef.seller,
        sellerRating: Number((4.3 + (sIdx % 5) * 0.1).toFixed(1)),
        deliveryText: storeRow.deliveryLabel,
        bankOfferText: stDef.bankOffer || null,
      });
    }
  }

  const insertedListings: Array<typeof storeListings.$inferSelect> = [];
  for (let c = 0; c < listingInsertValues.length; c += 100) {
    const chunk = listingInsertValues.slice(c, c + 100);
    const rows = await db
      .insert(storeListings)
      .values(chunk)
      .onConflictDoNothing()
      .returning();
    insertedListings.push(...rows);
  }

  const listingsByProduct = new Map<number, Array<typeof storeListings.$inferSelect>>();
  for (const listing of insertedListings) {
    const arr = listingsByProduct.get(listing.productId) || [];
    arr.push(listing);
    listingsByProduct.set(listing.productId, arr);
  }

  const snapshotInsertValues: Array<typeof priceSnapshots.$inferInsert> = [];
  const dealInsertValues: Array<typeof deals.$inferInsert> = [];

  for (const prod of insertedProducts) {
    const meta = preparedMetaBySlug.get(prod.slug);
    if (!meta) continue;
    const pListings = (listingsByProduct.get(prod.id) || []).sort(
      (a, b) => a.currentPriceInr - b.currentPriceInr,
    );
    if (pListings.length === 0) continue;

    const bestListing = pListings[0];
    const baseStoreDelta = meta.def.stores[0]?.priceDeltaPct ?? 0;

    for (let lIdx = 0; lIdx < pListings.length; lIdx++) {
      const listing = pListings[lIdx];
      const storeMeta = storeBySlug.get(
        meta.def.stores.find((s) => s.sku === listing.externalSku)?.slug || '',
      );
      const matchingDefStore = meta.def.stores.find((s) => s.sku === listing.externalSku);
      const storeDelta = matchingDefStore?.priceDeltaPct ?? 0.02;

      const snapsToInsert =
        lIdx === 0
          ? meta.primarySnaps
          : meta.primarySnaps
              .filter((_, idx) => idx % 5 === 0)
              .map((sn) => ({
                ...sn,
                priceInr: Math.round(sn.priceInr * (1 + (storeDelta - baseStoreDelta))),
              }));

      for (const sn of snapsToInsert) {
        snapshotInsertValues.push({
          listingId: listing.id,
          productId: prod.id,
          storeId: storeMeta?.id ?? listing.storeId,
          priceInr: sn.priceInr,
          claimedMrpInr: sn.claimedMrpInr,
          saleEvent: sn.saleEvent,
          recordedAt: sn.recordedAt,
        });
      }
    }

    const fakeCheck = detectFakeDiscount(
      meta.currentBestInr,
      bestListing.claimedMrpInr,
      meta.avg90dInr,
      meta.primarySnaps,
    );
    const dropPercent = Math.max(
      0,
      Math.round(((meta.avg90dInr - meta.currentBestInr) / Math.max(meta.avg90dInr, 1)) * 100),
    );

    dealInsertValues.push({
      productId: prod.id,
      listingId: bestListing.id,
      dropPercent,
      isLowestEver: meta.currentBestInr <= meta.lowestEverInr * 1.02,
      isFakeDiscount: fakeCheck.isFakeDiscount,
      trustScore: fakeCheck.trustScore,
      featuredRank: meta.def.profile === 'great_deal' ? meta.index + 1 : null,
    });
  }

  for (let c = 0; c < snapshotInsertValues.length; c += 500) {
    await db.insert(priceSnapshots).values(snapshotInsertValues.slice(c, c + 500));
  }

  for (let c = 0; c < dealInsertValues.length; c += 100) {
    await db.insert(deals).values(dealInsertValues.slice(c, c + 100));
  }
}
