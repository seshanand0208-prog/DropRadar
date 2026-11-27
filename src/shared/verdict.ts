// src/shared/verdict.ts
export type VerdictLabel = 'Great Deal' | 'Fair Price' | 'Wait' | 'Overpriced';

export interface PriceStats {
  currentBestInr: number;
  lowestEverInr: number;
  highestEverInr: number;
  avg90dInr: number;
  claimedMrpInr: number;
}

export interface BuyVerdictResult {
  verdict: VerdictLabel;
  score: number;
  deltaFromAvgPct: number;
  deltaFromLowPct: number;
  reason: string;
}

export interface FakeDiscountResult {
  isFakeDiscount: boolean;
  trustScore: number;
  trustLabel: 'Verified Real Drop' | 'Normal Pricing' | 'Suspicious MRP Hike' | 'Fake Discount Flagged';
  claimedDiscountPct: number;
  realDiscountPct: number;
  reason: string;
}

export interface SnapshotPoint {
  priceInr: number;
  claimedMrpInr: number;
  recordedAt: string | Date;
  saleEvent?: string | null;
}

/**
 * Rule-based Buy Verdict Engine:
 * Compares current lowest price against 90-day average and all-time low.
 */
export function computeBuyVerdict(stats: PriceStats): BuyVerdictResult {
  const { currentBestInr, lowestEverInr, highestEverInr, avg90dInr } = stats;
  const safeAvg = Math.max(avg90dInr, 1);
  const safeLow = Math.max(lowestEverInr, 1);

  const deltaFromAvgPct = Math.round(((currentBestInr - safeAvg) / safeAvg) * 100);
  const deltaFromLowPct = Math.round(((currentBestInr - safeLow) / safeLow) * 100);
  const range = Math.max(highestEverInr - safeLow, 1);
  const positionInRange = (currentBestInr - safeLow) / range;

  if (currentBestInr <= safeLow * 1.03 || deltaFromAvgPct <= -12) {
    const score = Math.min(98, Math.max(82, 95 - Math.max(0, deltaFromLowPct)));
    const reason =
      currentBestInr <= safeLow
        ? `At its lowest tracked price ever (₹${lowestEverInr.toLocaleString('en-IN')}) — ${Math.abs(deltaFromAvgPct)}% below the 90-day average.`
        : `Within ${deltaFromLowPct}% of its all-time low and ${Math.abs(deltaFromAvgPct)}% cheaper than the 90-day average of ₹${avg90dInr.toLocaleString('en-IN')}.`;
    return { verdict: 'Great Deal', score, deltaFromAvgPct, deltaFromLowPct, reason };
  }

  if (deltaFromAvgPct <= 4 && positionInRange <= 0.55) {
    const score = Math.round(72 - deltaFromAvgPct);
    const reason =
      deltaFromAvgPct <= 0
        ? `Priced ${Math.abs(deltaFromAvgPct)}% below its 90-day average (₹${avg90dInr.toLocaleString('en-IN')}). Solid value if you need it now.`
        : `Within ${deltaFromAvgPct}% of the 90-day average. Fair everyday pricing, though sales occasionally dip to ₹${lowestEverInr.toLocaleString('en-IN')}.`;
    return { verdict: 'Fair Price', score, deltaFromAvgPct, deltaFromLowPct, reason };
  }

  if (deltaFromAvgPct <= 14) {
    const score = Math.max(35, Math.round(58 - deltaFromAvgPct));
    const reason = `Currently ${deltaFromAvgPct}% above the 90-day average (₹${avg90dInr.toLocaleString('en-IN')}). Set a price alert — drops near ₹${Math.round(avg90dInr * 0.94).toLocaleString('en-IN')} happen regularly.`;
    return { verdict: 'Wait', score, deltaFromAvgPct, deltaFromLowPct, reason };
  }

  const score = Math.max(12, Math.round(35 - deltaFromAvgPct * 0.5));
  const reason = `Overpriced at ${deltaFromAvgPct}% above the 90-day average and ${deltaFromLowPct}% above its lowest price (₹${lowestEverInr.toLocaleString('en-IN')}). Wait for the next drop.`;
  return { verdict: 'Overpriced', score, deltaFromAvgPct, deltaFromLowPct, reason };
}

