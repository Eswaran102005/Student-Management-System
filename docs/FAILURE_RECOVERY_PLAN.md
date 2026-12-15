# FAILURE_RECOVERY_PLAN.md — Circuit Breakers, Retries & Graceful Shutdown

Source: `backend/src/utils/circuitBreaker.ts`, `backend/src/utils/retry.ts`, `backend/src/services/email.service.ts`, `backend/src/server.ts`, `backend/src/routes/health.routes.ts`

## 1. Circuit Breakers (`CLOSED -> OPEN -> HALF_OPEN`)
- **`smtpCircuitBreaker`**: Opens after `5` consecutive failures (`openDurationMs: 30000`, `halfOpenMaxProbes: 2`). Prevents an unresponsive SMTP server from stalling OTP/notification request threads.
- **`redisCircuitBreaker`** & **`reportCircuitBreaker`**: Defined and monitored via `/api/v1/health/system-health` (`getAllCircuitBreakerMetrics()`).
- Rejections throw `CircuitOpenError` (`HTTP 503` + `retryAfterSeconds`).

## 2. Retry Policy (`retryWithBackoff`)
- Uses bounded exponential backoff (`baseDelayMs`, `maxDelayMs`) with **randomized full jitter** (`[0.5x, 1.0x]`) to prevent synchronized retry storms.
- **Non-Retryable Classification (`defaultIsRetryable`)**: Immediately aborts without retrying `4xx` errors (except `429`), `ZodError`, `CircuitOpenError`, and Prisma constraint errors (`P2002`, `P2003`, `P2025`).

## 3. Health Probes & Graceful Shutdown
- `/health/liveness`: Fast process heartbeat (`200 UP`).
- `/health/readiness`: Pings Prisma (`$runCommandRaw({ ping: 1 })`), Mongoose, and Redis; returns `503 NOT_READY` if Prisma/MongoDB is unreachable.
- `server.ts:handleShutdown`: Drains HTTP server, closes BullMQ queues (`closeQueues()`), quits Redis (`redisClient.quit()`), disconnects Prisma (`prisma.$disconnect()`), and disconnects Mongoose.
