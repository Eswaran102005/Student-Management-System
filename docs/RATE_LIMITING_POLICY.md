# RATE_LIMITING_POLICY.md — Distributed Rate Limiting & Abuse Protection

Source: `backend/src/middlewares/security.ts`

## 1. Store Architecture (`AdaptiveRateLimitStore`)
- Checks `isRedisActive()` per request instead of locking to `MemoryStore` at module import time.
- Uses `RedisStore` (`rate-limit-redis`) when Redis/Valkey is connected for distributed coordination across ECS tasks, with automatic `MemoryStore` fallback if Redis disconnects.
- Uses `ipKeyGenerator` from `express-rate-limit` for IPv6 subnet normalization alongside authenticated `user:<userId>` keys when `keyByUser: true`.
- Sets `standardHeaders: true` (`RateLimit-*` + `Retry-After` on `HTTP 429`).

## 2. Endpoint Rate Limit Tiers

| Limiter | Applied Scope | Window | Max Requests | Key Scope |
| :--- | :--- | :---: | :---: | :--- |
| `authLimiter` | `/auth/login`, `/mfa/verify-login`, `/forgot-password`, `/reset-password`, `/refresh`, OTP & invite endpoints | 15 min | 30 | Normalized IP |
| `otpLimiter` | Student OTP / high-risk verification endpoints (available preset) | 15 min | 15 | Normalized IP |
| `attendanceLimiter` | `POST /api/v1/attendance/save` | 1 min | 180 | Authenticated User |
| `reportLimiter` | `GET /api/v1/reports/export/:type/:format` | 1 min | 40 | Authenticated User |
| `generalApiLimiter` | `/api/*` global baseline | 1 min | 300 | User / IP |

*Note: `skip: () => process.env.NODE_ENV === 'test'` is active during Vitest integration runs; production load tests should target staging with `NODE_ENV=production` or `staging`.*
