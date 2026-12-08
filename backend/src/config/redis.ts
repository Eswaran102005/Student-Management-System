import Redis, { RedisOptions } from 'ioredis';
import env from './environment';

// In-memory fallback cache when Redis is unavailable (local dev without Redis daemon)
class MemoryCache {
  private store = new Map<string, { value: string; expiresAt?: number }>();

  async get(key: string): Promise<string | null> {
    const item = this.store.get(key);
    if (!item) return null;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key: string, value: string, mode?: string, duration?: number): Promise<'OK'> {
    let expiresAt: number | undefined;
    if (mode === 'EX' && duration) {
      expiresAt = Date.now() + duration * 1000;
    } else if (mode === 'PX' && duration) {
      expiresAt = Date.now() + duration;
    }
    this.store.set(key, { value, expiresAt });
    return 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    let count = 0;
    for (const key of keys) {
      if (this.store.delete(key)) count++;
    }
    return count;
  }

  async keys(pattern: string): Promise<string[]> {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    const matching: string[] = [];
    for (const [key, item] of this.store.entries()) {
      if (item.expiresAt && Date.now() > item.expiresAt) {
        this.store.delete(key);
        continue;
      }
      if (regex.test(key)) {
        matching.push(key);
      }
    }
    return matching;
  }

  async ping(): Promise<string> {
    return 'PONG';
  }
}

const memoryFallback = new MemoryCache();
let isRedisConnected = false;

const redisOptions: RedisOptions = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0', 10),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  retryStrategy(times) {
    if (process.env.NODE_ENV !== 'production' && times > 2) {
      // In development, stop retrying if Redis is not locally installed
      return null;
    }
    const delay = Math.min(times * 100, 3000);
    return delay;
  },
  reconnectOnError(err) {
    const targetError = 'READONLY';
    if (err.message.includes(targetError)) {
      return true; // Reconnect on ElastiCache primary failover
    }
    return false;
  },
};

// Application Cache Redis Client (DB 0: allkeys-lru)
export const redisClient = new Redis(redisOptions);

redisClient.on('connect', () => {
  isRedisConnected = true;
  console.log('⚡ Connected to Amazon ElastiCache Valkey / Redis (App Cache)');
});

redisClient.on('error', (err) => {
  isRedisConnected = false;
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ Redis connection error:', err.message);
  }
  // In development, gracefully handle absent local Redis daemon
});

// Dedicated BullMQ Redis Connection (DB 1: noeviction)
export const getQueueRedisOptions = (): RedisOptions => ({
  ...redisOptions,
  db: parseInt(process.env.REDIS_QUEUE_DB || '1', 10),
  maxRetriesPerRequest: null,
});

export const isRedisActive = (): boolean => isRedisConnected;

// High-level Cache-Aside Helpers with In-Memory fallback
export const getCache = async <T>(key: string): Promise<T | null> => {
  try {
    const raw = isRedisConnected ? await redisClient.get(key) : await memoryFallback.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    return null;
  }
};

export const setCache = async (
  key: string,
  value: any,
  ttlSeconds: number = 300
): Promise<void> => {
  try {
    const serialized = JSON.stringify(value);
    if (isRedisConnected) {
      await redisClient.set(key, serialized, 'EX', ttlSeconds);
    } else {
      await memoryFallback.set(key, serialized, 'EX', ttlSeconds);
    }
  } catch (err) {
    // Non-blocking cache failure
  }
};

export const invalidateCache = async (pattern: string): Promise<void> => {
  try {
    if (isRedisConnected) {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
    } else {
      const keys = await memoryFallback.keys(pattern);
      if (keys.length > 0) {
        await memoryFallback.del(...keys);
      }
    }
  } catch (err) {
    // Non-blocking
  }
};

export default redisClient;
