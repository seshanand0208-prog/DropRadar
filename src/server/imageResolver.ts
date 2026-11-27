// src/server/imageResolver.ts
import fs from 'fs';
import path from 'path';

export type ImageCategoryKey =
  | 'Mobiles'
  | 'Laptops'
  | 'Monitors'
  | 'Audio'
  | 'Appliances'
  | 'Home'
  | 'Fashion'
  | 'Beauty';

const FALLBACK_IMAGE_FILES: Record<ImageCategoryKey, string> = {
  Mobiles: 'src/assets/images/product_flagship_smartphone_1795681539038.jpg',
  Laptops: 'src/assets/images/product_ultrabook_laptop_1795681540321.jpg',
  Monitors: 'src/assets/images/product_ultrabook_laptop_1795681540321.jpg',
  Audio: 'src/assets/images/product_wireless_audio_1795681540754.jpg',
  Appliances: 'src/assets/images/product_home_appliance_1795681540486.jpg',
  Home: 'src/assets/images/product_home_appliance_1795681540486.jpg',
  Fashion: 'src/assets/images/product_fashion_sneakers_1795681541419.jpg',
  Beauty: 'src/assets/images/product_beauty_skincare_1795681541636.jpg',
};

const CACHE_DIR = path.resolve(process.cwd(), '.cache', 'product-images');
const MAX_MEM_CACHE = 400;

interface CachedImage {
  buf: Buffer;
  contentType: string;
  isFallback: boolean;
}

const memCache = new Map<string, CachedImage>();
const inFlight = new Map<string, Promise<CachedImage>>();

function setMemCache(key: string, value: CachedImage) {
  if (memCache.size >= MAX_MEM_CACHE) {
    const oldestKey = memCache.keys().next().value;
    if (oldestKey) memCache.delete(oldestKey);
  }
  memCache.set(key, value);
}

export function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || 'product';
}

export function normalizeCategoryKey(raw: string): ImageCategoryKey {
  if (
    raw === 'Mobiles' ||
    raw === 'Laptops' ||
    raw === 'Monitors' ||
    raw === 'Audio' ||
    raw === 'Appliances' ||
    raw === 'Home' ||
    raw === 'Fashion' ||
    raw === 'Beauty'
  ) {
    return raw;
  }
  return 'Mobiles';
}

export function buildProductImageQuery(title: string, brand?: string): string {
  // Strip parenthetical specs/colors/capacities while preserving short model identifiers like (2a)
  let cleaned = title
    .replace(/\([^)]*(?:\b(?:GB|TB|RAM|SSD|ml|kg|inch|Star|Ton|Black|White|Blue|Grey|Silver|Green|Pink|Gold|Red|Titanium|Ultramarine|Obsidian|Midnight|Graphite)\b|,)[^)]*\)/gi, ' ')
    .replace(/\b(4GB|6GB|8GB|12GB|16GB|24GB|32GB|64GB|128GB|256GB|512GB|1TB|2TB)\b/gi, ' ')
    .replace(/\b(15ml|30ml|50ml|100ml|150ml|200ml|250ml|500ml|100g|200g|500g)\b/gi, ' ')
    .replace(/\b(Titanium Gray|Ultramarine|Obsidian|Midnight|Starlight|Graphite|Phantom Black|Natural Titanium)\b/gi, ' ')
    .replace(/[()|/—–]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (brand && brand.trim().length > 1) {
    const b = brand.trim();
    if (!cleaned.toLowerCase().includes(b.toLowerCase())) {
      cleaned = `${b} ${cleaned}`;
    }
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  return (
    words
      .slice(0, 6)
      .join(' ')
      .replace(/[&,\-]+$/g, '')
      .trim()
      .slice(0, 90) || 'product'
  );
}

export function buildProductImageUrl(
  slug: string,
  title: string,
  brand: string,
  categoryKey: string,
): string {
  const safeSlug = sanitizeSlug(slug);
  const query = buildProductImageQuery(title, brand);
  const cat = normalizeCategoryKey(categoryKey);
  return `/api/product-image?slug=${encodeURIComponent(safeSlug)}&q=${encodeURIComponent(query)}&cat=${encodeURIComponent(cat)}`;
}

function readLocalFallback(categoryKey: ImageCategoryKey): CachedImage {
  const relPath = FALLBACK_IMAGE_FILES[categoryKey] || FALLBACK_IMAGE_FILES.Mobiles;
  const candidates = [
    path.resolve(process.cwd(), relPath),
    path.resolve(process.cwd(), 'dist', relPath),
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return {
        buf: fs.readFileSync(filePath),
        contentType: 'image/jpeg',
        isFallback: true,
      };
    }
  }

  // Minimal 1x1 transparent PNG fallback if static files were absent
  const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  );
  return { buf: tinyPng, contentType: 'image/png', isFallback: true };
}

