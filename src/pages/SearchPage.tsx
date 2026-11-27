// src/pages/SearchPage.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link2, SearchX } from 'lucide-react';
import { SearchResponse } from '../types';
import { SmartSearchBar } from '../components/SmartSearchBar';
import { ProductCard } from '../components/ProductCard';

const CATEGORIES = ['All', 'Mobiles', 'Laptops', 'Monitors', 'Audio', 'Fashion', 'Home', 'Beauty', 'Appliances'];
const STORES = [
  { slug: 'all', name: 'All Stores' },
  { slug: 'amazon', name: 'Amazon.in' },
  { slug: 'flipkart', name: 'Flipkart' },
  { slug: 'myntra', name: 'Myntra' },
  { slug: 'ajio', name: 'Ajio' },
  { slug: 'croma', name: 'Croma' },
  { slug: 'reliancedigital', name: 'Reliance Digital' },
  { slug: 'nykaa', name: 'Nykaa' },
  { slug: 'tatacliq', name: 'Tata CLiQ' },
];
const VERDICTS = ['all', 'Great Deal', 'Fair Price', 'Wait', 'Overpriced'];

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const q = searchParams.get('q') || '';

  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [store, setStore] = useState(searchParams.get('store') || 'all');
  const [verdict, setVerdict] = useState('all');
  const [sort, setSort] = useState('relevance');

  useEffect(() => {
    setCategory(searchParams.get('category') || 'All');
    setStore(searchParams.get('store') || 'all');
  }, [searchParams]);

  const { data, isLoading, error } = useQuery<SearchResponse>({
    queryKey: ['search', q, category, store, verdict, sort],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (category !== 'All') params.set('category', category);
      if (store !== 'all') params.set('store', store);
      if (verdict !== 'all') params.set('verdict', verdict);
      if (sort !== 'relevance') params.set('sort', sort);
      const res = await fetch(`/api/search?${params.toString()}`);
      if (!res.ok) throw new Error('Search request failed');
      return res.json();
    },
  });

  useEffect(() => {
    if (data?.exactMatchSlug) {
      navigate(`/product/${data.exactMatchSlug}`, { replace: true });
    }
  }, [data?.exactMatchSlug, navigate]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12">
      <div className="mb-8">
        <SmartSearchBar initialQuery={q} compact />
      </div>

      {/* Store URL normalization insight if user pasted a link */}
      {data?.urlAnalysis?.isUrl && (
        <div className="mb-6 rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Link2 className="w-5 h-5 text-[#0B1020] dark:text-[#C6FF3D] mt-0.5 shrink-0" />
            <div className="text-sm">
              <div className="font-semibold text-[#0B1020] dark:text-[#F8FAFC]">
                {data.urlAnalysis.storeName
                  ? `Detected ${data.urlAnalysis.storeName} product link`
                  : 'URL inspected'}
              </div>
              <div className="mt-0.5 text-xs text-[#525D73] dark:text-[#94A3B8]">
                {data.urlAnalysis.error
                  ? data.urlAnalysis.error
                  : `Normalized tokens: ${data.urlAnalysis.extractedKeywords.join(', ') || 'matched SKU'} ${
                      data.urlAnalysis.extractedSku ? `· ID ${data.urlAnalysis.extractedSku}` : ''
                    }`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#253152]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
            {q ? `Results for "${q}"` : 'All Tracked Products'}
          </h1>
          <p className="text-xs sm:text-sm text-[#525D73] dark:text-[#94A3B8] mt-0.5">
            {isLoading ? 'Matching across Indian stores...' : `${data?.results.length ?? 0} matching products`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] text-xs font-medium text-[#0B1020] dark:text-[#F8FAFC]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by store"
            value={store}
            onChange={(e) => setStore(e.target.value)}
            className="px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] text-xs font-medium text-[#0B1020] dark:text-[#F8FAFC]"
          >
            {STORES.map((s) => (
              <option key={s.slug} value={s.slug}>{s.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by buy verdict"
            value={verdict}
            onChange={(e) => setVerdict(e.target.value)}
            className="px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] text-xs font-medium text-[#0B1020] dark:text-[#F8FAFC]"
          >
            {VERDICTS.map((v) => (
              <option key={v} value={v}>{v === 'all' ? 'All Verdicts' : v}</option>
            ))}
          </select>

          <select
            aria-label="Sort results"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] text-xs font-medium text-[#0B1020] dark:text-[#F8FAFC]"
          >
            <option value="relevance">Relevance</option>
            <option value="drop_desc">Biggest Drop vs Avg</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-[20px] border border-[#FF6B5E]/40 bg-[#FF6B5E]/10 p-5 text-sm text-[#B91C1C] dark:text-[#FF6B5E]">
          Unable to search catalog right now. Please try again.
        </div>
      )}

      {isLoading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-[360px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
          ))}
        </div>
      ) : data && data.results.length === 0 ? (
        <div className="mt-12 rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-12 text-center">
          <SearchX className="w-10 h-10 mx-auto text-[#525D73] dark:text-[#94A3B8]" />
          <h2 className="mt-3 text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">No matching products found</h2>
          <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Try clearing your store/verdict filters or search by brand name like Apple, Samsung, Sony, or Dyson.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setStore('all');
              setVerdict('all');
              navigate('/search');
            }}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-sm font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.results.map((item) => (
            <ProductCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
