// src/components/PriceHistoryChart.tsx
import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PriceHistoryPoint } from '../types';
import { formatInr } from '../shared/verdict';
import { useTheme } from '../context/ThemeContext';

export type TimeRange = '7d' | '30d' | '90d' | '1y' | 'all';

const RANGES: Array<{ id: TimeRange; label: string }> = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: '1y', label: '1Y' },
  { id: 'all', label: 'All' },
];

interface ChartDatum {
  ts: number;
  dateLabel: string;
  fullDate: string;
  priceInr: number;
  claimedMrpInr: number;
  saleEvent: string | null;
}

export function PriceHistoryChart({
  history,
  range,
  onRangeChange,
  lowestEverInr,
  highestEverInr,
  avg90dInr,
  currentBestInr,
  loading,
}: {
  history: PriceHistoryPoint[];
  range: TimeRange;
  onRangeChange: (next: TimeRange) => void;
  lowestEverInr: number;
  highestEverInr: number;
  avg90dInr: number;
  currentBestInr: number;
  loading?: boolean;
}) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const chartData: ChartDatum[] = useMemo(() => {
    return history.map((pt) => {
      const d = new Date(pt.recordedAt);
      return {
        ts: d.getTime(),
        dateLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        fullDate: d.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: range === '7d' ? '2-digit' : undefined,
          minute: range === '7d' ? '2-digit' : undefined,
        }),
        priceInr: pt.priceInr,
        claimedMrpInr: pt.claimedMrpInr,
        saleEvent: pt.saleEvent,
      };
    });
  }, [history, range]);

  const lowestPoint = useMemo(() => {
    if (!chartData.length) return null;
    return chartData.reduce((min, cur) => (cur.priceInr < min.priceInr ? cur : min), chartData[0]);
  }, [chartData]);

  const saleMarkers = useMemo(() => {
    const seen = new Set<string>();
    const out: ChartDatum[] = [];
    for (const d of chartData) {
      if (d.saleEvent && !seen.has(d.saleEvent)) {
        seen.add(d.saleEvent);
        out.push(d);
      }
    }
    return out;
  }, [chartData]);

  const strokeColor = isDark ? '#C6FF3D' : '#0B1020';
  const gridColor = isDark ? '#253152' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#525D73';

  return (
    <section
      aria-label="Historical price chart"
      className="rounded-[20px] bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-[#253152] p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
            Price History & Sale Timeline
          </h2>
          <p className="text-xs sm:text-sm text-[#525D73] dark:text-[#94A3B8] mt-0.5">
            Tracked every 6 hours with Indian sale event markers
          </p>
        </div>

        {/* Interactive Range Segmented Controls */}
        <div
          role="group"
          aria-label="Chart time range"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF1F6] dark:bg-[#1B243D] self-start sm:self-auto"
        >
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onRangeChange(r.id)}
              className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                range === r.id
                  ? 'bg-[#0B1020] dark:bg-[#C6FF3D] text-white dark:text-[#0B1020] shadow-xs'
                  : 'text-[#525D73] dark:text-[#94A3B8] hover:text-[#0B1020] dark:hover:text-white'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-column Key Price Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pb-5 border-b border-slate-200 dark:border-[#253152]">
        <div>
          <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Current Best</div>
          <div className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
            {formatInr(currentBestInr)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Lowest Ever</div>
          <div className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-bold text-[#D93829] dark:text-[#FF6B5E]">
            {formatInr(lowestEverInr)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">90D Average</div>
          <div className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-bold text-[#0B1020] dark:text-[#F8FAFC]">
            {formatInr(avg90dInr)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#525D73] dark:text-[#94A3B8]">Highest Tracked</div>
          <div className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-bold text-[#525D73] dark:text-[#94A3B8]">
            {formatInr(highestEverInr)}
          </div>
        </div>
      </div>

      {/* Recharts Interactive Gradient Area Chart */}
      <div className="mt-6 h-[300px] sm:h-[340px] w-full">
        {loading ? (
          <div className="w-full h-full rounded-xl bg-[#EEF1F6] dark:bg-[#1B243D] animate-pulse" />
        ) : chartData.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-sm text-[#525D73] dark:text-[#94A3B8]">
            No snapshots available for this timeframe yet.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 18, right: 16, left: 6, bottom: 8 }}>
              <defs>
                <linearGradient id="dropRadarArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={isDark ? '#C6FF3D' : '#0B1020'} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={isDark ? '#C6FF3D' : '#0B1020'} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey="dateLabel"
                tick={{ fill: tickColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={28}
              />
              <YAxis
                tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                tickLine={false}
                axisLine={false}
                width={54}
                domain={['dataMin - 500', 'dataMax + 500']}
              />
              <Tooltip
                cursor={{ stroke: '#FF6B5E', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as ChartDatum;
                  return (
                    <div className="rounded-xl bg-[#0B1020] text-white border border-[#253152] px-3.5 py-2.5 shadow-xl text-xs">
                      <div className="text-[#94A3B8]">{pt.fullDate}</div>
                      <div className="mt-1 font-mono tabular-nums text-base font-bold text-[#C6FF3D]">
                        {formatInr(pt.priceInr)}
                      </div>
                      <div className="mt-0.5 text-[#94A3B8] font-mono tabular-nums">
                        MRP: {formatInr(pt.claimedMrpInr)}
                      </div>
                      {pt.saleEvent && (
                        <div className="mt-1.5 pt-1.5 border-t border-[#253152] font-semibold text-[#FF6B5E]">
                          Sale: {pt.saleEvent}
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <ReferenceLine
                y={avg90dInr}
                stroke={isDark ? '#64748B' : '#94A3B8'}
                strokeDasharray="4 4"
                label={{
                  value: `Avg ${formatInr(avg90dInr)}`,
                  position: 'insideTopRight',
                  fill: tickColor,
                  fontSize: 11,
                }}
              />
              {saleMarkers.map((sm) => (
                <ReferenceLine
                  key={sm.saleEvent}
                  x={sm.dateLabel}
                  stroke="#FF6B5E"
                  strokeOpacity={0.55}
                  strokeDasharray="3 3"
                />
              ))}
              <Area
                type="monotone"
                dataKey="priceInr"
                stroke={strokeColor}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#dropRadarArea)"
                activeDot={{ r: 5, fill: '#FF6B5E', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              {lowestPoint && (
                <ReferenceDot
                  x={lowestPoint.dateLabel}
                  y={lowestPoint.priceInr}
                  r={6}
                  fill="#FF6B5E"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Sale events legend strip */}
      {saleMarkers.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#253152] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#525D73] dark:text-[#94A3B8]">
          <span className="font-semibold text-[#0B1020] dark:text-[#F8FAFC]">Sale Events:</span>
          {saleMarkers.map((sm) => (
            <span key={sm.saleEvent} className="inline-flex items-center gap-1.5">
              <span className="text-[#D93829] dark:text-[#FF6B5E] font-medium">{sm.saleEvent}</span>
              <span>({sm.dateLabel})</span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
