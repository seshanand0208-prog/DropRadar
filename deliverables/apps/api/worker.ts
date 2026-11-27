// deliverables/apps/api/worker.ts
// BullMQ + Redis 6-hour scheduled price-refresh & alert dispatch worker reference
// For self-hosted Node deployments with Redis (Phase 2 expands full alert dispatching).
import { Queue, Worker } from 'bullmq';

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

export const priceRefreshQueue = new Queue('dropradar-price-refresh', {
  connection: { url: REDIS_URL },
});

export async function scheduleSixHourRefresh() {
  await priceRefreshQueue.add(
    'refresh-all-listings',
    { triggeredAt: new Date().toISOString() },
    {
      repeat: { every: 6 * 60 * 60 * 1000 }, // Every 6 hours
      removeOnComplete: 50,
      removeOnFail: 100,
    },
  );
}

export function startPriceRefreshWorker(
  processListingFn: (listingId: number) => Promise<void>,
) {
  const worker = new Worker(
    'dropradar-price-refresh',
    async (job) => {
      if (job.name === 'refresh-listing' && job.data?.listingId) {
        await processListingFn(Number(job.data.listingId));
      }
    },
    {
      connection: { url: REDIS_URL },
      concurrency: 5,
      limiter: { max: 10, duration: 1000 }, // Respect store rate limits
    },
  );

  worker.on('failed', (job, err) => {
    console.error(`[BullMQ] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
