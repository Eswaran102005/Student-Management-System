import { Request, Response, NextFunction } from 'express';
import { redisClient, isRedisActive } from '../config/redis';

export function idempotencyMiddleware(ttlSeconds: number = 86400) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Only check idempotency on mutation methods (POST, PUT, PATCH, DELETE)
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return next();
    }

    const idempotencyKey = req.headers['x-idempotency-key'] || req.headers['idempotency-key'];
    if (!idempotencyKey || typeof idempotencyKey !== 'string') {
      return next();
    }

    const redisKey = `idempotency:${idempotencyKey}`;

    try {
      if (isRedisActive()) {
        const cached = await redisClient.get(redisKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.status === 'PROCESSING') {
            return res.status(409).json({
              success: false,
              message: 'A request with this idempotency key is currently processing. Please wait.',
            });
          }
          // Replay cached response
          res.setHeader('X-Cache-Lookup', 'IDEMPOTENT_REPLAY');
          return res.status(parsed.statusCode || 200).json(parsed.body);
        }

        // Set lock in PROCESSING state
        await redisClient.set(
          redisKey,
          JSON.stringify({ status: 'PROCESSING', startedAt: Date.now() }),
          'EX',
          120
        );
      }

      // Intercept response to cache completion
      const originalJson = res.json.bind(res);
      res.json = (body: any): Response => {
        if (isRedisActive() && res.statusCode >= 200 && res.statusCode < 300) {
          redisClient.set(
            redisKey,
            JSON.stringify({ status: 'COMPLETED', statusCode: res.statusCode, body }),
            'EX',
            ttlSeconds
          ).catch(() => {});
        }
        return originalJson(body);
      };

      next();
    } catch (err) {
      // In case of Redis error, don't block the request
      next();
    }
  };
}

export default idempotencyMiddleware;

