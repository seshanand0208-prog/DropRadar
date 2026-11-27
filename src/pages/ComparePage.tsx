// src/pages/ComparePage.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  CheckCircle2,
  ExternalLink,
  Package,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ProductCardItem, ProductDetailResponse } from '../types';
import { formatInr } from '../shared/verdict';
import { useTheme } from '../context/ThemeContext';

const POPULAR_MATCHUPS = [
  {
    label: 'iPhone 16 vs Galaxy S24 Ultra',
    a: 'apple-iphone-16-128gb-ultramarine',
    b: 'samsung-galaxy-s24-ultra-5g-256gb',
  },
  {
    label: 'iQOO Neo 10 vs OnePlus 13R',
    a: 'iqoo-neo-10-5g-256gb',
    b: 'oneplus-13r-5g-12gb-256gb',
  },
  {
    label: 'ASUS TUF A15 vs Lenovo LOQ 15',
    a: 'asus-tuf-gaming-a15-rtx4060-laptop',
    b: 'lenovo-loq-15-rtx4050-gaming-laptop',
  },
  {
    label: 'Sony WH-1000XM5 vs AirPods Pro 2',
    a: 'sony-wh-1000xm5-anc-headphones',
    b: 'apple-airpods-pro-2nd-gen-usbc',
  },
];

interface AspectWinner {
  aspect: string;
  winner: 'a' | 'b' | 'tie';
  detail: string;
  scoreA: number;
  scoreB: number;
  maxScore: number;
}

