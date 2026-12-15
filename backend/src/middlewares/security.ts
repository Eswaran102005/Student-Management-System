import helmet from 'helmet';
import cors from 'cors';
import rateLimit, { MemoryStore, ipKeyGenerator } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { Request } from 'express';
import { redisClient, isRedisActive } from '../config/redis';
import env from '../config/environment';

// Production Helmet Security Headers
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      connectSrc: ["'self'", 'https:', 'wss:'],
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
});

const extraCorsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    env.clientUrl,
    ...extraCorsOrigins,
    ...(env.nodeEnv !== 'production' ? ['http://localhost:3000', 'http://127.0.0.1:3000'] : []),
  ])
);

// Production Strict CORS
export const corsOptions = cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'X-Idempotency-Key',
    'X-CSRF-Token',
  ],
});

/**
 * Dynamic Redis-backed rate-limit store that checks live Redis connectivity per request
 * instead of locking to MemoryStore at module import time before TCP handshake finishes.
 */
class AdaptiveRateLimitStore {
  private readonly fallback = new MemoryStore();
  private redisStore: RedisStore | null = null;
  private readonly prefix: string;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  private getActiveStore() {
    if (isRedisActive()) {
      if (!this.redisStore) {
        this.redisStore = new RedisStore({
          prefix: this.prefix,
          // @ts-ignore
          sendCommand: (...args: string[]) => redisClient.call(...args),
        });
      }
      return this.redisStore;
    }
    return this.fallback;
  }

  init(options: any) {
    this.fallback.init(options);
  }

  async increment(key: string) {
    const store = this.getActiveStore();
    try {
      return await store.increment(key);
    } catch {
      return this.fallback.increment(key);
    }
  }

  async decrement(key: string) {
    const store = this.getActiveStore();
    try {
      return await store.decrement(key);
    } catch {
      return this.fallback.decrement(key);
    }
  }

  async resetKey(key: string) {
    const store = this.getActiveStore();
    try {
      return await store.resetKey(key);
    } catch {
      return this.fallback.resetKey(key);
    }
  }
}

export const createRateLimiter = (options: {
  name: string;
  windowMs: number;
  max: number;
  message?: string;
  keyByUser?: boolean;
}) => {
  const store = new AdaptiveRateLimitStore(`rl:${options.name}:`);

  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: true, // Sets RateLimit-* + Retry-After on 429
    legacyHeaders: false,
    store: store as any,
    keyGenerator: (req: Request) => {
      const userId = (req as any).user?.id;
      if (options.keyByUser && userId) {
        return `user:${userId}`;
      }
      return `ip:${ipKeyGenerator(req.ip || req.socket.remoteAddress || '127.0.0.1')}`;
    },
    skip: () => process.env.NODE_ENV === 'test',
    message: {
      success: false,
      message: options.message || 'Rate limit exceeded. Please try again later.',
    },
  });
};

export const authLimiter = createRateLimiter({
  name: 'auth',
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please wait 15 minutes before retrying.',
});

export const otpLimiter = createRateLimiter({
  name: 'otp',
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many OTP requests. Please wait 15 minutes before retrying.',
});

export const attendanceLimiter = createRateLimiter({
  name: 'attendance',
  windowMs: 60 * 1000,
  max: 180,
  keyByUser: true,
  message: 'Attendance marking rate limit reached. Please wait a moment.',
});

export const reportLimiter = createRateLimiter({
  name: 'reports',
  windowMs: 60 * 1000,
  max: 40,
  keyByUser: true,
  message: 'Too many report generation requests. Please retry shortly.',
});

export const generalApiLimiter = createRateLimiter({
  name: 'general',
  windowMs: 60 * 1000,
  max: 300,
  keyByUser: true,
  message: 'API traffic spike limit exceeded. Please try again shortly.',
});
