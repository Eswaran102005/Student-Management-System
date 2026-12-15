# CONCURRENCY_CONTROL_DESIGN.md — Adaptive Concurrency & Bulkhead Isolation

Source: `backend/src/middlewares/concurrencyLimiter.ts`, `backend/src/app.ts`

## 1. Algorithm: AIMD Adaptive Concurrency Limiter
- **Monitors**: `activeRequests`, rolling EMA latency (`emaLatencyMs`), and Node.js `perf_hooks.monitorEventLoopDelay` (p95 event-loop lag in ms).
- **Dynamic Limit Adjustment (`adjustLimit`)**:
  - **Multiplicative Decrease**: When event-loop lag `> 250ms` (`EVENT_LOOP_LAG_THRESHOLD_MS`) or `emaLatencyMs > 1500ms`, shrinks `currentLimit` by `0.8x` down to `minLimit` (`40`).
  - **Additive Increase**: When utilization exceeds 60% and `emaLatencyMs < 400ms`, increases `currentLimit` by `+5` up to `maxLimit` (`600`).
- **Bulkhead Headroom**:
  - Critical workflows (`/api/v1/auth`, `/api/v1/attendance`) receive `+25%` headroom (`ceil(currentLimit * 1.25)`).
  - Non-critical heavy endpoints (`/api/v1/analytics`, `/api/v1/reports`) shed early with `HTTP 503` + `Retry-After: 5` when active requests saturate or lag spikes (`> 1.5x` threshold).

## 2. Verification
- Unit-tested in `backend/tests/resilience_traffic.test.ts` (Suite 3): **PASS** — verifies `503` + `Retry-After: 5` shedding on non-critical traffic while allowing critical requests within the 25% bulkhead margin.