function evaluateComparisonVerdict(
  a: ProductDetailResponse,
  b: ProductDetailResponse,
) {
  const aspects: AspectWinner[] = [];

  // 1. Price & Real Savings (max 25 pts)
  const dropPctA = Math.max(0, Math.round(((a.product.avg90dInr - a.product.currentBestInr) / Math.max(1, a.product.avg90dInr)) * 100));
  const dropPctB = Math.max(0, Math.round(((b.product.avg90dInr - b.product.currentBestInr) / Math.max(1, b.product.avg90dInr)) * 100));
  let pScoreA = 12 + Math.min(8, Math.round(dropPctA * 0.6));
  let pScoreB = 12 + Math.min(8, Math.round(dropPctB * 0.6));
  if (a.product.currentBestInr < b.product.currentBestInr) pScoreA += 5;
  else if (b.product.currentBestInr < a.product.currentBestInr) pScoreB += 5;
  pScoreA = Math.min(25, pScoreA);
  pScoreB = Math.min(25, pScoreB);
  const priceDiff = Math.abs(a.product.currentBestInr - b.product.currentBestInr);
  aspects.push({
    aspect: 'Price & Savings',
    winner: pScoreA === pScoreB ? 'tie' : pScoreA > pScoreB ? 'a' : 'b',
    detail:
      priceDiff === 0
        ? `Identical live price (${formatInr(a.product.currentBestInr)})`
        : `${a.product.currentBestInr < b.product.currentBestInr ? a.product.brand : b.product.brand} saves ${formatInr(priceDiff)} upfront (${dropPctA}% vs ${dropPctB}% off 90D avg)`,
    scoreA: pScoreA,
    scoreB: pScoreB,
    maxScore: 25,
  });

  // 2. Deal Timing & Lowest-Ever Proximity (max 20 pts)
  const tScoreA = Math.max(4, Math.min(20, Math.round((a.buyVerdict.score / 100) * 20)));
  const tScoreB = Math.max(4, Math.min(20, Math.round((b.buyVerdict.score / 100) * 20)));
  aspects.push({
    aspect: 'Deal Timing',
    winner: tScoreA === tScoreB ? 'tie' : tScoreA > tScoreB ? 'a' : 'b',
    detail: `${a.buyVerdict.verdict} (${a.buyVerdict.score}/100) vs ${b.buyVerdict.verdict} (${b.buyVerdict.score}/100)`,
    scoreA: tScoreA,
    scoreB: tScoreB,
    maxScore: 20,
  });

  // 3. Trust & Fake Discount Audit (max 20 pts)
  const trScoreA = Math.max(
    2,
    Math.min(20, Math.round((a.fakeDiscount.trustScore / 100) * 20) - (a.fakeDiscount.isFakeDiscount ? 6 : 0)),
  );
  const trScoreB = Math.max(
    2,
    Math.min(20, Math.round((b.fakeDiscount.trustScore / 100) * 20) - (b.fakeDiscount.isFakeDiscount ? 6 : 0)),
  );
  aspects.push({
    aspect: 'Trust & MRP Audit',
    winner: trScoreA === trScoreB ? 'tie' : trScoreA > trScoreB ? 'a' : 'b',
    detail: `${a.fakeDiscount.trustScore}/100 (${a.fakeDiscount.isFakeDiscount ? 'Inflated MRP' : 'Verified'}) vs ${b.fakeDiscount.trustScore}/100 (${b.fakeDiscount.isFakeDiscount ? 'Inflated MRP' : 'Verified'})`,
    scoreA: trScoreA,
    scoreB: trScoreB,
    maxScore: 20,
  });

  // 4. Store Availability, Seller & Bank Offers (max 15 pts)
  const hasBankA = a.listings.some((l) => Boolean(l.bankOfferText));
  const hasBankB = b.listings.some((l) => Boolean(l.bankOfferText));
  const topSellerRatingA = a.listings[0]?.sellerRating ?? 4.3;
  const topSellerRatingB = b.listings[0]?.sellerRating ?? 4.3;
  const sScoreA = Math.min(15, a.listings.length * 2 + (hasBankA ? 3 : 0) + (topSellerRatingA >= 4.5 ? 2 : 1));
  const sScoreB = Math.min(15, b.listings.length * 2 + (hasBankB ? 3 : 0) + (topSellerRatingB >= 4.5 ? 2 : 1));
  aspects.push({
    aspect: 'Stores & Bank Offers',
    winner: sScoreA === sScoreB ? 'tie' : sScoreA > sScoreB ? 'a' : 'b',
    detail: `${a.listings.length} stores${hasBankA ? ' + card offer' : ''} vs ${b.listings.length} stores${hasBankB ? ' + card offer' : ''}`,
    scoreA: sScoreA,
    scoreB: sScoreB,
    maxScore: 15,
  });

  // 5. Ratings & Technical Spec Breadth (max 20 pts)
  const specCountA = Object.keys(a.product.specs || {}).length;
  const specCountB = Object.keys(b.product.specs || {}).length;
  const rScoreA = Math.min(20, Math.round((a.product.rating / 5) * 14) + Math.min(6, specCountA));
  const rScoreB = Math.min(20, Math.round((b.product.rating / 5) * 14) + Math.min(6, specCountB));
  aspects.push({
    aspect: 'Ratings & Specs',
    winner: rScoreA === rScoreB ? 'tie' : rScoreA > rScoreB ? 'a' : 'b',
    detail: `${a.product.rating}★ (${a.product.reviewCount.toLocaleString('en-IN')}) · ${specCountA} specs vs ${b.product.rating}★ (${b.product.reviewCount.toLocaleString('en-IN')}) · ${specCountB} specs`,
    scoreA: rScoreA,
    scoreB: rScoreB,
    maxScore: 20,
  });

  const totalA = aspects.reduce((s, x) => s + x.scoreA, 0);
  const totalB = aspects.reduce((s, x) => s + x.scoreB, 0);
  const overallWinner: 'a' | 'b' | 'tie' =
    Math.abs(totalA - totalB) <= 2 ? 'tie' : totalA > totalB ? 'a' : 'b';

  const winnerDetail = overallWinner === 'a' ? a : overallWinner === 'b' ? b : null;
  const runnerDetail = overallWinner === 'a' ? b : overallWinner === 'b' ? a : null;
  const cheaperDetail = a.product.currentBestInr <= b.product.currentBestInr ? a : b;
  const pricierDetail = cheaperDetail === a ? b : a;

  let summary = '';
  if (winnerDetail && runnerDetail) {
    const gap = Math.abs(winnerDetail.product.currentBestInr - runnerDetail.product.currentBestInr);
    const winnerIsCheaper = winnerDetail.product.currentBestInr <= runnerDetail.product.currentBestInr;
    summary = `${winnerDetail.product.title} wins overall (${Math.max(totalA, totalB)}/100 vs ${Math.min(totalA, totalB)}/100) across pricing, deal timing, trust audit, and specs. `;
    if (winnerIsCheaper && gap > 0) {
      summary += `It is ${formatInr(gap)} cheaper right now on ${winnerDetail.listings[0]?.store?.name || 'its best store'} with a "${winnerDetail.buyVerdict.verdict}" timing score.`;
    } else if (!winnerIsCheaper && gap > 0) {
      summary += `Although ${pricierDetail.product.brand} costs ${formatInr(gap)} more than ${cheaperDetail.product.brand}, it delivers stronger deal value right now (${winnerDetail.buyVerdict.verdict}, ${winnerDetail.fakeDiscount.trustScore}/100 trust score).`;
    } else {
      summary += `Both are priced identically, making ${winnerDetail.product.brand}'s timing (${winnerDetail.buyVerdict.verdict}) and store offers the smarter buy.`;
    }
  } else {
    summary = `Too close to call (${totalA}/100 vs ${totalB}/100). Pick ${cheaperDetail.product.title} if saving ${formatInr(priceDiff)} upfront matters most, or choose ${pricierDetail.product.title} if you prefer its specific hardware features and rating (${pricierDetail.product.rating}★).`;
  }

  return {
    aspects,
    totalA,
    totalB,
    overallWinner,
    summary,
  };
}

