# CHAOS_TEST_REPORT.md — Failure Injection & Recovery Evidence

Source: `backend/tests/resilience_traffic.test.ts` & `backend/tests/comprehensive_audit_regression.test.ts`.

| Scenario | Method / Simulation | Observed Result | Status |
| :--- | :--- | :--- | :---: |
| **SMTP Provider Failure & Recovery** | Simulated 3 consecutive `ECONNREFUSED SMTP` throws -> cooldown -> recovery probe (`resilience_traffic.test.ts`) | Circuit transitioned `CLOSED -> OPEN` (fast-failed with `CircuitOpenError` 503), then `HALF_OPEN -> CLOSED` on probe success. | **PASS** |
| **Sudden Concurrent Spike (Cache Stampede)** | 50 simultaneous identical calls via `withSingleflight` | Executed fetcher **1 time**; all 50 callers received `{ total: 42 }`. | **PASS** |
| **Overload & Bulkhead Prioritization** | `AdaptiveConcurrencyLimiter` saturated (`initialLimit: 2`) with non-critical vs critical routes | 3rd non-critical request shed with `HTTP 503` + `Retry-After: 5`; critical path accepted within +25% headroom. | **PASS** |
| **Transient Error Retry vs 4xx Abort** | Simulated `ETIMEDOUT` retries vs `400` validation error (`retryWithBackoff`) | Retried 3 times on transient errors; aborted immediately (`1` attempt) on `400`. | **PASS** |
| **Redis Unavailable Locally** | Full 19-suite integration run with local Redis daemon offline | Graceful fallback to `MemoryCache` & `AdaptiveRateLimitStore` `MemoryStore`; `/health/readiness` remained `200 READY`. | **PASS** |
| **Live ECS Task Kill / MongoDB Network Partition** | Infrastructure-level AWS/MongoDB partition | Not executed against a live AWS cluster. | **NOT TESTED** |