/**
 * Fake Discount Detector:
 * Evaluates whether the retailer's claimed MRP / strike-through price was
 * artificially inflated just before a sale, or exceeds realistic 90-day norms.
 */
export function detectFakeDiscount(
  currentBestInr: number,
  claimedMrpInr: number,
  avg90dInr: number,
  snapshots: SnapshotPoint[] = [],
): FakeDiscountResult {
  const safeMrp = Math.max(claimedMrpInr, currentBestInr);
  const claimedDiscountPct = Math.round(((safeMrp - currentBestInr) / safeMrp) * 100);
  const realDiscountPct = Math.round(((avg90dInr - currentBestInr) / Math.max(avg90dInr, 1)) * 100);

  // Check if claimed MRP jumped recently compared to older snapshots
  let recentMrpHike = false;
  if (snapshots.length >= 10) {
    const sorted = [...snapshots].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
    );
    const earlySlice = sorted.slice(0, Math.floor(sorted.length * 0.7));
    const recentSlice = sorted.slice(Math.floor(sorted.length * 0.8));
    const earlyMedianMrp =
      earlySlice.reduce((sum, s) => sum + s.claimedMrpInr, 0) / Math.max(earlySlice.length, 1);
    const recentMaxMrp = Math.max(...recentSlice.map((s) => s.claimedMrpInr));

    if (recentMaxMrp > earlyMedianMrp * 1.15 && currentBestInr >= avg90dInr * 0.96) {
      recentMrpHike = true;
    }
  }

  const mrpInflatedOverAvg = safeMrp > avg90dInr * 1.45 && realDiscountPct <= 5;

  if (recentMrpHike || mrpInflatedOverAvg) {
    const trustScore = recentMrpHike ? 28 : 42;
    const reason = recentMrpHike
      ? `Strike-through MRP jumped to ₹${safeMrp.toLocaleString('en-IN')} right before the promo, making a ${claimedDiscountPct}% tag look bigger than the actual ${Math.max(0, realDiscountPct)}% drop.`
      : `Advertises "${claimedDiscountPct}% off" against an inflated ₹${safeMrp.toLocaleString('en-IN')} MRP, while the actual price sits near the 90-day average (₹${avg90dInr.toLocaleString('en-IN')}).`;
    return {
      isFakeDiscount: true,
      trustScore,
      trustLabel: 'Fake Discount Flagged',
      claimedDiscountPct,
      realDiscountPct,
      reason,
    };
  }

  if (claimedDiscountPct - Math.max(0, realDiscountPct) >= 22 && realDiscountPct < 8) {
    return {
      isFakeDiscount: false,
      trustScore: 64,
      trustLabel: 'Suspicious MRP Hike',
      claimedDiscountPct,
      realDiscountPct,
      reason: `Banner discount (${claimedDiscountPct}% off MRP) overstates real savings — price is only ${Math.max(0, realDiscountPct)}% below the 90-day average.`,
    };
  }

  if (realDiscountPct >= 10) {
    return {
      isFakeDiscount: false,
      trustScore: 95,
      trustLabel: 'Verified Real Drop',
      claimedDiscountPct,
      realDiscountPct,
      reason: `Genuine price cut: ₹${currentBestInr.toLocaleString('en-IN')} is ${realDiscountPct}% lower than the 90-day historical average with consistent MRP history.`,
    };
  }

  return {
    isFakeDiscount: false,
    trustScore: 84,
    trustLabel: 'Normal Pricing',
    claimedDiscountPct,
    realDiscountPct,
    reason: `Standard store pricing with consistent MRP baseline (₹${safeMrp.toLocaleString('en-IN')}) over the last 90 days.`,
  };
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
