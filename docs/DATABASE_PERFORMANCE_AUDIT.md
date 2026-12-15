# DATABASE_PERFORMANCE_AUDIT.md — Prisma, Mongoose, Caching & Query Performance

Source: `backend/src/controllers/analytics.controller.ts`, `backend/src/utils/singleflight.ts`, `backend/src/config/database.ts`, `backend/src/prisma.ts`, `backend/src/server.ts`

## 1. Dual Driver Audit
- **Prisma ORM (`48` models)**: Executes 100% of active API queries, mutations, and `$transaction` blocks.
- **Mongoose (`database.ts`)**: Secondary legacy pool (`minPoolSize: 10, maxPoolSize: 75`) with 0 controller imports. Verified `/health/readiness` checks Prisma `$runCommandRaw({ ping: 1 })` and `server.ts` closes both Prisma and Mongoose on shutdown.

## 2. Query Optimization & Stampede Protection
- **N+1 Elimination (`analytics.controller.ts:getHeatmapAndProgrammes`)**: Replaced nested per-section `prisma.attendanceHeader.findMany` loops and full student detail joins with `_count` projections + **1 single batch `attendanceHeader.findMany` query** aggregated in an $O(N)$ `Map`.
- **Singleflight Request Coalescing (`singleflight.ts`)**: Wraps `getKPIs` (`30s` TTL) and `getHeatmapAndProgrammes` (`60s` TTL) so concurrent identical requests share a single in-flight Promise and populate Redis Cache-Aside.
- **Attendance Idempotency & Atomicity**: `AttendanceRepository.saveOrUpdateAttendance` uses `prisma.$transaction` with unique `(programmeId, batchId, sectionId, date, hour)` constraints; `idempotencyMiddleware` caches `X-Idempotency-Key` responses (`24h` TTL, `409` on concurrent in-flight duplicate).

## 3. Verification
- Singleflight 50-concurrent-call coalescing (1 DB fetch) & `/analytics/heatmap` parity verified in `resilience_traffic.test.ts`: **PASS**.
- Attendance concurrency & transaction atomicity verified in `attendance.test.ts` & `e2e_workflow.test.ts`: **PASS**.
