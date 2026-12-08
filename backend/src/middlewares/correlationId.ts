import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

declare global {
  namespace Express {
    interface Request {
      correlationId?: string;
    }
  }
}

/**
 * Attaches or propagates an X-Correlation-ID across all requests and response headers
 * for end-to-end distributed tracing and auditable security logs.
 */
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const existingId =
    (req.headers['x-correlation-id'] as string) ||
    (req.headers['x-request-id'] as string);

  const correlationId = existingId && /^[a-zA-Z0-9_-]{8,64}$/.test(existingId)
    ? existingId
    : crypto.randomUUID();

  req.correlationId = correlationId;
  res.setHeader('X-Correlation-ID', correlationId);

  next();
}

export default correlationIdMiddleware;

