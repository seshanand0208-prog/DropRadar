// src/components/SmartSearchBar.tsx
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Link2, Search } from 'lucide-react';

const DETECTABLE_STORES: Array<{ match: RegExp; name: string }> = [
  { match: /amazon\.in|amzn\.in/i, name: 'Amazon.in' },
  { match: /flipkart\.com/i, name: 'Flipkart' },
  { match: /myntra\.com/i, name: 'Myntra' },
  { match: /ajio\.com/i, name: 'Ajio' },
  { match: /croma\.com/i, name: 'Croma' },
  { match: /reliancedigital\.in/i, name: 'Reliance Digital' },
  { match: /nykaa\.com/i, name: 'Nykaa' },
  { match: /tatacliq\.com/i, name: 'Tata CLiQ' },
];

const QUICK_EXAMPLES = [
  { label: 'iQOO Neo 10', query: 'iQOO Neo 10' },
  { label: 'Monitors', query: 'monitor' },
  { label: 'Laptop', query: 'laptop' },
  { label: 'iPhone 16', query: 'iPhone 16' },
  { label: 'Sony WH-1000XM5', query: 'Sony WH-1000XM5' },
];

export function SmartSearchBar({
  initialQuery = '',
  showExamples = false,
  compact = false,
}: {
  initialQuery?: string;
  showExamples?: boolean;
  compact?: boolean;
}) {
  const [value, setValue] = useState(initialQuery);
  const navigate = useNavigate();

  const detectedStore = useMemo(() => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    return DETECTABLE_STORES.find((s) => s.match.test(trimmed)) || null;
  }, [value]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Search products or paste an Indian store URL"
        className={`relative flex items-center w-full rounded-full bg-white dark:bg-[#131A2E] border border-slate-300 dark:border-[#253152] shadow-sm focus-within:border-[#0B1020] dark:focus-within:border-[#C6FF3D] transition-colors ${
          compact ? 'p-1.5 pl-4' : 'p-2 pl-5 sm:pl-6'
        }`}
      >
        <span className="text-[#525D73] dark:text-[#94A3B8] mr-3 shrink-0">
          {detectedStore ? (
            <Link2 className="w-5 h-5 text-[#0B1020] dark:text-[#C6FF3D]" />
          ) : (
            <Search className="w-5 h-5" />
          )}
        </span>

        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste Amazon.in, Flipkart, Myntra, Croma URL or search product..."
          aria-label="Product URL or keyword"
          className={`flex-1 min-w-0 bg-transparent text-[#0B1020] dark:text-[#F8FAFC] placeholder:text-[#525D73] dark:placeholder:text-[#94A3B8] focus:outline-none ${
            compact ? 'text-sm py-1.5' : 'text-sm sm:text-base py-2.5'
          }`}
        />

        {detectedStore && (
          <span className="hidden sm:inline-block text-xs font-medium text-[#0B1020] dark:text-[#C6FF3D] mr-3 whitespace-nowrap shrink-0">
            Detected: {detectedStore.name}
          </span>
        )}

        <button
          type="submit"
          className={`inline-flex items-center gap-2 rounded-full bg-[#C6FF3D] text-[#0B1020] font-semibold hover:bg-[#b8f329] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-4 py-2 text-xs' : 'px-5 sm:px-6 py-2.5 sm:py-3 text-sm'
          }`}
        >
          <span>Compare</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      {showExamples && (
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-[#525D73] dark:text-[#94A3B8] mr-1">Try:</span>
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setValue(ex.query);
                navigate(`/search?q=${encodeURIComponent(ex.query)}`);
              }}
              className="px-3 py-1.5 min-h-[32px] rounded-lg bg-slate-200/70 dark:bg-[#1B243D] text-[#0B1020] dark:text-[#F8FAFC] hover:bg-slate-300/80 dark:hover:bg-[#253152] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
