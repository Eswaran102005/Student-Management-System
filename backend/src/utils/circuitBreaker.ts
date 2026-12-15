export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number;
  openDurationMs?: number;
  halfOpenMaxProbes?: number;
}

export interface CircuitBreakerMetrics {
  name: string;
  state: CircuitState;
  failureCount: number;
  successCount: number;
  rejectedCount: number;
  lastFailureAt: string | null;
  openedAt: string | null;
}

export class CircuitOpenError extends Error {
  public readonly statusCode = 503;
  public readonly retryAfterSeconds: number;

  constructor(name: string, retryAfterMs: number) {
    super(`Circuit breaker '${name}' is OPEN. Dependency temporarily unavailable.`);
    this.name = 'CircuitOpenError';
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  }
}

export class CircuitBreaker {
  private readonly name: string;
  private readonly failureThreshold: number;
  private readonly openDurationMs: number;
  private readonly halfOpenMaxProbes: number;

  private state: CircuitState = 'CLOSED';
  private failureCount = 0;
  private successCount = 0;
  private rejectedCount = 0;
  private halfOpenProbes = 0;
  private openedAtMs: number | null = null;
  private lastFailureAtMs: number | null = null;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.openDurationMs = options.openDurationMs ?? 30000;
    this.halfOpenMaxProbes = options.halfOpenMaxProbes ?? 2;
  }

  public getState(): CircuitState {
    this.evaluateOpenTimeout();
    return this.state;
  }

  public getMetrics(): CircuitBreakerMetrics {
    this.evaluateOpenTimeout();
    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      rejectedCount: this.rejectedCount,
      lastFailureAt: this.lastFailureAtMs ? new Date(this.lastFailureAtMs).toISOString() : null,
      openedAt: this.openedAtMs ? new Date(this.openedAtMs).toISOString() : null,
    };
  }

  public reset(): void {
    this.state = 'CLOSED';
    this.failureCount = 0;
    this.halfOpenProbes = 0;
    this.openedAtMs = null;
  }

  private evaluateOpenTimeout(): void {
    if (this.state === 'OPEN' && this.openedAtMs !== null) {
      if (Date.now() - this.openedAtMs >= this.openDurationMs) {
        this.state = 'HALF_OPEN';
        this.halfOpenProbes = 0;
      }
    }
  }

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.evaluateOpenTimeout();

    if (this.state === 'OPEN') {
      this.rejectedCount++;
      const remaining = this.openedAtMs
        ? Math.max(0, this.openDurationMs - (Date.now() - this.openedAtMs))
        : this.openDurationMs;
      throw new CircuitOpenError(this.name, remaining);
    }

    if (this.state === 'HALF_OPEN') {
      if (this.halfOpenProbes >= this.halfOpenMaxProbes) {
        this.rejectedCount++;
        throw new CircuitOpenError(this.name, 2000);
      }
      this.halfOpenProbes++;
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  private onSuccess(): void {
    this.successCount++;
    if (this.state === 'HALF_OPEN') {
      this.reset();
    } else {
      this.failureCount = 0;
    }
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureAtMs = Date.now();

    if (this.state === 'HALF_OPEN' || this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAtMs = Date.now();
      this.halfOpenProbes = 0;
      if (process.env.NODE_ENV !== 'test') {
        console.warn(`⚠️ [CIRCUIT BREAKER] '${this.name}' transitioned to OPEN after ${this.failureCount} failure(s).`);
      }
    }
  }
}

export const smtpCircuitBreaker = new CircuitBreaker({
  name: 'smtp',
  failureThreshold: 5,
  openDurationMs: 30000,
  halfOpenMaxProbes: 2,
});

export const redisCircuitBreaker = new CircuitBreaker({
  name: 'redis',
  failureThreshold: 5,
  openDurationMs: 15000,
  halfOpenMaxProbes: 2,
});

export const reportCircuitBreaker = new CircuitBreaker({
  name: 'report-export',
  failureThreshold: 5,
  openDurationMs: 20000,
  halfOpenMaxProbes: 2,
});

export function getAllCircuitBreakerMetrics(): CircuitBreakerMetrics[] {
  return [
    smtpCircuitBreaker.getMetrics(),
    redisCircuitBreaker.getMetrics(),
    reportCircuitBreaker.getMetrics(),
  ];
}
