import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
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

// Factory for Redis-backed distributed rate limiters
export const createRateLimiter = (options: {
  windowMs: number;
  max: number;
  message?: string;
}) => {
  const store = isRedisActive()
    ? new RedisStore({
        // @ts-ignore
        sendCommand: (...args: string[]) => redisClient.call(...args),
      })
    : undefined; // Falls back to in-memory store if Redis is inactive

  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    store,
    skip: () => process.env.NODE_ENV === 'test',
    message: {
      success: false,
      message: options.message || 'Rate limit exceeded. Please try again later.',
    },
  });
};

// Rate Limit Presets for 5,000 Concurrent VUs
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 mins
  max: 30, // 30 login attempts
  message: 'Too many authentication attempts. Please wait 15 minutes before retrying.',
});

export const attendanceLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 min
  max: 180, // Up to 180 marks per minute per user/IP
  message: 'Attendance marking rate limit reached. Please wait a moment.',
});

export const generalApiLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 min
  max: 1200, // 1200 requests/min per IP
  message: 'Too many requests. Please throttle your queries.',
});