const CACHE_VERSION = 2;

async function fetchBingThumb(query: string, host: 'tse2.mm.bing.net' | 'tse3.mm.bing.net'): Promise<CachedImage | null> {
  const cleanQ = query.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 90);
  if (!cleanQ) return null;

  // SSRF-safe fixed host + path construction; preserve natural aspect ratio without c=7 cropping
  const targetUrl = `https://${host}/th?q=${encodeURIComponent(cleanQ)}&w=700&h=700&rs=1&p=0`;
  try {
    const response = await fetch(targetUrl, {
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/jpeg,image/*,*/*;q=0.8',
      },
    });
    if (!response.ok) return null;

    const ct = (response.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    if (!ct.startsWith('image/')) return null;

    const arrayBuf = await response.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length < 2500) return null;

    return { buf, contentType: ct, isFallback: false };
  } catch {
    return null;
  }
}

async function fetchAndCacheProductImage(
  safeSlug: string,
  cleanQuery: string,
  categoryKey: ImageCategoryKey,
): Promise<CachedImage> {
  const diskFile = path.join(CACHE_DIR, `${safeSlug}.bin`);
  const diskMeta = path.join(CACHE_DIR, `${safeSlug}.json`);

  try {
    if (fs.existsSync(diskFile) && fs.existsSync(diskMeta)) {
      const metaRaw = JSON.parse(fs.readFileSync(diskMeta, 'utf8')) as {
        contentType?: string;
        q?: string;
        v?: number;
      };
      if (
        metaRaw.v === CACHE_VERSION &&
        metaRaw.q === cleanQuery &&
        metaRaw.contentType?.startsWith('image/')
      ) {
        const buf = fs.readFileSync(diskFile);
        if (buf.length >= 2500) {
          const hit: CachedImage = { buf, contentType: metaRaw.contentType, isFallback: false };
          setMemCache(`${safeSlug}::${cleanQuery}`, hit);
          return hit;
        }
      }
    }
  } catch {
    // Ignore corrupt disk cache entry and refetch
  }

  const words = cleanQuery.split(/\s+/).filter(Boolean);
  const candidateQueries: string[] = [];
  if (cleanQuery) candidateQueries.push(cleanQuery);
  if (words.length > 4) candidateQueries.push(words.slice(0, 4).join(' '));
  if (words.length > 3) candidateQueries.push(words.slice(0, 3).join(' '));
  if (words.length > 2) candidateQueries.push(words.slice(0, 2).join(' '));

  const uniqueCandidates = Array.from(new Set(candidateQueries));

  let resolved: CachedImage | null = null;
  for (const candidate of uniqueCandidates) {
    resolved = await fetchBingThumb(candidate, 'tse2.mm.bing.net');
    if (resolved) break;
  }

  if (!resolved && uniqueCandidates[0]) {
    resolved = await fetchBingThumb(uniqueCandidates[0], 'tse3.mm.bing.net');
  }

  if (resolved) {
    setMemCache(`${safeSlug}::${cleanQuery}`, resolved);
    fs.promises
      .mkdir(CACHE_DIR, { recursive: true })
      .then(() =>
        Promise.all([
          fs.promises.writeFile(diskFile, resolved!.buf),
          fs.promises.writeFile(
            diskMeta,
            JSON.stringify({ v: CACHE_VERSION, contentType: resolved!.contentType, q: cleanQuery }),
          ),
        ]),
      )
      .catch(() => {
        // Disk cache write is best-effort
      });
    return resolved;
  }

  return readLocalFallback(categoryKey);
}

export async function resolveProductImageBuffer(
  rawSlug: string,
  rawQuery: string,
  rawCategory: string,
): Promise<CachedImage> {
  const safeSlug = sanitizeSlug(rawSlug || rawQuery || 'product');
  const cleanQuery = buildProductImageQuery(rawQuery || safeSlug.replace(/-/g, ' '));
  const categoryKey = normalizeCategoryKey(rawCategory);
  const cacheKey = `${safeSlug}::${cleanQuery}`;

  const cached = memCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = inFlight.get(cacheKey);
  if (existingPromise) return existingPromise;

  const work = fetchAndCacheProductImage(safeSlug, cleanQuery, categoryKey).finally(() => {
    inFlight.delete(cacheKey);
  });
  inFlight.set(cacheKey, work);
  return work;
}
