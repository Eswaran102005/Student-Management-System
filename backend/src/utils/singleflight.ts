import { getCache, setCache, invalidateCache } from '../config/redis';

const inFlightRequests = new Map<string, Promise<any>>();
const cacheStats = {
  hits: 0,
  misses: 0,
  coalesced: 0,
};

export function getSingleflightStats() {
  const total = cacheStats.hits + cacheStats.misses;
  return {
    ...cacheStats,
    inFlightCount: inFlightRequests.size,
    hitRatio: total > 0 ? Math.round((cacheStats.hits / total) * 1000) / 10 : 0,
  };
}

/**
 * Singleflight (Request Coalescing) + Cache-Aside helper.
 * Prevents thundering herd / cache stampedes when hundreds of users request
 * the same dashboard, analytics, or cascading master data concurrently.
 */
export async function withSingleflight<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
  options?: { bypassCache?: boolean }
): Promise<T> {
  if (!options?.bypassCache) {
    const cached = await getCache<T>(key);
    if (cached !== null) {
      cacheStats.hits++;
      return cached;
    }
  }

  const existing = inFlightRequests.get(key);
  if (existing) {
    cacheStats.coalesced++;
    return existing as Promise<T>;
  }

  cacheStats.misses++;
  const promise = (async () => {
    try {
      const fresh = await fetcher();
      await setCache(key, fresh, ttlSeconds);
      return fresh;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}

export async function invalidateSingleflightPrefix(prefix: string): Promise<void> {
  await invalidateCache(`${prefix}*`);
}
