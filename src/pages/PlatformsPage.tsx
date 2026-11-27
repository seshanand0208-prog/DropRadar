// src/pages/PlatformsPage.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Lock } from 'lucide-react';
import { HomeFeedResponse } from '../types';
import { useAuth } from '../context/AuthContext';
import { SmartSearchBar } from '../components/SmartSearchBar';
import { PlatformsHub } from '../components/PlatformsHub';

export function PlatformsPage() {
  const { user, loading: authLoading } = useAuth();

  const { data, isLoading, error } = useQuery<HomeFeedResponse>({
    queryKey: ['home-feed'],
    queryFn: async () => {
      const res = await fetch('/api/home');
      if (!res.ok) throw new Error('Unable to load platforms directory.');
      return res.json();
    },
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-10">
      <SmartSearchBar compact />

      {!authLoading && !user ? (
        <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-8 sm:p-10 text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#EEF1F6] dark:bg-[#1B243D] text-[#0B1020] dark:text-[#C6FF3D] mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
            Sign in for Direct E-Commerce Platform Access
          </h1>
          <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Unlock direct store launch links across Amazon.in, Flipkart, Myntra, Ajio, Croma, Reliance Digital, Nykaa, and Tata CLiQ inside your account.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/login?redirect=/platforms"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold hover:bg-[#b8f329] transition-colors"
            >
              <span>Sign In to Access Platforms</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/search"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-[#253152] text-sm font-semibold text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] transition-colors"
            >
              Browse Catalog
            </Link>
          </div>
        </div>
      ) : isLoading ? (
        <div className="space-y-6">
          <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="h-36 rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="rounded-[20px] border border-[#FF6B5E]/40 bg-[#FF6B5E]/10 p-5 text-sm text-[#B91C1C] dark:text-[#FF6B5E]">
          Unable to load platforms right now. Please refresh in a moment.
        </div>
      ) : (
        <PlatformsHub
          ecommerceStores={data?.ecommerceStores ?? []}
          userName={user?.name}
        />
      )}
    </div>
  );
}