function ProductSlotPicker({
  slotLabel,
  selectedSlug,
  catalog,
  onSelectSlug,
  accentClass,
}: {
  slotLabel: string;
  selectedSlug: string;
  catalog: ProductCardItem[];
  onSelectSlug: (slug: string) => void;
  accentClass: string;
}) {
  const selectedItem = catalog.find((c) => c.slug === selectedSlug);
  const [inputVal, setInputVal] = useState(selectedItem?.title || '');
  const [open, setOpen] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedItem) {
      setInputVal(selectedItem.title);
    }
  }, [selectedSlug, selectedItem?.title]);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = inputVal.trim().toLowerCase();
    if (!q || (selectedItem && q === selectedItem.title.toLowerCase())) {
      return catalog.slice(0, 12);
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return catalog
      .filter((item) => {
        const hay = `${item.title} ${item.brand} ${item.category} ${item.modelNumber}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 10);
  }, [catalog, inputVal, selectedItem]);

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = inputVal.trim();
    if (!q) return;
    setResolveError(null);

    const exactOrTop = suggestions[0];
    if (
      exactOrTop &&
      (exactOrTop.title.toLowerCase() === q.toLowerCase() ||
        exactOrTop.title.toLowerCase().includes(q.toLowerCase()))
    ) {
      onSelectSlug(exactOrTop.slug);
      setOpen(false);
      return;
    }

    setResolving(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (json.exactMatchSlug) {
        onSelectSlug(json.exactMatchSlug);
        setOpen(false);
      } else if (json.results && json.results.length > 0) {
        onSelectSlug(json.results[0].slug);
        setInputVal(json.results[0].title);
        setOpen(false);
      } else {
        setResolveError('Try a more specific product name or pick from the dropdown.');
      }
    } catch {
      setResolveError('Unable to find product right now.');
    } finally {
      setResolving(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${accentClass}`}>
          {slotLabel}
        </span>
        {selectedItem && (
          <span className="text-xs text-[#525D73] dark:text-[#94A3B8] truncate">
            {selectedItem.category} · {formatInr(selectedItem.currentBestInr)}
          </span>
        )}
      </div>

      <form onSubmit={handleResolveSubmit} className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#525D73] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={inputVal}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setInputVal(e.target.value);
              setOpen(true);
              setResolveError(null);
            }}
            placeholder="Type product name or paste store URL..."
            aria-label={`Search ${slotLabel}`}
            className="w-full pl-9 pr-8 py-2.5 min-h-[42px] rounded-xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-200 dark:border-[#253152] text-sm text-[#0B1020] dark:text-[#F8FAFC] placeholder:text-[#525D73] focus:outline-none focus:border-[#0B1020] dark:focus:border-[#C6FF3D]"
          />
          {inputVal && (
            <button
              type="button"
              aria-label={`Clear ${slotLabel}`}
              onClick={() => {
                setInputVal('');
                setOpen(true);
                setResolveError(null);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#525D73] hover:text-[#0B1020] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={resolving}
          className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {resolving ? 'Loading...' : 'Select'}
        </button>
      </form>

      {/* Catalog Dropdown Quick Picker */}
      <div>
        <select
          aria-label={`Quick pick ${slotLabel}`}
          value={catalog.some((c) => c.slug === selectedSlug) ? selectedSlug : ''}
          onChange={(e) => {
            if (e.target.value) {
              onSelectSlug(e.target.value);
              setOpen(false);
            }
          }}
          className="w-full px-3 py-2 min-h-[38px] rounded-xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-200 dark:border-[#253152] text-xs font-medium text-[#525D73] dark:text-[#94A3B8]"
        >
          <option value="" disabled>
            Or choose directly from {catalog.length} tracked products...
          </option>
          {catalog.map((item) => (
            <option key={item.slug} value={item.slug}>
              [{item.category}] {item.title} — {formatInr(item.currentBestInr)}
            </option>
          ))}
        </select>
      </div>

      {resolveError && (
        <p className="text-xs text-[#D93829] dark:text-[#FF6B5E]">{resolveError}</p>
      )}

      {open && suggestions.length > 0 && (
        <div className="absolute left-4 right-4 top-[102px] z-30 max-h-64 overflow-y-auto rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] shadow-xl divide-y divide-slate-100 dark:divide-[#253152]">
          {suggestions.map((item) => (
            <button
              key={item.slug}
              type="button"
              onClick={() => {
                setInputVal(item.title);
                onSelectSlug(item.slug);
                setOpen(false);
              }}
              className="w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#1B243D] transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0B1020] dark:text-[#F8FAFC] truncate">
                  {item.title}
                </div>
                <div className="text-[11px] text-[#525D73] dark:text-[#94A3B8]">
                  {item.brand} · {item.category} · {item.storeCount} stores
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-[#0B1020] dark:text-[#C6FF3D] shrink-0">
                {formatInr(item.currentBestInr)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MatchupHeroCard({
  detail,
  slotLabel,
  isWinner,
}: {
  detail: ProductDetailResponse;
  slotLabel: string;
  isWinner: boolean;
}) {
  const [imgErr, setImgErr] = useState(false);
  const { product, listings, buyVerdict, fakeDiscount } = detail;
  const best = listings[0];

  useEffect(() => {
    setImgErr(false);
  }, [product.imageUrl]);

  return (
    <div
      className={`rounded-[20px] bg-white dark:bg-[#131A2E] border p-5 flex flex-col justify-between gap-4 ${
        isWinner
          ? 'border-[#15803D] dark:border-[#C6FF3D] ring-1 ring-[#15803D]/20 dark:ring-[#C6FF3D]/30'
          : 'border-slate-200 dark:border-[#253152]'
      }`}
    >
      <div className="flex items-start gap-4">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#F8FAFC] dark:bg-white/95 border border-slate-200 dark:border-[#253152] overflow-hidden shrink-0 flex items-center justify-center p-2">
          {!imgErr ? (
            <img
              key={product.imageUrl}
              src={product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="w-full h-full object-contain object-center rounded-lg"
            />
          ) : (
            <Package className="w-8 h-8 text-[#525D73]" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#525D73] dark:text-[#94A3B8]">
              {slotLabel} · {product.brand}
            </span>
            {isWinner && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C6FF3D] text-[#0B1020] text-[11px] font-bold">
                <Award className="w-3 h-3" />
                Overall Winner
              </span>
            )}
          </div>

          <Link
            to={`/product/${product.slug}`}
            className="mt-1 block text-base sm:text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC] hover:underline line-clamp-2"
          >
            {product.title}
          </Link>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#525D73] dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#0B1020] dark:text-[#F8FAFC]">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {product.rating} ({product.reviewCount.toLocaleString('en-IN')})
            </span>
            <span>·</span>
            <span>{listings.length} stores</span>
            <span>·</span>
            <span className={fakeDiscount.isFakeDiscount ? 'text-[#D93829] dark:text-[#FF6B5E] font-semibold' : 'text-[#15803D] dark:text-[#C6FF3D] font-semibold'}>
              Trust {fakeDiscount.trustScore}/100
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-[#253152] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">
            Best on {best?.store?.name || 'Retailer'} · {buyVerdict.verdict}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
              {formatInr(product.currentBestInr)}
            </span>
            <span className="font-mono tabular-nums text-xs line-through text-[#525D73] dark:text-[#94A3B8]">
              {formatInr(product.mrpInr)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {best && (
            <a
              href={best.affiliateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#C6FF3D] text-[#0B1020] text-xs font-bold hover:bg-[#b8f329] transition-colors whitespace-nowrap"
            >
              <span>Buy on {best.store?.name || 'Store'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <Link
            to={`/product/${product.slug}`}
            className="inline-flex items-center px-3 py-2 min-h-[38px] rounded-xl border border-slate-200 dark:border-[#253152] text-xs font-semibold text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] whitespace-nowrap"
          >
            History
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ComparePage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: catalogData } = useQuery<{ results: ProductCardItem[] }>({
    queryKey: ['compare-catalog-all'],
    queryFn: async () => {
      const res = await fetch('/api/search');
      if (!res.ok) throw new Error('Failed to load catalog');
      return res.json();
    },
  });

  const catalog = catalogData?.results ?? [];

  const slugA =
    searchParams.get('a') ||
    catalog[0]?.slug ||
    'apple-iphone-16-128gb-ultramarine';
  const slugB =
    searchParams.get('b') ||
    catalog[1]?.slug ||
    'samsung-galaxy-s24-ultra-5g-256gb';

  const setProductA = (nextSlug: string) => {
    setSearchParams({ a: nextSlug, b: slugB });
  };

  const setProductB = (nextSlug: string) => {
    setSearchParams({ a: slugA, b: nextSlug });
  };

  const swapProducts = () => {
    setSearchParams({ a: slugB, b: slugA });
  };

  const { data: detailA, isLoading: loadingA } = useQuery<ProductDetailResponse>({
    queryKey: ['compare-product', slugA],
    enabled: Boolean(slugA),
    queryFn: async () => {
      const res = await fetch(`/api/products/${encodeURIComponent(slugA)}?range=90d`);
      if (!res.ok) throw new Error('Failed to load Product A');
      return res.json();
    },
  });

  const { data: detailB, isLoading: loadingB } = useQuery<ProductDetailResponse>({
    queryKey: ['compare-product', slugB],
    enabled: Boolean(slugB),
    queryFn: async () => {
      const res = await fetch(`/api/products/${encodeURIComponent(slugB)}?range=90d`);
      if (!res.ok) throw new Error('Failed to load Product B');
      return res.json();
    },
  });

  const verdict = useMemo(() => {
    if (!detailA || !detailB) return null;
    return evaluateComparisonVerdict(detailA, detailB);
  }, [detailA, detailB]);

  const mergedSpecKeys = useMemo(() => {
    if (!detailA || !detailB) return [];
    const keys = new Set<string>([
      ...Object.keys(detailA.product.specs || {}),
      ...Object.keys(detailB.product.specs || {}),
    ]);
    return Array.from(keys);
  }, [detailA, detailB]);

  const chartSeries = useMemo(() => {
    if (!detailA || !detailB) return [];
    const byDate = new Map<string, { dateLabel: string; ts: number; priceA?: number; priceB?: number }>();

    for (const pt of detailA.history) {
      const d = new Date(pt.recordedAt);
      const dayKey = d.toISOString().slice(0, 10);
      const existing = byDate.get(dayKey) || {
        dateLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        ts: d.getTime(),
      };
      existing.priceA = pt.priceInr;
      byDate.set(dayKey, existing);
    }

    for (const pt of detailB.history) {
      const d = new Date(pt.recordedAt);
      const dayKey = d.toISOString().slice(0, 10);
      const existing = byDate.get(dayKey) || {
        dateLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        ts: d.getTime(),
      };
      existing.priceB = pt.priceInr;
      byDate.set(dayKey, existing);
    }

    return Array.from(byDate.values())
      .sort((x, y) => x.ts - y.ts)
      .filter((row) => row.priceA !== undefined || row.priceB !== undefined);
  }, [detailA, detailB]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#15803D] dark:text-[#C6FF3D]">
            <Scale className="w-4 h-4" />
            <span>Head-to-Head Product Intelligence</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
            Compare Two Products in All Aspects
          </h1>
          <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Enter or select any two products to compare live store prices, 90-day price history, fake discount trust, technical specs, ratings, and get a final buy verdict.
          </p>
        </div>

        <button
          type="button"
          onClick={swapProducts}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl border border-slate-200 dark:border-[#253152] bg-white dark:bg-[#131A2E] text-xs font-semibold text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] transition-colors self-start md:self-auto cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Swap Product A &amp; B</span>
        </button>
      </div>

      {/* Popular Matchup Presets */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[#525D73] dark:text-[#94A3B8] font-medium mr-1">Popular matchups:</span>
        {POPULAR_MATCHUPS.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => setSearchParams({ a: m.a, b: m.b })}
            className="px-3 py-1.5 rounded-lg bg-slate-200/70 dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] text-[#0B1020] dark:text-[#F8FAFC] font-medium hover:bg-slate-300/70 dark:hover:bg-[#1B243D] transition-colors cursor-pointer"
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Two Product Input Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ProductSlotPicker
          slotLabel="Product A"
          selectedSlug={slugA}
          catalog={catalog}
          onSelectSlug={setProductA}
          accentClass="bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020]"
        />
        <ProductSlotPicker
          slotLabel="Product B"
          selectedSlug={slugB}
          catalog={catalog}
          onSelectSlug={setProductB}
          accentClass="bg-[#EEF1F6] dark:bg-[#1B243D] text-[#0B1020] dark:text-[#F8FAFC]"
        />
      </div>

      {/* Loading Skeleton */}
      {(loadingA || loadingB) && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="h-44 rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
            <div className="h-44 rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
          </div>
          <div className="h-48 rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
        </div>
      )}

      {/* Full Comparison Content */}
      {detailA && detailB && verdict && !loadingA && !loadingB && (
        <div className="space-y-8">
          {/* Side-by-Side Hero Product Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <MatchupHeroCard
              detail={detailA}
              slotLabel="Product A"
              isWinner={verdict.overallWinner === 'a'}
            />
            <MatchupHeroCard
              detail={detailB}
              slotLabel="Product B"
              isWinner={verdict.overallWinner === 'b'}
            />
          </div>

          {/* Final Verdict & Aspect Scorecard */}
          <section
            aria-labelledby="final-verdict-heading"
            className="rounded-[24px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-[#253152]">
              <div className="space-y-2 max-w-3xl">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#15803D] dark:text-[#C6FF3D]">
                  <Sparkles className="w-4 h-4" />
                  <span>Final Comparison Verdict</span>
                </div>
                <h2
                  id="final-verdict-heading"
                  className="text-xl sm:text-2xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]"
                >
                  {verdict.overallWinner === 'a'
                    ? `Recommended Winner: ${detailA.product.title}`
                    : verdict.overallWinner === 'b'
                      ? `Recommended Winner: ${detailB.product.title}`
                      : 'Even Matchup — Choose Based on Your Budget & Priority'}
                </h2>
                <p className="text-sm sm:text-base text-[#525D73] dark:text-[#94A3B8] leading-relaxed">
                  {verdict.summary}
                </p>
              </div>

              {/* Overall Composite Score Comparison */}
              <div className="flex items-center gap-4 shrink-0 rounded-2xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-200 dark:border-[#253152] px-5 py-4">
                <div className="text-center">
                  <div className="text-[11px] font-semibold text-[#525D73] dark:text-[#94A3B8]">
                    Product A
                  </div>
                  <div
                    className={`font-mono text-2xl sm:text-3xl font-extrabold ${
                      verdict.overallWinner === 'a'
                        ? 'text-[#15803D] dark:text-[#C6FF3D]'
                        : 'text-[#0B1020] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {verdict.totalA}
                  </div>
                  <div className="text-[11px] text-[#525D73] dark:text-[#94A3B8]">/ 100</div>
                </div>

                <div className="text-xs font-bold text-[#525D73] dark:text-[#94A3B8]">VS</div>

                <div className="text-center">
                  <div className="text-[11px] font-semibold text-[#525D73] dark:text-[#94A3B8]">
                    Product B
                  </div>
                  <div
                    className={`font-mono text-2xl sm:text-3xl font-extrabold ${
                      verdict.overallWinner === 'b'
                        ? 'text-[#15803D] dark:text-[#C6FF3D]'
                        : 'text-[#0B1020] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {verdict.totalB}
                  </div>
                  <div className="text-[11px] text-[#525D73] dark:text-[#94A3B8]">/ 100</div>
                </div>
              </div>
            </div>

            {/* 5-Aspect Scorecard Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {verdict.aspects.map((item) => {
                const winnerName =
                  item.winner === 'a'
                    ? `${detailA.product.brand} wins`
                    : item.winner === 'b'
                      ? `${detailB.product.brand} wins`
                      : 'Tie';
                return (
                  <div
                    key={item.aspect}
                    className="rounded-xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-200 dark:border-[#253152] p-4 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                        {item.aspect}
                      </div>
                      <div
                        className={`mt-1 text-xs font-semibold ${
                          item.winner === 'tie'
                            ? 'text-[#525D73] dark:text-[#94A3B8]'
                            : 'text-[#15803D] dark:text-[#C6FF3D]'
                        }`}
                      >
                        {winnerName}
                      </div>
                    </div>
                    <div className="text-[11px] text-[#525D73] dark:text-[#94A3B8] leading-snug">
                      {item.detail}
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-[#253152] flex items-center justify-between font-mono text-xs font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                      <span>A: {item.scoreA}/{item.maxScore}</span>
                      <span>B: {item.scoreB}/{item.maxScore}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* All-Aspect Comparison Matrix */}
          <section
            aria-labelledby="matrix-heading"
            className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#253152]">
              <h2 id="matrix-heading" className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                All-Aspect Breakdown
              </h2>
              <p className="text-xs text-[#525D73] dark:text-[#94A3B8] mt-0.5">
                Green highlights indicate the better value or stronger metric on each row.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#253152] bg-[#F7F8FA] dark:bg-[#0B1020]">
                    <th className="p-4 text-xs font-bold text-[#525D73] dark:text-[#94A3B8] w-56">
                      Comparison Aspect
                    </th>
                    <th className="p-4 text-sm font-bold text-[#0B1020] dark:text-[#F8FAFC] w-1/3">
                      {detailA.product.title}
                    </th>
                    <th className="p-4 text-sm font-bold text-[#0B1020] dark:text-[#F8FAFC] w-1/3">
                      {detailB.product.title}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#253152] text-sm">
                  {/* Section 1: Pricing & History */}
                  <tr className="bg-slate-50/70 dark:bg-[#1B243D]/40">
                    <td colSpan={3} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#525D73] dark:text-[#94A3B8]">
                      1. Live Pricing &amp; Historical Benchmarks
                    </td>
                  </tr>
                  <ComparisonRow
                    label="Current Best Price"
                    valA={formatInr(detailA.product.currentBestInr)}
                    valB={formatInr(detailB.product.currentBestInr)}
                    winner={
                      detailA.product.currentBestInr === detailB.product.currentBestInr
                        ? 'tie'
                        : detailA.product.currentBestInr < detailB.product.currentBestInr
                          ? 'a'
                          : 'b'
                    }
                    mono
                  />
                  <ComparisonRow
                    label="Official MRP"
                    valA={formatInr(detailA.product.mrpInr)}
                    valB={formatInr(detailB.product.mrpInr)}
                    winner="tie"
                    mono
                  />
                  <ComparisonRow
                    label="90-Day Average Price"
                    valA={formatInr(detailA.product.avg90dInr)}
                    valB={formatInr(detailB.product.avg90dInr)}
                    winner={
                      detailA.product.avg90dInr === detailB.product.avg90dInr
                        ? 'tie'
                        : detailA.product.avg90dInr < detailB.product.avg90dInr
                          ? 'a'
                          : 'b'
                    }
                    mono
                  />
                  <ComparisonRow
                    label="All-Time Lowest Price"
                    valA={formatInr(detailA.product.lowestEverInr)}
                    valB={formatInr(detailB.product.lowestEverInr)}
                    winner={
                      detailA.product.lowestEverInr === detailB.product.lowestEverInr
                        ? 'tie'
                        : detailA.product.lowestEverInr < detailB.product.lowestEverInr
                          ? 'a'
                          : 'b'
                    }
                    mono
                  />
                  <ComparisonRow
                    label="All-Time Highest Price"
                    valA={formatInr(detailA.product.highestEverInr)}
                    valB={formatInr(detailB.product.highestEverInr)}
                    winner="tie"
                    mono
                  />
                  <ComparisonRow
                    label="Discount vs 90D Average"
                    valA={`${Math.max(0, Math.round(((detailA.product.avg90dInr - detailA.product.currentBestInr) / Math.max(1, detailA.product.avg90dInr)) * 100))}% below avg`}
                    valB={`${Math.max(0, Math.round(((detailB.product.avg90dInr - detailB.product.currentBestInr) / Math.max(1, detailB.product.avg90dInr)) * 100))}% below avg`}
                    winner={
                      (detailA.product.avg90dInr - detailA.product.currentBestInr) / detailA.product.avg90dInr >
                      (detailB.product.avg90dInr - detailB.product.currentBestInr) / detailB.product.avg90dInr
                        ? 'a'
                        : 'b'
                    }
                  />
                  <ComparisonRow
                    label="Should You Buy Now?"
                    valA={`${detailA.buyVerdict.verdict} (${detailA.buyVerdict.score}/100) — ${detailA.buyVerdict.reason}`}
                    valB={`${detailB.buyVerdict.verdict} (${detailB.buyVerdict.score}/100) — ${detailB.buyVerdict.reason}`}
                    winner={
                      detailA.buyVerdict.score === detailB.buyVerdict.score
                        ? 'tie'
                        : detailA.buyVerdict.score > detailB.buyVerdict.score
                          ? 'a'
                          : 'b'
                    }
                  />

                  {/* Section 2: Fake Discount & Trust */}
                  <tr className="bg-slate-50/70 dark:bg-[#1B243D]/40">
                    <td colSpan={3} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#525D73] dark:text-[#94A3B8]">
                      2. Fake Discount &amp; Price Authenticity Audit
                    </td>
                  </tr>
                  <ComparisonRow
                    label="Trust Score"
                    valA={`${detailA.fakeDiscount.trustScore}/100 (${detailA.fakeDiscount.trustLabel})`}
                    valB={`${detailB.fakeDiscount.trustScore}/100 (${detailB.fakeDiscount.trustLabel})`}
                    winner={
                      detailA.fakeDiscount.trustScore === detailB.fakeDiscount.trustScore
                        ? 'tie'
                        : detailA.fakeDiscount.trustScore > detailB.fakeDiscount.trustScore
                          ? 'a'
                          : 'b'
                    }
                  />
                  <ComparisonRow
                    label="Inflated MRP Detection"
                    valA={
                      detailA.fakeDiscount.isFakeDiscount
                        ? `Flagged (${detailA.fakeDiscount.claimedDiscountPct}% claimed vs ${detailA.fakeDiscount.realDiscountPct}% real)`
                        : `Clean (${detailA.fakeDiscount.realDiscountPct}% real discount)`
                    }
                    valB={
                      detailB.fakeDiscount.isFakeDiscount
                        ? `Flagged (${detailB.fakeDiscount.claimedDiscountPct}% claimed vs ${detailB.fakeDiscount.realDiscountPct}% real)`
                        : `Clean (${detailB.fakeDiscount.realDiscountPct}% real discount)`
                    }
                    winner={
                      detailA.fakeDiscount.isFakeDiscount === detailB.fakeDiscount.isFakeDiscount
                        ? 'tie'
                        : !detailA.fakeDiscount.isFakeDiscount
                          ? 'a'
                          : 'b'
                    }
                  />

                  {/* Section 3: Stores, Offers & Ratings */}
                  <tr className="bg-slate-50/70 dark:bg-[#1B243D]/40">
                    <td colSpan={3} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#525D73] dark:text-[#94A3B8]">
                      3. Retailers, Bank Offers &amp; Customer Ratings
                    </td>
                  </tr>
                  <ComparisonRow
                    label="Indian Stores Tracking"
                    valA={`${detailA.listings.length} stores (${detailA.listings.map((l) => l.store?.name).filter(Boolean).join(', ')})`}
                    valB={`${detailB.listings.length} stores (${detailB.listings.map((l) => l.store?.name).filter(Boolean).join(', ')})`}
                    winner={
                      detailA.listings.length === detailB.listings.length
                        ? 'tie'
                        : detailA.listings.length > detailB.listings.length
                          ? 'a'
                          : 'b'
                    }
                  />
                  <ComparisonRow
                    label="Cheapest Store & Seller"
                    valA={
                      detailA.listings[0]
                        ? `${detailA.listings[0].store?.name} · ${detailA.listings[0].sellerName} (${detailA.listings[0].sellerRating}★)`
                        : '—'
                    }
                    valB={
                      detailB.listings[0]
                        ? `${detailB.listings[0].store?.name} · ${detailB.listings[0].sellerName} (${detailB.listings[0].sellerRating}★)`
                        : '—'
                    }
                    winner="tie"
                  />
                  <ComparisonRow
                    label="Delivery Estimate"
                    valA={detailA.listings[0]?.deliveryText || '2–3 day delivery'}
                    valB={detailB.listings[0]?.deliveryText || '2–3 day delivery'}
                    winner="tie"
                  />
                  <ComparisonRow
                    label="Bank / Card Offer"
                    valA={detailA.listings.find((l) => l.bankOfferText)?.bankOfferText || 'Standard UPI / EMI available'}
                    valB={detailB.listings.find((l) => l.bankOfferText)?.bankOfferText || 'Standard UPI / EMI available'}
                    winner="tie"
                  />
                  <ComparisonRow
                    label="Customer Rating & Reviews"
                    valA={`${detailA.product.rating} ★ (${detailA.product.reviewCount.toLocaleString('en-IN')} reviews)`}
                    valB={`${detailB.product.rating} ★ (${detailB.product.reviewCount.toLocaleString('en-IN')} reviews)`}
                    winner={
                      detailA.product.rating === detailB.product.rating
                        ? 'tie'
                        : detailA.product.rating > detailB.product.rating
                          ? 'a'
                          : 'b'
                    }
                  />

                  {/* Section 4: Technical Specs */}
                  <tr className="bg-slate-50/70 dark:bg-[#1B243D]/40">
                    <td colSpan={3} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#525D73] dark:text-[#94A3B8]">
                      4. Technical Specifications &amp; Hardware Diff
                    </td>
                  </tr>
                  {mergedSpecKeys.map((specKey) => {
                    const vA = detailA.product.specs?.[specKey] || '—';
                    const vB = detailB.product.specs?.[specKey] || '—';
                    const isDiff = vA !== vB;
                    return (
                      <tr
                        key={specKey}
                        className={isDiff ? 'bg-amber-50/30 dark:bg-amber-950/10' : ''}
                      >
                        <td className="p-4 font-medium text-[#525D73] dark:text-[#94A3B8]">
                          {specKey}
                          {isDiff && (
                            <span className="ml-2 inline-block text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                              Diff
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-[#0B1020] dark:text-[#F8FAFC]">{vA}</td>
                        <td className="p-4 text-[#0B1020] dark:text-[#F8FAFC]">{vB}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 90-Day Price History Trend Comparison Chart */}
          {chartSeries.length > 0 && (
            <section
              aria-labelledby="chart-compare-heading"
              className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2
                    id="chart-compare-heading"
                    className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC] flex items-center gap-2"
                  >
                    <TrendingDown className="w-5 h-5 text-[#15803D] dark:text-[#C6FF3D]" />
                    <span>90-Day Price Trend Comparison</span>
                  </h2>
                  <p className="text-xs text-[#525D73] dark:text-[#94A3B8]">
                    Compare how both products moved over the past 90 days across Indian sale events.
                  </p>
                </div>
              </div>

              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartSeries} margin={{ top: 10, right: 16, left: 6, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#253152' : '#E2E8F0'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="dateLabel"
                      stroke={isDark ? '#94A3B8' : '#525D73'}
                      tick={{ fontSize: 11 }}
                      minTickGap={24}
                    />
                    <YAxis
                      stroke={isDark ? '#94A3B8' : '#525D73'}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                      width={56}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#131A2E' : '#FFFFFF',
                        borderColor: isDark ? '#253152' : '#CBD5E1',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                      formatter={(value, name) => [
                        formatInr(Number(value ?? 0)),
                        String(name ?? ''),
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="priceA"
                      name={detailA.product.title}
                      stroke={isDark ? '#C6FF3D' : '#0B1020'}
                      strokeWidth={2.5}
                      dot={false}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="priceB"
                      name={detailB.product.title}
                      stroke="#3B82F6"
                      strokeWidth={2.5}
                      dot={false}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Direct Store Action Footer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Product A Best Offer</div>
                <div className="font-bold text-sm text-[#0B1020] dark:text-[#F8FAFC] truncate">
                  {detailA.product.title}
                </div>
                <div className="text-xs font-mono font-bold text-[#15803D] dark:text-[#C6FF3D]">
                  {formatInr(detailA.product.currentBestInr)} on {detailA.listings[0]?.store?.name}
                </div>
              </div>
              {detailA.listings[0] && (
                <a
                  href={detailA.listings[0].affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-xs font-bold shrink-0 whitespace-nowrap"
                >
                  <span>Buy Now</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Product B Best Offer</div>
                <div className="font-bold text-sm text-[#0B1020] dark:text-[#F8FAFC] truncate">
                  {detailB.product.title}
                </div>
                <div className="text-xs font-mono font-bold text-[#15803D] dark:text-[#C6FF3D]">
                  {formatInr(detailB.product.currentBestInr)} on {detailB.listings[0]?.store?.name}
                </div>
              </div>
              {detailB.listings[0] && (
                <a
                  href={detailB.listings[0].affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-xs font-bold shrink-0 whitespace-nowrap"
                >
                  <span>Buy Now</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ComparisonRow({
  label,
  valA,
  valB,
  winner,
  mono = false,
}: {
  label: string;
  valA: string;
  valB: string;
  winner: 'a' | 'b' | 'tie';
  mono?: boolean;
}) {
  return (
    <tr>
      <td className="p-4 font-medium text-[#525D73] dark:text-[#94A3B8]">{label}</td>
      <td
        className={`p-4 ${mono ? 'font-mono tabular-nums' : ''} ${
          winner === 'a'
            ? 'font-bold text-[#15803D] dark:text-[#C6FF3D] bg-[#15803D]/[0.04] dark:bg-[#C6FF3D]/[0.05]'
            : 'text-[#0B1020] dark:text-[#F8FAFC]'
        }`}
      >
        <div className="flex items-start gap-1.5">
          {winner === 'a' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{valA}</span>
        </div>
      </td>
      <td
        className={`p-4 ${mono ? 'font-mono tabular-nums' : ''} ${
          winner === 'b'
            ? 'font-bold text-[#15803D] dark:text-[#C6FF3D] bg-[#15803D]/[0.04] dark:bg-[#C6FF3D]/[0.05]'
            : 'text-[#0B1020] dark:text-[#F8FAFC]'
        }`}
      >
        <div className="flex items-start gap-1.5">
          {winner === 'b' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{valB}</span>
        </div>
      </td>
    </tr>
  );
}
