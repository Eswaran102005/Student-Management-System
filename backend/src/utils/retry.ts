export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  isRetryable?: (err: any) => boolean;
}

const NON_RETRYABLE_PRISMA_CODES = new Set(['P2002', 'P2003', 'P2025']);

export function defaultIsRetryable(err: any): boolean {
  if (!err) return false;
  if (err.name === 'ZodError' || err.name === 'CircuitOpenError') return false;
  const status = err.statusCode ?? err.status ?? err.response?.status;
  if (typeof status === 'number' && status >= 400 && status < 500 && status !== 429) {
    return false;
  }
  if (err.code && NON_RETRYABLE_PRISMA_CODES.has(err.code)) {
    return false;
  }
  return true;
}

/**
 * Executes an async operation with bounded exponential backoff and randomized full jitter.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 100;
  const maxDelayMs = options.maxDelayMs ?? 5000;
  const isRetryable = options.isRetryable ?? defaultIsRetryable;

  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt >= maxRetries || !isRetryable(err)) {
        throw err;
      }

      const expDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      // Full jitter in [expDelay/2, expDelay] to prevent synchronized retry storms
      const jitteredDelay = Math.max(1, Math.round(expDelay * (0.5 + Math.random() * 0.5)));
      await new Promise((resolve) => setTimeout(resolve, jitteredDelay));
    }
  }

  throw lastError;
}
