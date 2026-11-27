// src/pages/WatchlistPage.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Trash2, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatInr } from '../shared/verdict';

interface WishlistResponse {
  items: Array<{
    id: number;
    productId: number;
    savedPriceInr: number;
    product: {
      id: number;
      slug: string;
      title: string;
      brand: string;
      imageUrl: string;
      currentBestInr: number;
      lowestEverInr: number;
    } | null;
  }>;
}

export function WatchlistPage() {
  const { user, authFetch } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<WishlistResponse>({
    queryKey: ['my-wishlist', user?.uid ?? 'guest'],
    enabled: !!user,
    queryFn: async () => {
      const res = await authFetch('/api/wishlist');
      if (!res.ok) throw new Error('Failed to load watchlist');
      return res.json();
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (productId: number) => {
      const res = await authFetch('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      if (!res.ok) throw new Error('Failed to remove');
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-wishlist'] }),
  });

  const simulateDrop = useMutation({
    mutationFn: async (productId: number) => {
      const res = await authFetch(`/api/products/${productId}/simulate-drop`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to trigger drop alert');
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-wishlist'] }),
  });

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <Bookmark className="w-10 h-10 mx-auto text-[#525D73] dark:text-[#C6FF3D]" />
        <h1 className="mt-3 text-2xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">Your Watchlist</h1>
        <p className="mt-2 text-sm text-[#525D73] dark:text-[#94A3B8]">
          Sign in to save products and track price changes from your watchlist.
        </p>
        <Link
          to="/login?redirect=/watchlist"
          className="inline-block mt-6 px-6 py-3 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold"
        >
          Sign In to View Watchlist
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]">
            Saved Watchlist
          </h1>
          <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Products you are monitoring for upcoming price drops.
          </p>
        </div>
        <Link
          to="/search"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-xs font-semibold"
        >
          Discover Products
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-[20px] bg-slate-200 dark:bg-[#131A2E] animate-pulse" />
          ))}
        </div>
      ) : !data?.items.length ? (
        <div className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-12 text-center">
          <Bookmark className="w-9 h-9 mx-auto text-[#525D73] dark:text-[#94A3B8]" />
          <h2 className="mt-3 text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">Watchlist is empty</h2>
          <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
            Save any product from its detail page to watch price changes over time.
          </p>
          <Link
            to="/search"
            className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-[#C6FF3D] text-[#0B1020] text-sm font-bold"
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.items.map((item) => {
            if (!item.product) return null;
            const diff = item.savedPriceInr - item.product.currentBestInr;
            return (
              <div
                key={item.id}
                className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] overflow-hidden flex flex-col"
              >
                <Link
                  to={`/product/${item.product.slug}`}
                  className="aspect-[4/3] w-full bg-[#F8FAFC] dark:bg-white/95 border-b border-slate-100 dark:border-[#253152] flex items-center justify-center p-4 overflow-hidden"
                >
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center rounded-lg"
                  />
                </Link>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">{item.product.brand}</div>
                    <Link
                      to={`/product/${item.product.slug}`}
                      className="mt-1 block text-base font-bold text-[#0B1020] dark:text-[#F8FAFC] hover:underline line-clamp-2"
                    >
                      {item.product.title}
                    </Link>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#253152] flex items-center justify-between">
                    <div>
                      <div className="font-mono tabular-nums text-lg font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                        {formatInr(item.product.currentBestInr)}
                      </div>
                      {diff > 0 && (
                        <div className="text-xs font-medium text-[#15803D] dark:text-[#C6FF3D]">
                          Dropped {formatInr(diff)} since saved
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={simulateDrop.isPending}
                        onClick={() => simulateDrop.mutate(item.productId)}
                        title="Test live price drop alert on linked devices"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C6FF3D] text-[#0B1020] text-xs font-bold hover:bg-[#b8f329] cursor-pointer disabled:opacity-60"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Test Drop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(item.productId)}
                        aria-label="Remove from watchlist"
                        className="p-2 rounded-lg text-[#525D73] hover:text-[#D93829] dark:text-[#94A3B8] dark:hover:text-[#FF6B5E] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
