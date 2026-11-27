// src/components/ProductCard.tsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownRight, CheckCircle2, Package } from 'lucide-react';
import { ProductCardItem } from '../types';
import { formatInr } from '../shared/verdict';

export function ProductCard({ item }: { item: ProductCardItem }) {
  const [imgFailed, setImgFailed] = useState(false);

  const verdictColor =
    item.verdict === 'Great Deal'
      ? 'text-[#15803D] dark:text-[#C6FF3D]'
      : item.verdict === 'Fair Price'
        ? 'text-[#0B1020] dark:text-[#E2E8F0]'
        : item.verdict === 'Wait'
          ? 'text-[#B45309] dark:text-[#FBBF24]'
          : 'text-[#B91C1C] dark:text-[#FF6B5E]';

  return (
    <Link
      to={`/product/${item.slug}`}
      className="group flex flex-col rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-150"
    >
      {/* Image area (centered studio showcase frame, never clipped) */}
      <div className="relative aspect-[4/3] w-full bg-[#F8FAFC] dark:bg-white/95 border-b border-slate-100 dark:border-[#253152] flex items-center justify-center p-4 overflow-hidden">
        {!imgFailed ? (
          <img
            key={item.imageUrl}
            src={item.imageUrl}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain object-center rounded-lg group-hover:scale-[1.03] transition-transform duration-200"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-[#525D73]">
            <Package className="w-8 h-8 mb-2 opacity-60" />
            <span className="text-xs font-medium line-clamp-2">{item.brand}</span>
          </div>
        )}
      </div>

      {/* Card body: Clean unboxed metadata + Title + Monospace Prices */}
      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center gap-1.5 text-xs text-[#525D73] dark:text-[#94A3B8] truncate">
          <span className="font-medium text-[#0B1020] dark:text-[#E2E8F0]">{item.brand}</span>
          <span aria-hidden="true">·</span>
          <span>{item.category}</span>
          <span aria-hidden="true">·</span>
          <span>{item.storeCount} stores</span>
        </div>

        <h3 className="mt-1.5 text-base font-semibold leading-snug text-[#0B1020] dark:text-[#F8FAFC] line-clamp-2 min-h-[2.75rem]">
          {item.title}
        </h3>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
                {formatInr(item.currentBestInr)}
              </span>
              <span className="font-mono tabular-nums text-xs line-through text-[#525D73] dark:text-[#94A3B8]">
                {formatInr(item.mrpInr)}
              </span>
            </div>

            {item.dropPercent > 0 && !item.isFakeDiscount && (
              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-semibold text-[#D93829] dark:text-[#FF6B5E] whitespace-nowrap shrink-0">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {item.dropPercent}% vs avg
              </span>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#253152] flex items-center justify-between gap-2 text-xs">
            <span className="text-[#525D73] dark:text-[#94A3B8] truncate">
              Best on <strong className="font-semibold text-[#0B1020] dark:text-[#F8FAFC]">{item.bestStoreName}</strong>
            </span>

            {item.isFakeDiscount ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#D93829] dark:text-[#FF6B5E] whitespace-nowrap shrink-0">
                <AlertTriangle className="w-3.5 h-3.5" />
                MRP Inflated
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 ${verdictColor}`}>
                {item.verdict === 'Great Deal' && <CheckCircle2 className="w-3.5 h-3.5" />}
                {item.verdict}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
