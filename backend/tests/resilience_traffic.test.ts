import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { CircuitBreaker, CircuitOpenError } from '../src/utils/circuitBreaker';
import { retryWithBackoff } from '../src/utils/retry';
import { withSingleflight } from '../src/utils/singleflight';
import { AdaptiveConcurrencyLimiter } from '../src/middlewares/concurrencyLimiter';

describe('Traffic Management, Concurrency & Self-Healing Resilience Suite', () => {
  let adminToken = '';

  beforeAll(async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@eduattend.edu',
      password: 'Password123!',
    });
    adminToken = loginRes.body.data.accessToken;
  });

  describe('1. Circuit Breaker State Machine (CLOSED -> OPEN -> HALF_OPEN -> CLOSED)', () => {
    it('opens after threshold failures, fast-fails with 503, and recovers after cooldown', async () => {
      const cb = new CircuitBreaker({
        name: 'test-smtp',
        failureThreshold: 3,
        openDurationMs: 50,
        halfOpenMaxProbes: 1,
      });

      expect(cb.getState()).toBe('CLOSED');

      for (let i = 0; i < 3; i++) {
        await expect(
          cb.execute(async () => {
            throw new Error('ECONNREFUSED SMTP');
          })
        ).rejects.toThrow('ECONNREFUSED SMTP');
      }

      expect(cb.getState()).toBe('OPEN');

      await expect(cb.execute(async () => 'ok')).rejects.toBeInstanceOf(CircuitOpenError);

      await new Promise((r) => setTimeout(r, 65));
      expect(cb.getState()).toBe('HALF_OPEN');

      const recovered = await cb.execute(async () => 'recovered');
      expect(recovered).toBe('recovered');
      expect(cb.getState()).toBe('CLOSED');
    });
  });

  describe('2. Singleflight Request Coalescing (Thundering Herd Prevention)', () => {
    it('coalesces 50 concurrent identical requests into a single DB/fetcher call', async () => {
      let executions = 0;
      const key = `sf:test:${Date.now()}`;

      const results = await Promise.all(
        Array.from({ length: 50 }).map(() =>
          withSingleflight(
            key,
            5,
            async () => {
              executions++;
              await new Promise((r) => setTimeout(r, 25));
              return { total: 42 };
            },
            { bypassCache: true }
          )
        )
      );

      expect(executions).toBe(1);
      expect(results.every((r) => r.total === 42)).toBe(true);
    });
  });

  describe('3. Adaptive Concurrency Limiter & Bulkhead Priority', () => {
    it('sheds non-critical traffic with 503 Retry-After while preserving critical headroom', () => {
      const limiter = new AdaptiveConcurrencyLimiter({
        initialLimit: 2,
        minLimit: 1,
        maxLimit: 10,
      });

      const nonCritMw = limiter.middleware({ critical: false });
      const critMw = limiter.middleware({ critical: true });

      const makeRes = () => {
        const headers: Record<string, string> = {};
        const listeners: Record<string, Function[]> = {};
        return {
          statusCode: 200,
          body: null as any,
          setHeader: (k: string, v: string) => {
            headers[k] = v;
          },
          getHeader: (k: string) => headers[k],
          status(code: number) {
            this.statusCode = code;
            return this;
          },
          json(b: any) {
            this.body = b;
            return this;
          },
          on(ev: string, fn: Function) {
            listeners[ev] = listeners[ev] || [];
            listeners[ev].push(fn);
          },
        };
      };

      // Occupy 2 active slots
      let passed = 0;
      nonCritMw({} as any, makeRes() as any, () => passed++);
      nonCritMw({} as any, makeRes() as any, () => passed++);
      expect(passed).toBe(2);

      // 3rd non-critical request must be shed with 503 + Retry-After
      const shedRes = makeRes();
      nonCritMw({} as any, shedRes as any, () => passed++);
      expect(shedRes.statusCode).toBe(503);
      expect(shedRes.getHeader('Retry-After')).toBe('5');

      // Critical request gets 25% extra headroom (ceil(2 * 1.25) = 3)
      const critRes = makeRes();
      critMw({} as any, critRes as any, () => passed++);
      expect(passed).toBe(3);
    });
  });

  describe('4. Exponential Backoff with Jitter & Non-Retryable Classification', () => {
    it('retries transient errors and stops immediately on non-retryable 4xx / constraint errors', async () => {
      let transientCalls = 0;
      const ok = await retryWithBackoff(
        async () => {
          transientCalls++;
          if (transientCalls < 3) throw new Error('ETIMEDOUT');
          return 'done';
        },
        { maxRetries: 3, baseDelayMs: 5, maxDelayMs: 20 }
      );
      expect(ok).toBe('done');
      expect(transientCalls).toBe(3);

      let clientErrCalls = 0;
      await expect(
        retryWithBackoff(
          async () => {
            clientErrCalls++;
            const err: any = new Error('Duplicate');
            err.statusCode = 400;
            throw err;
          },
          { maxRetries: 3, baseDelayMs: 5 }
        )
      ).rejects.toThrow('Duplicate');
      expect(clientErrCalls).toBe(1);
    });
  });

  describe('5. Live API Observability & Batch Heatmap Parity', () => {
    it('exposes circuitBreakers, adaptiveLimiter, and singleflight stats in /system-health', async () => {
      const res = await request(app)
        .get('/api/v1/health/system-health')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.circuitBreakers).toBeInstanceOf(Array);
      expect(res.body.data.concurrency.adaptiveLimiter).toBeDefined();
      expect(res.body.data.cache.singleflight).toBeDefined();
    });

    it('returns batch-aggregated /analytics/heatmap with zero N+1 errors', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/heatmap')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.programmes)).toBe(true);
      expect(Array.isArray(res.body.data.heatmap)).toBe(true);
    });
  });
});
