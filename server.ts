// server.ts
import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { and, asc, desc, eq, gte, ilike, inArray, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  alerts,
  deals,
  linkedDevices,
  notificationLogs,
  priceSnapshots,
  products,
  storeListings,
  stores,
  users,
  wishlistItems,
} from './src/db/schema.ts';
import {
  AuthRequest,
  hashPassword,
  optionalAuth,
  requireAuth,
  signAppToken,
  verifyPassword,
} from './src/middleware/auth.ts';
import { getAdapterRegistryStatus, parseSearchInput } from './src/server/adapters/storeAdapter.ts';
import {
  broadcastToUserDevices,
  isGenericBrowseQuery,
  mapSynonymToCategory,
  resolveAndPersistDynamicProduct,
  simulateAndBroadcastPriceDrop,
  subscribeUserNotifications,
} from './src/server/catalogResolver.ts';
import { ensureDatabaseSeeded } from './src/server/seed.ts';
import { resolveProductImageBuffer } from './src/server/imageResolver.ts';
import { computeBuyVerdict, detectFakeDiscount } from './src/shared/verdict.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  themePreference: z.enum(['light', 'dark']).optional(),
  emailAlertsEnabled: z.boolean().optional(),
  pushAlertsEnabled: z.boolean().optional(),
});

const createAlertSchema = z.object({
  productId: z.number().int().positive(),
  alertType: z.enum(['target_price', 'any_drop']),
  targetPriceInr: z.number().int().positive().nullable().optional(),
  notifyEmail: z.boolean().optional(),
  notifyPush: z.boolean().optional(),
});

const updateAlertSchema = z.object({
  targetPriceInr: z.number().int().positive().nullable().optional(),
  alertType: z.enum(['target_price', 'any_drop']).optional(),
  isPaused: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
  notifyPush: z.boolean().optional(),
});

