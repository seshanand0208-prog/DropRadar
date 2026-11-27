// src/pages/ProductDetailPage.tsx
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Package,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { ProductDetailResponse } from '../types';
import { PriceHistoryChart, TimeRange } from '../components/PriceHistoryChart';
import { formatInr } from '../shared/verdict';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, authFetch } = useAuth();
  const { enableDeviceNotifications, permissionState } = useNotifications();

  const [range, setRange] = useState<TimeRange>('90d');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [slug]);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<'target_price' | 'any_drop'>('target_price');
  const [targetInput, setTargetInput] = useState<string>('');
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyPush, setNotifyPush] = useState(true);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery<ProductDetailResponse>({
    queryKey: ['product-detail', slug, range, user?.uid ?? 'guest'],
    enabled: !!slug,
    queryFn: async () => {
      const res = await authFetch(`/api/products/${encodeURIComponent(slug!)}?range=${range}`);
      if (!res.ok) throw new Error('Product not found');
      return res.json();
    },
  });

  const saveAlertMutation = useMutation({
    mutationFn: async () => {
      if (!data) throw new Error('Missing product');
      const targetNum = alertType === 'target_price' ? Number(targetInput) : null;
      const res = await authFetch('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({
          productId: data.product.id,
          alertType,
          targetPriceInr: targetNum && targetNum > 0 ? Math.round(targetNum) : null,
          notifyEmail,
          notifyPush,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save alert');
      return json;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['product-detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['my-alerts'] });
      setAlertOpen(false);
      if (notifyPush && permissionState === 'default') {
        enableDeviceNotifications();
      }
      if (res.triggeredNow) {
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
        setAlertFeedback('Target price already met! Alert sent to your linked devices.');
      } else {
        setAlertFeedback('Price drop alert active. All your linked devices will be notified immediately on drop.');
      }
    },
  });

  const toggleWishlistMutation = useMutation({
    mutationFn: async () => {
      if (!data) return;
      const res = await authFetch('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId: data.product.id }),
      });
      if (!res.ok) throw new Error('Failed to update watchlist');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-detail', slug] });
    },
  });

  const openAlertModal = () => {
    if (!user) {
      navigate(`/login?redirect=/product/${slug}`);
      return;
    }
    if (data) {
      setTargetInput(
        String(
          data.userAlert?.targetPriceInr ??
            Math.round(data.product.currentBestInr * 0.92),
        ),
      );
      setAlertType(data.userAlert?.alertType ?? 'target_price');
      setNotifyEmail(data.userAlert?.notifyEmail ?? true);
      setNotifyPush(data.userAlert?.notifyPush ?? true);
    }
    setAlertOpen(true);
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 h-[360px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
          <div className="lg:col-span-7 h-[360px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
        </div>
        <div className="h-[380px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">Product not found</h1>
        <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8]">
          This product may have been removed or the link is invalid.
        </p>
        <Link
          to="/search"
          className="inline-block mt-6 px-5 py-2.5 rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-sm font-semibold"
        >
          Search All Products
        </Link>
      </div>
    );
  }

  const { product, listings, history, buyVerdict, fakeDiscount, isWishlisted, related } = data;
  const bestListing = listings[0];
  const savingsVsAvg = Math.max(0, product.avg90dInr - product.currentBestInr);

  const verdictColor =
    buyVerdict.verdict === 'Great Deal'
      ? 'text-[#15803D] dark:text-[#C6FF3D]'
      : buyVerdict.verdict === 'Fair Price'
        ? 'text-[#0B1020] dark:text-[#F8FAFC]'
        : buyVerdict.verdict === 'Wait'
          ? 'text-[#B45309] dark:text-[#FBBF24]'
          : 'text-[#B91C1C] dark:text-[#FF6B5E]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-10 space-y-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#525D73] dark:text-[#94A3B8] flex items-center gap-2">
        <Link to="/" className="hover:text-[#0B1020] dark:hover:text-white">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/search?category=${encodeURIComponent(product.category)}`} className="hover:text-[#0B1020] dark:hover:text-white">
          {product.category}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate max-w-[240px] text-[#0B1020] dark:text-[#F8FAFC] font-medium">{product.brand}</span>
      </nav>

      {alertFeedback && (
        <div
          role="status"
          className="rounded-xl bg-[#C6FF3D] text-[#0B1020] px-4 py-3 text-sm font-semibold flex items-center justify-between"
        >
          <span>{alertFeedback}</span>
          <button type="button" onClick={() => setAlertFeedback(null)} aria-label="Dismiss" className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Contiguous Product Header Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Studio Gallery */}
        <div className="lg:col-span-5 rounded-[20px] bg-white dark:bg-[#F8FAFC] border border-slate-200 dark:border-[#253152] overflow-hidden flex items-center justify-center p-6 sm:p-8 aspect-[4/3] lg:aspect-auto min-h-[300px] lg:min-h-[360px]">
          {!imgFailed ? (
            <img
              key={product.imageUrl}
              src={product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full max-h-[360px] object-contain object-center rounded-xl"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-10 text-[#525D73]">
              <Package className="w-12 h-12 mb-2 opacity-60" />
              <span className="text-sm font-medium">{product.brand}</span>
            </div>
          )}
        </div>

        {/* Right Purchase Intelligence Module */}
        <div className="lg:col-span-7 rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#525D73] dark:text-[#94A3B8]">
              <span className="font-semibold text-[#0B1020] dark:text-[#F8FAFC]">{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span>Model {product.modelNumber}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {product.rating} ({product.reviewCount.toLocaleString('en-IN')})
              </span>
            </div>

            <h1 className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC] leading-tight">
              {product.title}
            </h1>

            <p className="mt-3 text-sm text-[#525D73] dark:text-[#94A3B8] leading-relaxed">
              {product.description}
            </p>

            {/* Live Best Price Readout */}
            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-[#253152] flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#525D73] dark:text-[#94A3B8]">
                  Best live price on {bestListing?.store?.name || 'Store'}
                </div>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                    {formatInr(product.currentBestInr)}
                  </span>
                  <span className="font-mono tabular-nums text-sm line-through text-[#525D73] dark:text-[#94A3B8]">
                    MRP {formatInr(bestListing?.claimedMrpInr ?? product.mrpInr)}
                  </span>
                </div>
              </div>

              {savingsVsAvg > 0 && (
                <div className="text-right">
                  <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Below 90D Average</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[#15803D] dark:text-[#C6FF3D]">
                    Save {formatInr(savingsVsAvg)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-[#253152] flex flex-wrap items-center gap-3">
            {bestListing && (
              <a
                href={bestListing.affiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-[#C6FF3D] text-[#0B1020] font-semibold text-sm hover:bg-[#b8f329] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Buy Now on {bestListing.store?.name || 'Store'}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <button
              type="button"
              onClick={openAlertModal}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#0B1020] dark:bg-[#1B243D] text-white border border-transparent dark:border-[#253152] font-semibold text-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-[#C6FF3D]" />
              <span>{data.userAlert ? 'Update Price Alert' : 'Track Price Drop'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  navigate(`/login?redirect=/product/${slug}`);
                  return;
                }
                toggleWishlistMutation.mutate();
              }}
              aria-label={isWishlisted ? 'Remove from watchlist' : 'Save to watchlist'}
              className={`inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isWishlisted
                  ? 'border-[#0B1020] dark:border-[#C6FF3D] bg-[#0B1020]/5 dark:bg-[#C6FF3D]/10 text-[#0B1020] dark:text-[#C6FF3D]'
                  : 'border-slate-300 dark:border-[#253152] text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              <span>{isWishlisted ? 'Saved' : 'Watchlist'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Buy Verdict Engine + Fake Discount Trust Meter */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section
          aria-label="Should I buy now verdict"
          className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#525D73] dark:text-[#94A3B8]">
              Should I buy now?
            </span>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#525D73] dark:text-[#94A3B8]">
              Score {buyVerdict.score}/100
            </span>
          </div>
          <div className={`mt-2 flex items-center gap-2 text-2xl font-extrabold ${verdictColor}`}>
            {buyVerdict.verdict === 'Great Deal' && <CheckCircle2 className="w-6 h-6" />}
            {buyVerdict.verdict === 'Overpriced' && <AlertTriangle className="w-6 h-6" />}
            <span>{buyVerdict.verdict}</span>
          </div>
          <p className="mt-2.5 text-sm text-[#525D73] dark:text-[#94A3B8] leading-relaxed">
            {buyVerdict.reason}
          </p>
        </section>

        <section
          aria-label="Fake discount detector"
          className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#525D73] dark:text-[#94A3B8]">
              Fake Discount Detector
            </span>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#525D73] dark:text-[#94A3B8]">
              Trust {fakeDiscount.trustScore}/100
            </span>
          </div>
          <div
            className={`mt-2 flex items-center gap-2 text-2xl font-extrabold ${
              fakeDiscount.isFakeDiscount
                ? 'text-[#D93829] dark:text-[#FF6B5E]'
                : 'text-[#15803D] dark:text-[#C6FF3D]'
            }`}
          >
            {fakeDiscount.isFakeDiscount ? (
              <AlertTriangle className="w-6 h-6" />
            ) : (
              <ShieldCheck className="w-6 h-6" />
            )}
            <span>{fakeDiscount.trustLabel}</span>
          </div>
          {/* Trust Meter Bar */}
          <div className="mt-3 h-2 w-full rounded-full bg-[#EEF1F6] dark:bg-[#1B243D] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                fakeDiscount.isFakeDiscount ? 'bg-[#FF6B5E]' : 'bg-[#16A34A] dark:bg-[#C6FF3D]'
              }`}
              style={{ width: `${fakeDiscount.trustScore}%` }}
            />
          </div>
          <p className="mt-2.5 text-sm text-[#525D73] dark:text-[#94A3B8] leading-relaxed">
            {fakeDiscount.reason}
          </p>
        </section>
      </div>

      {/* Interactive Recharts Price History */}
      <PriceHistoryChart
        history={history}
        range={range}
        onRangeChange={setRange}
        lowestEverInr={product.lowestEverInr}
        highestEverInr={product.highestEverInr}
        avg90dInr={product.avg90dInr}
        currentBestInr={product.currentBestInr}
      />

      {/* Store Price Comparison Table */}
      <section
        aria-label="Live prices across stores"
        className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-[#253152] flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
              Compare Across {listings.length} Stores
            </h2>
            <p className="text-xs sm:text-sm text-[#525D73] dark:text-[#94A3B8] mt-0.5">
              Sorted lowest price first · Affiliate links open official retailer pages
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#253152]">
          {listings.map((l) => (
            <div
              key={l.id}
              className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F7F8FA]/60 dark:hover:bg-[#1B243D]/50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <span className="text-base font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                    {l.store?.name || 'Retailer'}
                  </span>
                  {l.isBestPrice && (
                    <span className="px-2.5 py-0.5 rounded-md bg-[#C6FF3D] text-[#0B1020] text-xs font-bold">
                      Best Price
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs text-[#525D73] dark:text-[#94A3B8] flex flex-wrap items-center gap-2">
                  <span>Seller: {l.sellerName} ({l.sellerRating}★)</span>
                  <span aria-hidden="true">·</span>
                  <span>{l.deliveryText}</span>
                  <span aria-hidden="true">·</span>
                  <span className={l.inStock ? 'text-[#15803D] dark:text-[#C6FF3D] font-medium' : 'text-[#D93829]'}>
                    {l.inStock ? 'In Stock' : 'Out of Stock'}
                  </span>
                </div>
                {l.bankOfferText && (
                  <div className="mt-1.5 text-xs font-medium text-[#0B1020] dark:text-[#E2E8F0]">
                    Bank Offer: {l.bankOfferText}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
                <div className="text-left md:text-right">
                  <div className="font-mono tabular-nums text-xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                    {formatInr(l.currentPriceInr)}
                  </div>
                  <div className="font-mono tabular-nums text-xs line-through text-[#525D73] dark:text-[#94A3B8]">
                    {formatInr(l.claimedMrpInr)}
                  </div>
                </div>

                <a
                  href={l.affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    l.isBestPrice
                      ? 'bg-[#C6FF3D] text-[#0B1020] hover:bg-[#b8f329]'
                      : 'bg-[#0B1020] dark:bg-[#1B243D] text-white border border-transparent dark:border-[#253152] hover:opacity-90'
                  }`}
                >
                  <span>Buy Now</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Technical Specifications */}
      <section
        aria-label="Product specifications"
        className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6"
      >
        <h2 className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC] mb-4">
          Key Specifications
        </h2>
        <dl className="divide-y divide-slate-100 dark:divide-[#253152]">
          {Object.entries(product.specs || {}).map(([key, value]) => (
            <div key={key} className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 text-sm">
              <dt className="text-[#525D73] dark:text-[#94A3B8] font-medium">{key.replace(/_/g, ' ')}</dt>
              <dd className="sm:col-span-2 text-[#0B1020] dark:text-[#F8FAFC] font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section aria-label="Similar tracked products">
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-[#F8FAFC] mb-4">
            Compare Similar in {product.category}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((rel) => (
              <Link
                key={rel.id}
                to={`/product/${rel.slug}`}
                className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-4 hover:-translate-y-0.5 transition-transform"
              >
                <div className="aspect-[4/3] rounded-xl bg-[#F8FAFC] dark:bg-white/95 border border-slate-100 dark:border-[#253152] flex items-center justify-center p-3 overflow-hidden mb-3">
                  <img
                    src={rel.imageUrl}
                    alt={rel.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center rounded-lg"
                  />
                </div>
                <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">{rel.brand}</div>
                <div className="mt-1 text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC] line-clamp-2">
                  {rel.title}
                </div>
                <div className="mt-2 font-mono tabular-nums text-base font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                  {formatInr(rel.currentBestInr)}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Price Drop Alert Modal */}
      {alertOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="alert-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="alert-modal-title" className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                Set Price Drop Alert
              </h3>
              <button
                type="button"
                onClick={() => setAlertOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-lg text-[#525D73] hover:text-[#0B1020] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-1 text-xs text-[#525D73] dark:text-[#94A3B8] line-clamp-1">
              {product.title} · Current: {formatInr(product.currentBestInr)}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EEF1F6] dark:bg-[#1B243D]">
              <button
                type="button"
                onClick={() => setAlertType('target_price')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  alertType === 'target_price'
                    ? 'bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020]'
                    : 'text-[#525D73] dark:text-[#94A3B8]'
                }`}
              >
                Target Price (₹)
              </button>
              <button
                type="button"
                onClick={() => setAlertType('any_drop')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  alertType === 'any_drop'
                    ? 'bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020]'
                    : 'text-[#525D73] dark:text-[#94A3B8]'
                }`}
              >
                Any Price Drop
              </button>
            </div>

            {alertType === 'target_price' && (
              <div className="mt-4">
                <label className="block text-xs font-medium text-[#525D73] dark:text-[#94A3B8] mb-1.5">
                  Notify me when price drops to or below (INR)
                </label>
                <input
                  type="number"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1020] border border-slate-300 dark:border-[#253152] font-mono text-base font-bold text-[#0B1020] dark:text-[#F8FAFC]"
                />
              </div>
            )}

            <div className="mt-4 space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm text-[#0B1020] dark:text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>Email notification ({user?.email})</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#0B1020] dark:text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyPush}
                  onChange={(e) => setNotifyPush(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>Web Push browser alert</span>
              </label>
            </div>

            {saveAlertMutation.isError && (
              <div className="mt-3 text-xs text-[#D93829] dark:text-[#FF6B5E]">
                {(saveAlertMutation.error as Error).message}
              </div>
            )}

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                disabled={saveAlertMutation.isPending}
                onClick={() => saveAlertMutation.mutate()}
                className="flex-1 py-2.5 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold hover:bg-[#b8f329] disabled:opacity-60 cursor-pointer"
              >
                {saveAlertMutation.isPending ? 'Saving...' : 'Activate Alert'}
              </button>
              <button
                type="button"
                onClick={() => setAlertOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#253152] text-sm font-medium text-[#0B1020] dark:text-[#F8FAFC] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
