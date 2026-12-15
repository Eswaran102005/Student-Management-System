import { Request, Response, NextFunction } from 'express';
import { monitorEventLoopDelay } from 'perf_hooks';

export interface ConcurrencyMetrics {
  activeRequests: number;
  currentLimit: number;
  minLimit: number;
  maxLimit: number;
  rejectedCount: number;
  eventLoopLagMs: number;
  emaLatencyMs: number;
}

const elMonitor = monitorEventLoopDelay({ resolution: 20 });
elMonitor.enable();

export class AdaptiveConcurrencyLimiter {
  private readonly minLimit: number;
  private readonly maxLimit: number;
  private readonly highLagThresholdMs: number;
  private currentLimit: number;
  private activeRequests = 0;
  private rejectedCount = 0;
  private emaLatencyMs = 20;

  constructor(options?: {
    initialLimit?: number;
    minLimit?: number;
    maxLimit?: number;
    highLagThresholdMs?: number;
  }) {
    this.minLimit = options?.minLimit ?? 25;
    this.maxLimit = options?.maxLimit ?? 400;
    this.currentLimit = options?.initialLimit ?? 200;
    this.highLagThresholdMs = options?.highLagThresholdMs ?? 200;
  }

  public getEventLoopLagMs(): number {
    const p95Ns = elMonitor.percentile(95);
    return Number.isFinite(p95Ns) ? Math.round(p95Ns / 1e6) : 0;
  }

  public getMetrics(): ConcurrencyMetrics {
    return {
      activeRequests: this.activeRequests,
      currentLimit: this.currentLimit,
      minLimit: this.minLimit,
      maxLimit: this.maxLimit,
      rejectedCount: this.rejectedCount,
      eventLoopLagMs: this.getEventLoopLagMs(),
      emaLatencyMs: Math.round(this.emaLatencyMs),
    };
  }

  /**
   * AIMD adaptation: shrink limit rapidly under high lag/latency, grow cautiously when healthy.
   */
  public adjustLimit(sampleLatencyMs: number): void {
    this.emaLatencyMs = this.emaLatencyMs * 0.8 + sampleLatencyMs * 0.2;
    const lagMs = this.getEventLoopLagMs();

    if (lagMs > this.highLagThresholdMs || this.emaLatencyMs > 1500) {
      this.currentLimit = Math.max(this.minLimit, Math.floor(this.currentLimit * 0.8));
    } else if (this.activeRequests >= this.currentLimit * 0.6 && this.emaLatencyMs < 400) {
      this.currentLimit = Math.min(this.maxLimit, this.currentLimit + 5);
    }
  }

  public middleware(opts?: { critical?: boolean }) {
    return (req: Request, res: Response, next: NextFunction) => {
      // Critical workflows (login, attendance save, health) get 25% extra headroom
      const effectiveLimit = opts?.critical
        ? Math.ceil(this.currentLimit * 1.25)
        : this.currentLimit;

      const lagMs = this.getEventLoopLagMs();
      const isOverloaded =
        this.activeRequests >= effectiveLimit ||
        (!opts?.critical && lagMs > this.highLagThresholdMs * 1.5);

      if (isOverloaded) {
        this.rejectedCount++;
        res.setHeader('Retry-After', '5');
        return res.status(503).json({
          success: false,
          message: 'Server is experiencing peak load. Please retry shortly.',
        });
      }

      this.activeRequests++;
      const startNs = process.hrtime.bigint();
      let released = false;

      const release = () => {
        if (released) return;
        released = true;
        this.activeRequests = Math.max(0, this.activeRequests - 1);
        const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
        this.adjustLimit(elapsedMs);
      };

      res.on('finish', release);
      res.on('close', release);
      next();
    };
  }
}

export const globalConcurrencyLimiter = new AdaptiveConcurrencyLimiter({
  initialLimit: Number(process.env.CONCURRENCY_INITIAL_LIMIT || 250),
  minLimit: Number(process.env.CONCURRENCY_MIN_LIMIT || 40),
  maxLimit: Number(process.env.CONCURRENCY_MAX_LIMIT || 600),
  highLagThresholdMs: Number(process.env.EVENT_LOOP_LAG_THRESHOLD_MS || 250),
});