const deviceRegisterSchema = z.object({
  deviceId: z.string().trim().min(4).max(120),
  deviceName: z.string().trim().min(2).max(120),
  platform: z.string().trim().min(2).max(40).optional(),
  notificationsEnabled: z.boolean().optional(),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'DropRadar API' });
  });

  app.get('/api/product-image', async (req, res) => {
    const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const cat = typeof req.query.cat === 'string' ? req.query.cat : 'Mobiles';

    try {
      const result = await resolveProductImageBuffer(slug, q, cat);
      res.setHeader('Content-Type', result.contentType);
      res.setHeader(
        'Cache-Control',
        result.isFallback ? 'public, max-age=300' : 'public, max-age=604800',
      );
      return res.status(200).send(result.buf);
    } catch {
      return res.status(404).end();
    }
  });

  // Auth routes
  app.post('/api/auth/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide a valid name, email, and password (min 6 chars).' });
    }
    try {
      const email = parsed.data.email.toLowerCase();
      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const uid = `usr_${crypto.randomBytes(12).toString('hex')}`;
      const passwordHash = hashPassword(parsed.data.password);
      const referralCode = `DR-${uid.slice(4, 10).toUpperCase()}`;

      const [created] = await db
        .insert(users)
        .values({
          uid,
          email,
          name: parsed.data.name,
          passwordHash,
          authProvider: 'email',
          role: 'user',
          themePreference: 'light',
          referralCode,
        })
        .returning();

      const token = signAppToken({ uid: created.uid, email: created.email, role: created.role });
      return res.status(201).json({
        token,
        user: {
          id: created.id,
          uid: created.uid,
          email: created.email,
          name: created.name,
          avatarUrl: created.avatarUrl,
          role: created.role,
          themePreference: created.themePreference,
          totalSavedInr: created.totalSavedInr,
          rewardPoints: created.rewardPoints,
          referralCode: created.referralCode,
          emailAlertsEnabled: created.emailAlertsEnabled,
          pushAlertsEnabled: created.pushAlertsEnabled,
        },
      });
    } catch (err) {
      console.error('Register failed:', err);
      return res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid email and password.' });
    }
    try {
      const email = parsed.data.email.toLowerCase();
      const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!found.length || !found[0].passwordHash) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      const user = found[0];
      if (!verifyPassword(parsed.data.password, user.passwordHash!)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = signAppToken({ uid: user.uid, email: user.email, role: user.role });
      return res.json({
        token,
        user: {
          id: user.id,
          uid: user.uid,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
          role: user.role,
          themePreference: user.themePreference,
          totalSavedInr: user.totalSavedInr,
          rewardPoints: user.rewardPoints,
          referralCode: user.referralCode,
          emailAlertsEnabled: user.emailAlertsEnabled,
          pushAlertsEnabled: user.pushAlertsEnabled,
        },
      });
    } catch (err) {
      console.error('Login failed:', err);
      return res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [full] = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
      return res.json({
        user: {
          id: full.id,
          uid: full.uid,
          email: full.email,
          name: full.name,
          avatarUrl: full.avatarUrl,
          role: full.role,
          themePreference: full.themePreference,
          totalSavedInr: full.totalSavedInr,
          rewardPoints: full.rewardPoints,
          referralCode: full.referralCode,
          emailAlertsEnabled: full.emailAlertsEnabled,
          pushAlertsEnabled: full.pushAlertsEnabled,
        },
      });
    } catch (err) {
      console.error('Auth sync failed:', err);
      return res.status(500).json({ error: 'Failed to sync user session.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [full] = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
      if (!full) return res.status(404).json({ error: 'User not found.' });
      return res.json({
        user: {
          id: full.id,
          uid: full.uid,
          email: full.email,
          name: full.name,
          avatarUrl: full.avatarUrl,
          role: full.role,
          themePreference: full.themePreference,
          totalSavedInr: full.totalSavedInr,
          rewardPoints: full.rewardPoints,
          referralCode: full.referralCode,
          emailAlertsEnabled: full.emailAlertsEnabled,
          pushAlertsEnabled: full.pushAlertsEnabled,
        },
      });
    } catch (err) {
      console.error('Fetch user failed:', err);
      return res.status(500).json({ error: 'Failed to load profile.' });
    }
  });

  app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid profile settings payload.' });
    }
    try {
      const [updated] = await db
        .update(users)
        .set(parsed.data)
        .where(eq(users.id, req.authUser!.id))
        .returning();
      return res.json({
        user: {
          id: updated.id,
          uid: updated.uid,
          email: updated.email,
          name: updated.name,
          avatarUrl: updated.avatarUrl,
          role: updated.role,
          themePreference: updated.themePreference,
          totalSavedInr: updated.totalSavedInr,
          rewardPoints: updated.rewardPoints,
          referralCode: updated.referralCode,
          emailAlertsEnabled: updated.emailAlertsEnabled,
          pushAlertsEnabled: updated.pushAlertsEnabled,
        },
      });
    } catch (err) {
      console.error('Profile update failed:', err);
      return res.status(500).json({ error: 'Unable to update settings.' });
    }
  });

  // Home feed endpoint
  app.get('/api/home', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();

      const allStores = await db.select().from(stores).where(eq(stores.isActive, true)).orderBy(asc(stores.id));
      const allProducts = await db.select().from(products).orderBy(asc(products.id));
      const allDeals = await db.select().from(deals).orderBy(desc(deals.dropPercent));
      const allListings = await db.select().from(storeListings);

      const storeMap = new Map(allStores.map((s) => [s.id, s]));
      const dealByProduct = new Map(allDeals.map((d) => [d.productId, d]));
      const listingsByProduct = new Map<number, typeof allListings>();
      for (const l of allListings) {
        const list = listingsByProduct.get(l.productId) || [];
        list.push(l);
        listingsByProduct.set(l.productId, list);
      }

      const enriched = allProducts.map((p) => {
        const pListings = (listingsByProduct.get(p.id) || []).sort(
          (a, b) => a.currentPriceInr - b.currentPriceInr,
        );
        const bestListing = pListings[0];
        const bestStore = bestListing ? storeMap.get(bestListing.storeId) : undefined;
        const deal = dealByProduct.get(p.id);
        const verdict = computeBuyVerdict({
          currentBestInr: p.currentBestInr,
          lowestEverInr: p.lowestEverInr,
          highestEverInr: p.highestEverInr,
          avg90dInr: p.avg90dInr,
          claimedMrpInr: bestListing?.claimedMrpInr ?? p.mrpInr,
        });

        return {
          id: p.id,
          slug: p.slug,
          title: p.title,
          brand: p.brand,
          modelNumber: p.modelNumber,
          category: p.category,
          imageUrl: p.imageUrl,
          mrpInr: p.mrpInr,
          currentBestInr: p.currentBestInr,
          lowestEverInr: p.lowestEverInr,
          avg90dInr: p.avg90dInr,
          rating: p.rating,
          storeCount: pListings.length,
          bestStoreName: bestStore?.name || 'Amazon.in',
          bestStoreSlug: bestStore?.slug || 'amazon',
          dropPercent: deal?.dropPercent ?? Math.max(0, Math.round(((p.avg90dInr - p.currentBestInr) / p.avg90dInr) * 100)),
          isLowestEver: deal?.isLowestEver ?? p.currentBestInr <= p.lowestEverInr * 1.02,
          isFakeDiscount: deal?.isFakeDiscount ?? false,
          trustScore: deal?.trustScore ?? 88,
          verdict: verdict.verdict,
          verdictReason: verdict.reason,
        };
      });

      const heroDrops = enriched
        .filter((item) => !item.isFakeDiscount && (item.isLowestEver || item.verdict === 'Great Deal'))
        .sort((a, b) => b.dropPercent - a.dropPercent)
        .slice(0, 6);

      const categoryCounts = enriched.reduce<Record<string, number>>((acc, item) => {
        acc[item.category] = (acc[item.category] || 0) + 1;
        return acc;
      }, {});

      const categoryOrder = [
        'Mobiles',
        'Laptops',
        'Monitors',
        'Audio',
        'Appliances',
        'Home',
        'Fashion',
        'Beauty',
      ];
      const byCategory = new Map<string, typeof enriched>();
      for (const item of enriched) {
        const list = byCategory.get(item.category) || [];
        list.push(item);
        byCategory.set(item.category, list);
      }
      const featuredCatalog: typeof enriched = [];
      for (let round = 0; round < 2; round++) {
        for (const cat of categoryOrder) {
          const list = byCategory.get(cat);
          if (list && list[round]) {
            featuredCatalog.push(list[round]);
          }
        }
      }

      return res.json({
        stats: {
          trackedProducts: allProducts.length,
          activeStores: allStores.filter((s) => s.commerceType === 'ecommerce').length,
          lowestEverCount: enriched.filter((p) => p.isLowestEver && !p.isFakeDiscount).length,
          flaggedFakeCount: enriched.filter((p) => p.isFakeDiscount).length,
        },
        stores: allStores.filter((s) => s.commerceType === 'ecommerce'),
        ecommerceStores: allStores.filter((s) => s.commerceType === 'ecommerce'),
        adapters: getAdapterRegistryStatus(),
        categoryCounts,
        heroDrops,
        featuredCatalog,
        flaggedShowcase: enriched.filter((p) => p.isFakeDiscount).slice(0, 3),
      });
    } catch (err) {
      console.error('Home feed failed:', err);
      return res.status(500).json({ error: 'Unable to load DropRadar catalog right now.' });
    }
  });

  // Smart Search + URL Resolution endpoint
  app.get('/api/search', async (req, res) => {
    try {
      await ensureDatabaseSeeded();

      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : 'All';
      const storeSlug = typeof req.query.store === 'string' ? req.query.store.trim() : 'all';
      const verdictFilter = typeof req.query.verdict === 'string' ? req.query.verdict.trim() : 'all';
      const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'relevance';

      const parsedUrl = q ? parseSearchInput(q) : null;

      // Exact SKU match if URL pasted
      if (parsedUrl?.isUrl && parsedUrl.extractedSku) {
        const matchedListing = await db
          .select()
          .from(storeListings)
          .where(ilike(storeListings.externalSku, parsedUrl.extractedSku))
          .limit(1);

        if (matchedListing.length > 0) {
          const [matchedProduct] = await db
            .select()
            .from(products)
            .where(eq(products.id, matchedListing[0].productId))
            .limit(1);

          if (matchedProduct) {
            return res.json({
              query: q,
              urlAnalysis: parsedUrl,
              exactMatchSlug: matchedProduct.slug,
              results: [],
            });
          }
        }
      }

      const conditions = [];
      if (category && category !== 'All') {
        conditions.push(eq(products.category, category));
      }

      const rawKeywords =
        parsedUrl?.isUrl && parsedUrl.extractedKeywords.length > 0
          ? parsedUrl.extractedKeywords
          : q
              .toLowerCase()
              .split(/\s+/)
              .map((w) => w.trim())
              .filter((w) => w.length > 1);

      const keywords = rawKeywords.filter((w) => !['for', 'the', 'and', 'with', 'best', 'buy'].includes(w));

      if (keywords.length > 0) {
        const expandTerm = (kw: string): string[] => {
          const variants = new Set<string>([kw]);
          if (kw.endsWith('ies') && kw.length > 4) variants.add(`${kw.slice(0, -3)}y`);
          if (kw.endsWith('es') && kw.length > 4) variants.add(kw.slice(0, -2));
          if (kw.endsWith('s') && kw.length > 3 && !kw.endsWith('ss')) variants.add(kw.slice(0, -1));
          if (kw === 'tshirt' || kw === 'tshirts') variants.add('t-shirt');
          if (kw === 't-shirt' || kw === 't-shirts') variants.add('tshirt');
          if (kw === 'fridge' || kw === 'fridges') variants.add('refrigerator');
          if (kw === 'specs' || kw === 'sunglasses') variants.add('sunglass');
          if (kw === 'earphone' || kw === 'earphones') variants.add('earbuds');
          if (kw === 'perfume' || kw === 'perfumes') {
            variants.add('parfum');
            variants.add('fragrance');
            variants.add('toilette');
          }
          if (kw === 'shoe' || kw === 'shoes') variants.add('sneaker');
          if (kw === 'bag' || kw === 'bags') {
            variants.add('handbag');
            variants.add('backpack');
          }
          return [...variants];
        };

        const keywordConds = keywords.map((kw) => {
          const mappedCat = mapSynonymToCategory(kw);
          const terms = expandTerm(kw);
          const fieldMatches = terms.flatMap((term) => [
            ilike(products.title, `%${term}%`),
            ilike(products.brand, `%${term}%`),
            ilike(products.modelNumber, `%${term}%`),
            ilike(products.category, `%${term}%`),
            ilike(products.description, `%${term}%`),
          ]);
          if (mappedCat) {
            fieldMatches.push(eq(products.category, mappedCat));
          }
          return or(...fieldMatches)!;
        });

        if (parsedUrl?.isUrl) {
          conditions.push(or(...keywordConds)!);
        } else {
          conditions.push(and(...keywordConds)!);
        }
      }

      let matchedProducts =
        conditions.length > 0
          ? await db.select().from(products).where(and(...conditions))
          : await db.select().from(products);

      // If no exact/AND match found for a specific model search (e.g. "iqoo neo 10" or a new model),
      // auto-resolve & persist across Indian stores on-demand so users never hit an empty dead end.
      if (matchedProducts.length === 0 && q.length >= 3 && (!category || category === 'All')) {
        if (!isGenericBrowseQuery(keywords)) {
          const createdId = await resolveAndPersistDynamicProduct(
            parsedUrl?.isUrl && parsedUrl.extractedKeywords.length > 0
              ? parsedUrl.extractedKeywords.join(' ')
              : q,
          );
          if (createdId) {
            matchedProducts = await db.select().from(products).where(eq(products.id, createdId));
          }
        }
      }

      const allStores = await db.select().from(stores);
      const storeMap = new Map(allStores.map((s) => [s.id, s]));

      const productIds = matchedProducts.map((p) => p.id);
      const listings =
        productIds.length > 0
          ? await db.select().from(storeListings).where(inArray(storeListings.productId, productIds))
          : [];
      const dealRows =
        productIds.length > 0
          ? await db.select().from(deals).where(inArray(deals.productId, productIds))
          : [];

      const dealByProduct = new Map(dealRows.map((d) => [d.productId, d]));
      const listingsByProduct = new Map<number, typeof listings>();
      for (const l of listings) {
        const arr = listingsByProduct.get(l.productId) || [];
        arr.push(l);
        listingsByProduct.set(l.productId, arr);
      }

      let results = matchedProducts
        .map((p) => {
          const pListings = (listingsByProduct.get(p.id) || []).sort(
            (a, b) => a.currentPriceInr - b.currentPriceInr,
          );
          const hasRequestedStore =
            storeSlug === 'all' ||
            pListings.some((l) => storeMap.get(l.storeId)?.slug === storeSlug);
          if (!hasRequestedStore) return null;

          const bestListing = pListings[0];
          const bestStore = bestListing ? storeMap.get(bestListing.storeId) : undefined;
          const deal = dealByProduct.get(p.id);
          const verdict = computeBuyVerdict({
            currentBestInr: p.currentBestInr,
            lowestEverInr: p.lowestEverInr,
            highestEverInr: p.highestEverInr,
            avg90dInr: p.avg90dInr,
            claimedMrpInr: bestListing?.claimedMrpInr ?? p.mrpInr,
          });

          if (verdictFilter !== 'all' && verdict.verdict !== verdictFilter) return null;

          return {
            id: p.id,
            slug: p.slug,
            title: p.title,
            brand: p.brand,
            modelNumber: p.modelNumber,
            category: p.category,
            imageUrl: p.imageUrl,
            mrpInr: p.mrpInr,
            currentBestInr: p.currentBestInr,
            lowestEverInr: p.lowestEverInr,
            avg90dInr: p.avg90dInr,
            rating: p.rating,
            storeCount: pListings.length,
            bestStoreName: bestStore?.name || 'Amazon.in',
            bestStoreSlug: bestStore?.slug || 'amazon',
            dropPercent: deal?.dropPercent ?? Math.max(0, Math.round(((p.avg90dInr - p.currentBestInr) / p.avg90dInr) * 100)),
            isLowestEver: deal?.isLowestEver ?? p.currentBestInr <= p.lowestEverInr * 1.02,
            isFakeDiscount: deal?.isFakeDiscount ?? false,
            trustScore: deal?.trustScore ?? 85,
            verdict: verdict.verdict,
            verdictReason: verdict.reason,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (sort === 'price_asc') {
        results.sort((a, b) => a.currentBestInr - b.currentBestInr);
      } else if (sort === 'price_desc') {
        results.sort((a, b) => b.currentBestInr - a.currentBestInr);
      } else if (sort === 'drop_desc') {
        results.sort((a, b) => b.dropPercent - a.dropPercent);
      } else if (keywords.length > 0) {
        const fullPhrase = q.toLowerCase();
        const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const scoreItem = (item: (typeof results)[number]) => {
          const titleLower = item.title.toLowerCase();
          const brandLower = item.brand.toLowerCase();
          const catLower = item.category.toLowerCase();
          let score = 0;
          if (fullPhrase.length >= 2 && titleLower.includes(fullPhrase)) score += 100;
          for (const kw of keywords) {
            const stem = kw.endsWith('s') && kw.length > 3 ? kw.slice(0, -1) : kw;
            const exactWordRx = new RegExp(`\\b${escapeRx(stem)}s?\\b`, 'i');
            if (exactWordRx.test(item.title)) {
              score += 70;
            } else if (titleLower.includes(stem)) {
              score += 25;
            }
            if (brandLower.includes(stem) || item.modelNumber.toLowerCase().includes(stem)) {
              score += 35;
            }
            if (catLower === stem || mapSynonymToCategory(kw) === item.category) {
              score += 15;
            }
          }
          return score;
        };
        results.sort((a, b) => scoreItem(b) - scoreItem(a));
      }

      return res.json({
        query: q,
        urlAnalysis: parsedUrl,
        exactMatchSlug: null,
        results,
      });
    } catch (err) {
      console.error('Search failed:', err);
      return res.status(500).json({ error: 'Search service encountered an error.' });
    }
  });

  // Product detail + price history + buy verdict + fake discount detection
  app.get('/api/products/:slug', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await ensureDatabaseSeeded();

      const slug = req.params.slug;
      const range = typeof req.query.range === 'string' ? req.query.range.toLowerCase() : '90d';

      const found = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
      if (!found.length) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      const product = found[0];

      const allStores = await db.select().from(stores);
      const storeMap = new Map(allStores.map((s) => [s.id, s]));

      const rawListings = await db
        .select()
        .from(storeListings)
        .where(eq(storeListings.productId, product.id))
        .orderBy(asc(storeListings.currentPriceInr));

      const listings = rawListings.map((l, idx) => {
        const st = storeMap.get(l.storeId);
        return {
          ...l,
          isBestPrice: idx === 0,
          store: st
            ? { id: st.id, slug: st.slug, name: st.name, domain: st.domain, accentColor: st.accentColor }
            : null,
        };
      });

      const primaryListing = listings[0];
      const daysBack =
        range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : range === '1y' ? 365 : 730;
      const cutoff = new Date(Date.now() - daysBack * 86400_000);

      const snapshotConditions = [
        eq(priceSnapshots.productId, product.id),
        gte(priceSnapshots.recordedAt, cutoff),
      ];
      if (primaryListing) {
        snapshotConditions.push(eq(priceSnapshots.listingId, primaryListing.id));
      }

      const historyRows = await db
        .select()
        .from(priceSnapshots)
        .where(and(...snapshotConditions))
        .orderBy(asc(priceSnapshots.recordedAt));

      const allPrimarySnaps = primaryListing
        ? await db
            .select()
            .from(priceSnapshots)
            .where(eq(priceSnapshots.listingId, primaryListing.id))
            .orderBy(asc(priceSnapshots.recordedAt))
        : historyRows;

      const buyVerdict = computeBuyVerdict({
        currentBestInr: product.currentBestInr,
        lowestEverInr: product.lowestEverInr,
        highestEverInr: product.highestEverInr,
        avg90dInr: product.avg90dInr,
        claimedMrpInr: primaryListing?.claimedMrpInr ?? product.mrpInr,
      });

      const fakeDiscount = detectFakeDiscount(
        product.currentBestInr,
        primaryListing?.claimedMrpInr ?? product.mrpInr,
        product.avg90dInr,
        allPrimarySnaps,
      );

      // Check user's active alert & wishlist state
      let userAlert = null;
      let isWishlisted = false;
      if (req.authUser) {
        const foundAlerts = await db
          .select()
          .from(alerts)
          .where(and(eq(alerts.userId, req.authUser.id), eq(alerts.productId, product.id)))
          .limit(1);
        userAlert = foundAlerts[0] || null;

        const foundWish = await db
          .select()
          .from(wishlistItems)
          .where(and(eq(wishlistItems.userId, req.authUser.id), eq(wishlistItems.productId, product.id)))
          .limit(1);
        isWishlisted = foundWish.length > 0;
      }

      // Related products in same category
      const relatedRows = await db
        .select()
        .from(products)
        .where(eq(products.category, product.category))
        .limit(5);

      return res.json({
        product,
        listings,
        history: historyRows.map((h) => ({
          id: h.id,
          priceInr: h.priceInr,
          claimedMrpInr: h.claimedMrpInr,
          saleEvent: h.saleEvent,
          recordedAt: h.recordedAt,
        })),
        buyVerdict,
        fakeDiscount,
        userAlert,
        isWishlisted,
        related: relatedRows.filter((r) => r.id !== product.id).slice(0, 4),
      });
    } catch (err) {
      console.error('Product detail failed:', err);
      return res.status(500).json({ error: 'Unable to load product details.' });
    }
  });

  // User Alerts routes (Phase 1 quick alert + management)
  app.get('/api/alerts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userAlerts = await db
        .select()
        .from(alerts)
        .where(eq(alerts.userId, req.authUser!.id))
        .orderBy(desc(alerts.createdAt));

      const pIds = userAlerts.map((a) => a.productId);
      const matchedProducts =
        pIds.length > 0 ? await db.select().from(products).where(inArray(products.id, pIds)) : [];
      const pMap = new Map(matchedProducts.map((p) => [p.id, p]));

      return res.json({
        alerts: userAlerts.map((a) => ({
          ...a,
          product: pMap.get(a.productId) || null,
        })),
      });
    } catch (err) {
      console.error('Get alerts failed:', err);
      return res.status(500).json({ error: 'Failed to load alerts.' });
    }
  });

  app.post('/api/alerts', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createAlertSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid alert details.' });
    }
    try {
      const { productId, alertType, targetPriceInr, notifyEmail, notifyPush } = parsed.data;
      const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
      if (!prod) return res.status(404).json({ error: 'Product not found.' });

      const existing = await db
        .select()
        .from(alerts)
        .where(and(eq(alerts.userId, req.authUser!.id), eq(alerts.productId, productId)))
        .limit(1);

      const triggeredNow =
        alertType === 'target_price' &&
        typeof targetPriceInr === 'number' &&
        prod.currentBestInr <= targetPriceInr;

      if (existing.length > 0) {
        const [updated] = await db
          .update(alerts)
          .set({
            alertType,
            targetPriceInr: alertType === 'target_price' ? targetPriceInr ?? prod.currentBestInr : null,
            notifyEmail: notifyEmail ?? true,
            notifyPush: notifyPush ?? true,
            isPaused: false,
            triggeredAt: triggeredNow ? new Date() : null,
          })
          .where(eq(alerts.id, existing[0].id))
          .returning();

        if (triggeredNow) {
          const [log] = await db
            .insert(notificationLogs)
            .values({
              userId: req.authUser!.id,
              alertId: updated.id,
              productId: prod.id,
              productSlug: prod.slug,
              title: `Target Reached: ${prod.brand}`,
              newPriceInr: prod.currentBestInr,
              oldPriceInr: prod.mrpInr,
              isRead: false,
              channel: 'linked_devices',
              status: 'sent',
              message: `${prod.title} is already at ₹${prod.currentBestInr.toLocaleString('en-IN')}, meeting your target.`,
            })
            .returning();
          broadcastToUserDevices(req.authUser!.id, {
            id: log.id,
            productId: prod.id,
            productSlug: prod.slug,
            title: log.title,
            message: log.message,
            oldPriceInr: prod.mrpInr,
            newPriceInr: prod.currentBestInr,
            sentAt: log.sentAt.toISOString(),
          });
        }
        return res.json({ alert: updated, triggeredNow });
      }

      const [created] = await db
        .insert(alerts)
        .values({
          userId: req.authUser!.id,
          productId,
          alertType,
          targetPriceInr: alertType === 'target_price' ? targetPriceInr ?? Math.round(prod.currentBestInr * 0.92) : null,
          notifyEmail: notifyEmail ?? true,
          notifyPush: notifyPush ?? true,
          triggeredAt: triggeredNow ? new Date() : null,
        })
        .returning();

      if (triggeredNow) {
        const [log] = await db
          .insert(notificationLogs)
          .values({
            userId: req.authUser!.id,
            alertId: created.id,
            productId: prod.id,
            productSlug: prod.slug,
            title: `Target Reached: ${prod.brand}`,
            newPriceInr: prod.currentBestInr,
            oldPriceInr: prod.mrpInr,
            isRead: false,
            channel: 'linked_devices',
            status: 'sent',
            message: `${prod.title} is already at ₹${prod.currentBestInr.toLocaleString('en-IN')}, meeting your target.`,
          })
          .returning();
        broadcastToUserDevices(req.authUser!.id, {
          id: log.id,
          productId: prod.id,
          productSlug: prod.slug,
          title: log.title,
          message: log.message,
          oldPriceInr: prod.mrpInr,
          newPriceInr: prod.currentBestInr,
          sentAt: log.sentAt.toISOString(),
        });
      }

      return res.status(201).json({ alert: created, triggeredNow });
    } catch (err) {
      console.error('Create alert failed:', err);
      return res.status(500).json({ error: 'Failed to save price alert.' });
    }
  });

  app.post('/api/alerts/:id/test-drop', requireAuth, async (req: AuthRequest, res) => {
    const alertId = Number(req.params.id);
    if (!Number.isInteger(alertId)) return res.status(400).json({ error: 'Invalid alert ID.' });
    try {
      const [al] = await db
        .select()
        .from(alerts)
        .where(and(eq(alerts.id, alertId), eq(alerts.userId, req.authUser!.id)))
        .limit(1);
      if (!al) return res.status(404).json({ error: 'Alert not found.' });

      const result = await simulateAndBroadcastPriceDrop(al.productId, 8);
      if (!result) return res.status(404).json({ error: 'Product listings not found.' });
      return res.json({ triggered: true, ...result });
    } catch (err) {
      console.error('Test price drop failed:', err);
      return res.status(500).json({ error: 'Failed to dispatch price drop alert.' });
    }
  });

  app.post('/api/products/:id/simulate-drop', requireAuth, async (req: AuthRequest, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    try {
      // Ensure user has either an alert or watchlist entry on this product
      const [al] = await db
        .select()
        .from(alerts)
        .where(and(eq(alerts.userId, req.authUser!.id), eq(alerts.productId, productId)))
        .limit(1);
      const [wl] = await db
        .select()
        .from(wishlistItems)
        .where(and(eq(wishlistItems.userId, req.authUser!.id), eq(wishlistItems.productId, productId)))
        .limit(1);

      if (!al && !wl) {
        await db.insert(alerts).values({
          userId: req.authUser!.id,
          productId,
          alertType: 'any_drop',
          notifyEmail: true,
          notifyPush: true,
        });
      }

      const result = await simulateAndBroadcastPriceDrop(productId, 8);
      if (!result) return res.status(404).json({ error: 'Product not found.' });
      return res.json({ triggered: true, ...result });
    } catch (err) {
      console.error('Simulate drop failed:', err);
      return res.status(500).json({ error: 'Unable to trigger drop notification.' });
    }
  });

  app.patch('/api/alerts/:id', requireAuth, async (req: AuthRequest, res) => {
    const alertId = Number(req.params.id);
    if (!Number.isInteger(alertId)) return res.status(400).json({ error: 'Invalid alert ID.' });
    const parsed = updateAlertSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid update payload.' });

    try {
      const [updated] = await db
        .update(alerts)
        .set(parsed.data)
        .where(and(eq(alerts.id, alertId), eq(alerts.userId, req.authUser!.id)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Alert not found.' });
      return res.json({ alert: updated });
    } catch (err) {
      console.error('Update alert failed:', err);
      return res.status(500).json({ error: 'Failed to update alert.' });
    }
  });

  app.delete('/api/alerts/:id', requireAuth, async (req: AuthRequest, res) => {
    const alertId = Number(req.params.id);
    if (!Number.isInteger(alertId)) return res.status(400).json({ error: 'Invalid alert ID.' });
    try {
      const deleted = await db
        .delete(alerts)
        .where(and(eq(alerts.id, alertId), eq(alerts.userId, req.authUser!.id)))
        .returning();
      if (!deleted.length) return res.status(404).json({ error: 'Alert not found.' });
      return res.json({ deleted: true });
    } catch (err) {
      console.error('Delete alert failed:', err);
      return res.status(500).json({ error: 'Failed to delete alert.' });
    }
  });

  // Linked Devices & Real-Time Multi-Device Notifications
  app.get('/api/devices', requireAuth, async (req: AuthRequest, res) => {
    try {
      const devices = await db
        .select()
        .from(linkedDevices)
        .where(eq(linkedDevices.userId, req.authUser!.id))
        .orderBy(desc(linkedDevices.lastSeenAt));
      return res.json({ devices });
    } catch (err) {
      console.error('List devices failed:', err);
      return res.status(500).json({ error: 'Failed to load linked devices.' });
    }
  });

  app.post('/api/devices/register', requireAuth, async (req: AuthRequest, res) => {
    const parsed = deviceRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid device registration payload.' });
    }
    try {
      const { deviceId, deviceName, platform, notificationsEnabled } = parsed.data;
      const existing = await db
        .select()
        .from(linkedDevices)
        .where(and(eq(linkedDevices.userId, req.authUser!.id), eq(linkedDevices.deviceId, deviceId)))
        .limit(1);

      if (existing.length > 0) {
        const [updated] = await db
          .update(linkedDevices)
          .set({
            deviceName,
            platform: platform || existing[0].platform,
            notificationsEnabled: notificationsEnabled ?? existing[0].notificationsEnabled,
            lastSeenAt: new Date(),
          })
          .where(eq(linkedDevices.id, existing[0].id))
          .returning();
        return res.json({ device: updated });
      }

      const [created] = await db
        .insert(linkedDevices)
        .values({
          userId: req.authUser!.id,
          deviceId,
          deviceName,
          platform: platform || 'web',
          notificationsEnabled: notificationsEnabled ?? true,
        })
        .returning();
      return res.status(201).json({ device: created });
    } catch (err) {
      console.error('Register device failed:', err);
      return res.status(500).json({ error: 'Failed to link device.' });
    }
  });

  app.delete('/api/devices/:id', requireAuth, async (req: AuthRequest, res) => {
    const devId = Number(req.params.id);
    if (!Number.isInteger(devId)) return res.status(400).json({ error: 'Invalid device ID.' });
    try {
      const deleted = await db
        .delete(linkedDevices)
        .where(and(eq(linkedDevices.id, devId), eq(linkedDevices.userId, req.authUser!.id)))
        .returning();
      if (!deleted.length) return res.status(404).json({ error: 'Device not found.' });
      return res.json({ deleted: true });
    } catch (err) {
      console.error('Remove device failed:', err);
      return res.status(500).json({ error: 'Failed to unlink device.' });
    }
  });

  app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const logs = await db
        .select()
        .from(notificationLogs)
        .where(eq(notificationLogs.userId, req.authUser!.id))
        .orderBy(desc(notificationLogs.sentAt))
        .limit(30);
      return res.json({
        unreadCount: logs.filter((l) => !l.isRead).length,
        notifications: logs,
      });
    } catch (err) {
      console.error('Get notifications failed:', err);
      return res.status(500).json({ error: 'Failed to load notifications.' });
    }
  });

  app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      await db
        .update(notificationLogs)
        .set({ isRead: true })
        .where(eq(notificationLogs.userId, req.authUser!.id));
      return res.json({ ok: true });
    } catch (err) {
      console.error('Mark read failed:', err);
      return res.status(500).json({ error: 'Failed to update notifications.' });
    }
  });

  app.get('/api/notifications/stream', requireAuth, (req: AuthRequest, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const userId = req.authUser!.id;
    res.write(`data: ${JSON.stringify({ type: 'connected', userId })}\n\n`);

    const unsubscribe = subscribeUserNotifications(userId, (event) => {
      res.write(`event: price_drop\ndata: ${JSON.stringify(event)}\n\n`);
    });

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // Wishlist toggle
  app.get('/api/wishlist', requireAuth, async (req: AuthRequest, res) => {
    try {
      const items = await db
        .select()
        .from(wishlistItems)
        .where(eq(wishlistItems.userId, req.authUser!.id))
        .orderBy(desc(wishlistItems.createdAt));

      const pIds = items.map((i) => i.productId);
      const matched =
        pIds.length > 0 ? await db.select().from(products).where(inArray(products.id, pIds)) : [];
      const pMap = new Map(matched.map((p) => [p.id, p]));

      return res.json({
        items: items.map((i) => ({
          ...i,
          product: pMap.get(i.productId) || null,
        })),
      });
    } catch (err) {
      console.error('Get wishlist failed:', err);
      return res.status(500).json({ error: 'Failed to load watchlist.' });
    }
  });

  app.post('/api/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    try {
      const existing = await db
        .select()
        .from(wishlistItems)
        .where(and(eq(wishlistItems.userId, req.authUser!.id), eq(wishlistItems.productId, productId)))
        .limit(1);

      if (existing.length > 0) {
        await db.delete(wishlistItems).where(eq(wishlistItems.id, existing[0].id));
        return res.json({ wishlisted: false });
      }

      const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
      if (!prod) return res.status(404).json({ error: 'Product not found.' });

      await db.insert(wishlistItems).values({
        userId: req.authUser!.id,
        productId,
        savedPriceInr: prod.currentBestInr,
      });
      return res.json({ wishlisted: true });
    } catch (err) {
      console.error('Toggle wishlist failed:', err);
      return res.status(500).json({ error: 'Failed to update watchlist.' });
    }
  });

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DropRadar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
