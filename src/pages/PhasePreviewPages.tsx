// src/pages/PhasePreviewPages.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { HomeFeedResponse } from '../types';
import { ProductCard } from '../components/ProductCard';

export function DealsPage() {
  const { data, isLoading } = useQuery<HomeFeedResponse>({
    queryKey: ['home-feed'],
    queryFn: async () => {
      const res = await fetch('/api/home');
      if (!res.ok) throw new Error('Failed to load deals');
      return res.json();
    },
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
            Verified Lowest-Ever Deals
          </h1>
          <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Sorted by drop below 90-day average · Fake MRP spikes filtered out automatically.
          </p>
        </div>
        <Link
          to="/search"
          className="text-sm font-semibold text-[#0B1020] dark:text-[#C6FF3D] hover:underline"
        >
          Advanced Search Filters
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-[360px] rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...(data?.heroDrops ?? []), ...(data?.featuredCatalog ?? [])]
            .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx && !v.isFakeDiscount)
            .map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
        </div>
      )}
    </div>
  );
}

export function StaticInfoPage({ title, body }: { title: string; body: string }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">{title}</h1>
      <p className="mt-4 text-base text-[#525D73] dark:text-[#94A3B8] leading-relaxed whitespace-pre-line">
        {body}
      </p>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <div className="font-mono text-5xl font-extrabold text-[#0B1020] dark:text-[#C6FF3D]">404</div>
      <h1 className="mt-3 text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">Page not found</h1>
      <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8]">
        The product or route you requested could not be found on DropRadar.
      </p>
      <Link
        to="/"
        className="inline-block mt-6 px-6 py-3 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold"
      >
        Back to Home
      </Link>
    </div>
  );
}
