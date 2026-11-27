// src/components/PlatformsHub.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, ShoppingBag } from 'lucide-react';
import { StoreInfo } from '../types';

interface PlatformsHubProps {
  ecommerceStores: StoreInfo[];
  userName?: string | null;
  compactHeader?: boolean;
}

export function PlatformsHub({
  ecommerceStores,
  userName,
  compactHeader = false,
}: PlatformsHubProps) {
  return (
    <section aria-labelledby="platforms-hub-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-slate-200 dark:border-[#253152]">
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B1020] dark:bg-[#1B243D] text-[#C6FF3D] shrink-0 mt-0.5">
            <ShoppingBag className="w-5 h-5" />
          </span>
          <div>
            {userName && (
              <p className="text-xs font-semibold tracking-wide text-[#15803D] dark:text-[#C6FF3D] mb-0.5">
                Signed in as {userName} · Direct Platform Access Unlocked
              </p>
            )}
            <h2
              id="platforms-hub-heading"
              className={
                compactHeader
                  ? 'text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-[#F8FAFC]'
                  : 'text-2xl sm:text-3xl font-bold text-[#0B1020] dark:text-[#F8FAFC]'
              }
            >
              Indian E-Commerce Platforms Hub
            </h2>
            <p className="mt-1 text-sm text-[#525D73] dark:text-[#94A3B8]">
              Open any supported Indian marketplace directly or filter live price history and deals by store.
            </p>
          </div>
        </div>

        <Link
          to="/search"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1020] dark:text-[#C6FF3D] hover:underline whitespace-nowrap shrink-0"
        >
          <span>Browse all store deals</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ecommerceStores.map((store) => (
          <div
            key={store.slug}
            className="flex flex-col justify-between rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: store.accentColor }}
                    aria-hidden="true"
                  />
                  <h3 className="font-bold text-base text-[#0B1020] dark:text-[#F8FAFC] truncate">
                    {store.name}
                  </h3>
                </div>
              </div>

              <p className="mt-1.5 text-xs text-[#525D73] dark:text-[#94A3B8] truncate">
                {store.domain} · {store.deliveryLabel || 'Standard delivery'}
              </p>
            </div>

            <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-[#253152] flex items-center gap-2">
              <a
                href={store.directUrl || `https://${store.domain}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>Direct Access</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <Link
                to={`/search?store=${encodeURIComponent(store.slug)}`}
                className="inline-flex items-center justify-center px-3 py-2 min-h-[38px] rounded-xl border border-slate-200 dark:border-[#253152] text-xs font-semibold text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1B243D] transition-colors whitespace-nowrap"
              >
                Deals
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
