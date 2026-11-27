// src/pages/HomePage.tsx
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Lock, Moon, ShieldCheck, Sun, Zap } from 'lucide-react';
import { HomeFeedResponse, ProductCardItem } from '../types';
import { RadarSweepBackdrop } from '../components/RadarMark';
import { SmartSearchBar } from '../components/SmartSearchBar';
import { ProductCard } from '../components/ProductCard';
import { PlatformsHub } from '../components/PlatformsHub';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { formatInr } from '../shared/verdict';

const CATEGORIES = ['All', 'Mobiles', 'Laptops', 'Monitors', 'Audio', 'Fashion', 'Home', 'Beauty', 'Appliances'] as const;

function CountUpNumber({ target }: { target: number }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let frame: number;
    const start = performance.now();
    const duration = 650;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setVal(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return <>{val.toLocaleString('en-IN')}</>;
}

export function HomePage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const { theme, toggleTheme } = useTheme();
  const { user, updateProfile } = useAuth();

  const { data, isLoading, error } = useQuery<HomeFeedResponse>({
    queryKey: ['home-feed'],
    queryFn: async () => {
      const res = await fetch('/api/home');
      if (!res.ok) throw new Error('Unable to load price feed.');
      return res.json();
    },
  });

  const { data: categoryResults, isFetching: categoryLoading } = useQuery<{ results: ProductCardItem[] }>({
    queryKey: ['home-category', selectedCategory],
    enabled: selectedCategory !== 'All',
    queryFn: async () => {
      const res = await fetch(`/api/search?category=${encodeURIComponent(selectedCategory)}`);
      if (!res.ok) throw new Error('Unable to filter category.');
      return res.json();
    },
  });

  const handleThemeSwitch = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    toggleTheme();
    if (user) {
      updateProfile({ themePreference: next }).catch(() => {});
    }
  };

  const displayedCatalog =
    selectedCategory === 'All'
      ? data?.featuredCatalog ?? []
      : categoryResults?.results ?? [];

  const leadDrop = data?.heroDrops?.[0];
  const secondaryDrops = data?.heroDrops?.slice(1, 5) ?? [];

  return (
    <div className="min-h-screen">
      {/* Hero with Radar Sweep Backdrop & Centered Smart Search */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-[#253152] bg-[#F7F8FA] dark:bg-[#0B1020]">
        <RadarSweepBackdrop />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-14 md:pt-16 md:pb-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="max-w-3xl mx-auto text-center"
          >
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#525D73] dark:text-[#C6FF3D]">
              DropRadar India · Never overpay again.
            </p>
            <h1
              className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0B1020] dark:text-[#F8FAFC] leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Track real prices across Indian stores before you buy.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#525D73] dark:text-[#94A3B8] max-w-2xl mx-auto">
              Paste any product link from Amazon.in, Flipkart, Myntra, Croma, Reliance Digital, or Nykaa to compare live store offers and 90-day price history.
            </p>
          </motion.div>

          <div className="mt-8">
            <SmartSearchBar showExamples />
          </div>

          {/* Utility & Quick Controls Strip */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleThemeSwitch}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] text-xs font-medium text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] transition-colors cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Switch to Midnight Navy</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#C6FF3D]" />
                  <span>Switch to Light Mode</span>
                </>
              )}
            </button>

            <PWAInstallButton compact />
          </div>

          {/* 4-Column Quantitative Proof Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
            <div className="rounded-[20px] bg-white/90 dark:bg-[#131A2E]/90 backdrop-blur-sm border border-slate-200 dark:border-[#253152] p-4 sm:p-5">
              <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Tracked Catalog</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                {data ? <CountUpNumber target={data.stats.trackedProducts} /> : '—'}
              </div>
              <div className="mt-0.5 text-xs text-[#525D73] dark:text-[#94A3B8]">90-day 6h snapshots</div>
            </div>

            <div className="rounded-[20px] bg-white/90 dark:bg-[#131A2E]/90 backdrop-blur-sm border border-slate-200 dark:border-[#253152] p-4 sm:p-5">
              <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Indian Retailers</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                {data ? <CountUpNumber target={data.stats.activeStores} /> : '—'}
              </div>
              <div className="mt-0.5 text-xs text-[#525D73] dark:text-[#94A3B8]">Official feed adapters</div>
            </div>

            <div className="rounded-[20px] bg-white/90 dark:bg-[#131A2E]/90 backdrop-blur-sm border border-slate-200 dark:border-[#253152] p-4 sm:p-5">
              <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Verified Lowest-Ever</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#15803D] dark:text-[#C6FF3D]">
                {data ? <CountUpNumber target={data.stats.lowestEverCount} /> : '—'}
              </div>
              <div className="mt-0.5 text-xs text-[#525D73] dark:text-[#94A3B8]">At or near all-time low</div>
            </div>

            <div className="rounded-[20px] bg-white/90 dark:bg-[#131A2E]/90 backdrop-blur-sm border border-slate-200 dark:border-[#253152] p-4 sm:p-5">
              <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Fake MRPs Flagged</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#D93829] dark:text-[#FF6B5E]">
                {data ? <CountUpNumber target={data.stats.flaggedFakeCount} /> : '—'}
              </div>
              <div className="mt-0.5 text-xs text-[#525D73] dark:text-[#94A3B8]">Inflated pre-sale anchors</div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 space-y-16">
        {error && (
          <div className="rounded-[20px] border border-[#FF6B5E]/40 bg-[#FF6B5E]/10 p-5 text-sm text-[#B91C1C] dark:text-[#FF6B5E]">
            Unable to connect to catalog right now. Please refresh in a moment.
          </div>
        )}

        {/* Section 0: Direct Access E-Commerce Hub */}
        {user ? (
          data && (
            <PlatformsHub
              ecommerceStores={data.ecommerceStores ?? []}
              userName={user.name}
            />
          )
        ) : (
          <section
            aria-label="Direct platform access preview"
            className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#15803D] dark:text-[#C6FF3D]">
                <Zap className="w-4 h-4" />
                <span>Direct E-Commerce Platform Access</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                Sign in to unlock your direct Indian E-Commerce marketplace launcher
              </h2>
              <p className="text-sm text-[#525D73] dark:text-[#94A3B8]">
                Jump directly into Amazon.in, Flipkart, Myntra, Ajio, Croma, Reliance Digital, Nykaa, and Tata CLiQ with instant price history and deal alerts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/login?redirect=/platforms"
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold hover:bg-[#b8f329] transition-colors whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                <span>Sign In for Direct Access</span>
              </Link>
              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 px-4 py-3 min-h-[44px] rounded-xl border border-slate-200 dark:border-[#253152] text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] transition-colors whitespace-nowrap"
              >
                <span>Compare Two Products</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        )}

        {/* Section 1: Bento Grid — Verified Price Drops & Fake Discount Radar */}
        <section aria-labelledby="bento-drops-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 id="bento-drops-heading" className="text-2xl sm:text-3xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                Verified Price Drops
              </h2>
              <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
                Audited against 90-day price averages — fake MRP spikes automatically excluded.
              </p>
            </div>
            <Link
              to="/deals"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1020] dark:text-[#C6FF3D] hover:underline whitespace-nowrap shrink-0"
            >
              <span>View all drops</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 h-[380px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-[180px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Dominant Left Bento Feature Card */}
              {leadDrop && (
                <Link
                  to={`/product/${leadDrop.slug}`}
                  className="lg:col-span-6 group flex flex-col justify-between rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] overflow-hidden hover:shadow-md transition-shadow"
                >
                  <div className="aspect-[4/3] w-full bg-[#F8FAFC] dark:bg-white/95 border-b border-slate-100 dark:border-[#253152] flex items-center justify-center p-6 overflow-hidden">
                    <img
                      src={leadDrop.imageUrl}
                      alt={leadDrop.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain object-center rounded-xl group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-6">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#525D73] dark:text-[#94A3B8]">
                      <span>{leadDrop.brand} · {leadDrop.category} · {leadDrop.storeCount} stores</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] dark:text-[#C6FF3D]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Lowest
                      </span>
                    </div>

                    <h3 className="mt-2 text-xl sm:text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                      {leadDrop.title}
                    </h3>

                    <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8] line-clamp-2">
                      {leadDrop.verdictReason}
                    </p>

                    <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3 pt-4 border-t border-slate-100 dark:border-[#253152]">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                          {formatInr(leadDrop.currentBestInr)}
                        </span>
                        <span className="font-mono tabular-nums text-sm line-through text-[#525D73] dark:text-[#94A3B8]">
                          {formatInr(leadDrop.avg90dInr)} avg
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#C6FF3D] text-[#0B1020] font-mono tabular-nums text-xs font-bold">
                        <ArrowDownRight className="w-3.5 h-3.5" />
                        {leadDrop.dropPercent}% below 90D avg
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              {/* Right 2x2 Bento Grid */}
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {secondaryDrops.map((item) => (
                  <Link
                    key={item.id}
                    to={`/product/${item.slug}`}
                    className="group flex flex-col justify-between rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-5 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#525D73] dark:text-[#94A3B8]">
                        <span>{item.bestStoreName}</span>
                        <span className="font-mono tabular-nums font-semibold text-[#D93829] dark:text-[#FF6B5E]">
                          -{item.dropPercent}%
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-[#0B1020] dark:text-[#F8FAFC] line-clamp-2">
                        {item.title}
                      </h3>
                    </div>

                    <div className="mt-4">
                      <div className="h-36 sm:h-40 w-full rounded-xl bg-[#F8FAFC] dark:bg-white/95 border border-slate-100 dark:border-[#253152] flex items-center justify-center p-3 overflow-hidden mb-3">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain object-center rounded-lg group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono tabular-nums text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                          {formatInr(item.currentBestInr)}
                        </span>
                        <span className="text-xs font-semibold text-[#15803D] dark:text-[#C6FF3D]">
                          {item.verdict}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Fake Discount Audit Spotlight */}
        {data?.flaggedShowcase && data.flaggedShowcase.length > 0 && (
          <section
            aria-labelledby="fake-discount-heading"
            className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-6 sm:p-8"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#253152]">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D93829] dark:text-[#FF6B5E]">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Fake Discount Detector</span>
                </div>
                <h2 id="fake-discount-heading" className="mt-1 text-xl sm:text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                  Inflated MRP alerts caught this week
                </h2>
              </div>
              <p className="text-sm text-[#525D73] dark:text-[#94A3B8] max-w-md">
                DropRadar audits pre-sale strike-through prices against 90-day medians so you never fall for synthetic discounts.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              {data.flaggedShowcase.map((item) => (
                <Link
                  key={item.id}
                  to={`/product/${item.slug}`}
                  className="group block py-2 hover:opacity-90 transition-opacity"
                >
                  <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">
                    {item.brand} · {item.bestStoreName} · Trust Score {item.trustScore}/100
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[#0B1020] dark:text-[#F8FAFC] group-hover:underline line-clamp-1">
                    {item.title}
                  </h3>
                  <div className="mt-2 flex items-baseline gap-2.5 font-mono tabular-nums">
                    <span className="text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                      {formatInr(item.currentBestInr)}
                    </span>
                    <span className="text-xs text-[#D93829] dark:text-[#FF6B5E] font-medium">
                      90D avg {formatInr(item.avg90dInr)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Section 3: Browse Tracked Catalog by Category */}
        <section aria-labelledby="catalog-heading">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h2 id="catalog-heading" className="text-2xl sm:text-3xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                Browse Indian Catalog
              </h2>
              <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
                Click any product for live store rankings, 90-day price chart, and buy verdict.
              </p>
            </div>

            {/* Category Segmented Filter Bar */}
            <div
              role="tablist"
              aria-label="Filter products by category"
              className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#EEF1F6] dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152]"
            >
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={selectedCategory === cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020]'
                      : 'text-[#525D73] dark:text-[#94A3B8] hover:text-[#0B1020] dark:hover:text-white'
                  }`}
                >
                  {cat}
                  {cat !== 'All' && data?.categoryCounts?.[cat] ? ` (${data.categoryCounts[cat]})` : ''}
                </button>
              ))}
            </div>
          </div>

          {isLoading || categoryLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-[360px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedCatalog.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          )}

          <div className="mt-8 text-center">
            <Link
              to="/search"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Explore all {data?.stats.trackedProducts ?? 50}+ tracked products
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
