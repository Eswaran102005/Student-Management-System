# TRAFFIC_ARCHITECTURE.md — EduAttend Enterprise Traffic & Resilience Architecture

Date: **2026-12-15**

## 1. Request Lifecycle & Defense Layers

```
Client / ALB (trust proxy = 1)
  └─ correlationIdMiddleware -> securityHeaders (Helmet) -> corsOptions
      └─ compression (skips SSE /stream) -> express.json(10mb) -> noSqlSanitizer
          └─ idempotencyMiddleware (X-Idempotency-Key, 24h Redis lock/replay)
              └─ generalApiLimiter (AdaptiveRateLimitStore: Redis / Memory fallback)
                  └─ Bulkhead + AdaptiveConcurrencyLimiter:
                        ├── Critical Headroom (+25%): /auth, /attendance
                        └── Standard Shedding (503 Retry-After): /analytics, /reports
```

## 2. Implemented Components & Files Changed
- **Adaptive Rate Limiting**: `backend/src/middlewares/security.ts` (`AdaptiveRateLimitStore`, IPv6-safe `ipKeyGenerator`, user-scoped & IP-scoped keys)
- **Adaptive Concurrency & Bulkhead Isolation**: `backend/src/middlewares/concurrencyLimiter.ts` + `backend/src/app.ts`
- **Singleflight Request Coalescing**: `backend/src/utils/singleflight.ts`
- **Circuit Breaker**: `backend/src/utils/circuitBreaker.ts` (`smtpCircuitBreaker`, `redisCircuitBreaker`, `reportCircuitBreaker`)
- **Exponential Backoff + Jitter**: `backend/src/utils/retry.ts`
- **N+1 Batch Aggregation**: `backend/src/controllers/analytics.controller.ts` (`getHeatmapAndProgrammes`, `getKPIs`)
- **Observability Endpoint**: `backend/src/routes/health.routes.ts` (`/health/liveness`, `/health/readiness`, `/health/system-health`)

## 3. Verification Status
- `npm run build --workspace=backend` (`tsc`): **PASS**
- `npm run build --workspace=frontend` (`tsc -b && vite build`): **PASS**
- `npm test --workspace=backend`: **PASS** (`19` files, `221` tests passed)
- 5,000-VU k6 live cluster run: **NOT TESTED** (`k6` binary not installed locally)
