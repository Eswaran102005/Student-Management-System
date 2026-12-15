# QUEUE_PROCESSING_DESIGN.md — BullMQ Workers & Background Isolation

Source: `backend/src/services/queue.service.ts`, `backend/src/worker.ts`

## 1. Isolated Queues & Bounded Worker Concurrency
- **`report-generation` (`reportQueue`)**: Excel/PDF export generation (`concurrency: 5` per worker task), `attempts: 3`, exponential backoff (`2000ms`), `removeOnFail` retention (`24h`).
- **`bulk-notifications` (`notificationQueue`)**: Bulk notification dispatch (`concurrency: 10` per worker task), `attempts: 5`, exponential backoff (`1000ms`).
- **`student-imports` (`importQueue`)**: Bulk CSV student intake (`concurrency: 2` per worker task), `attempts: 2`.

## 2. Safeguards Implemented
- **Duplicate Job Prevention**: `enqueueReportJob`, `enqueueNotificationJob`, and `enqueueImportJob` accept optional `jobId` deduplication keys.
- **Graceful Shutdown**: `closeQueues()` in `queue.service.ts` is awaited inside `server.ts:handleShutdown` alongside `worker.ts` `SIGTERM`/`SIGINT` handlers.
- **Fallback Clarity**: When Redis is offline locally, queue metrics report `LOCAL_FALLBACK` and enqueue helpers return `status: 'redis-unavailable'` instead of claiming a queued production job.

## 3. Verification
- Queue metrics structure verified via `/api/v1/health/system-health` in `resilience_traffic.test.ts`: **PASS**.
- Live multi-worker Redis queue throughput under ECS worker tasks: **NOT TESTED** locally (no local Redis/worker daemon running).
