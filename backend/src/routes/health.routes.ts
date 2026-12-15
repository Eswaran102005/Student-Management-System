import { Router, Request, Response } from 'express';
import os from 'os';
import mongoose from 'mongoose';
import { prisma } from '../prisma';
import { redisClient, isRedisActive } from '../config/redis';
import { getDatabaseStats } from '../config/database';
import { getQueueMetrics } from '../services/queue.service';
import { getAllCircuitBreakerMetrics } from '../utils/circuitBreaker';
import { globalConcurrencyLimiter } from '../middlewares/concurrencyLimiter';
import { getSingleflightStats } from '../utils/singleflight';
import { authenticateToken } from '../middlewares/auth';
import { requireRoles } from '../middlewares/rbac';

const router = Router();

// 1. Liveness Probe (for ALB & ECS Fargate Task Health Checks)
router.get('/liveness', (req: Request, res: Response) => {
  res.status(200).json({ status: 'UP', timestamp: new Date().toISOString() });
});

// 2. Deep Readiness Probe (Verifies Prisma, MongoDB, Redis, and Dependencies)
router.get('/readiness', async (req: Request, res: Response) => {
  let isPrismaReady = false;
  try {
    await prisma.$runCommandRaw({ ping: 1 });
    isPrismaReady = true;
  } catch {
    isPrismaReady = false;
  }

  const isMongooseReady = mongoose.connection.readyState === 1;
  let isRedisReady = false;

  try {
    if (isRedisActive()) {
      const ping = await redisClient.ping();
      isRedisReady = ping === 'PONG';
    } else {
      isRedisReady = true; // Non-fatal in local dev mode
    }
  } catch {
    isRedisReady = false;
  }

  const isHealthy = isPrismaReady;
  const statusCode = isHealthy ? 200 : 503;

  return res.status(statusCode).json({
    status: isHealthy ? 'READY' : 'NOT_READY',
    checks: {
      mongodb: isPrismaReady ? 'CONNECTED' : 'DISCONNECTED',
      mongoose: isMongooseReady ? 'CONNECTED' : 'DISCONNECTED',
      valkey: isRedisReady ? 'CONNECTED' : 'DEGRADED_LOCAL',
    },
    timestamp: new Date().toISOString(),
  });
});

// 3. Admin System Health & Observability Metrics Endpoint (Authenticated)
router.get(
  '/system-health',
  authenticateToken,
  requireRoles('Super Admin', 'Admin', 'Principal'),
  async (req: Request, res: Response) => {
    try {
      const memoryUsage = process.memoryUsage();
      const dbStats = await getDatabaseStats();
      const queueMetrics = await getQueueMetrics();
      const loadAvg = os.loadavg();

      return res.json({
        success: true,
        data: {
          system: {
            nodeEnv: process.env.NODE_ENV || 'development',
            uptimeSeconds: Math.floor(process.uptime()),
            cpuLoadAvg1m: Number(loadAvg[0]?.toFixed(2) || 0),
            memory: {
              rssMb: Math.round(memoryUsage.rss / 1024 / 1024),
              heapTotalMb: Math.round(memoryUsage.heapTotal / 1024 / 1024),
              heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024),
            },
          },
          database: {
            driver: 'Prisma / Mongoose (MongoDB Atlas)',
            pool: {
              configuredMin: Number(process.env.MONGO_MIN_POOL_SIZE || 10),
              configuredMax: Number(process.env.MONGO_MAX_POOL_SIZE || 75),
              activeConnections: dbStats.connections?.current ?? (dbStats.status === 'CONNECTED' ? 1 : 0),
              availableConnections: dbStats.connections?.available ?? 0,
            },
            status: dbStats.status,
          },
          cache: {
            engine: isRedisActive() ? 'Redis / Valkey' : 'In-Memory Local Fallback',
            status: isRedisActive() ? 'ONLINE' : 'LOCAL_FALLBACK',
            host: process.env.REDIS_HOST || '127.0.0.1:6379',
            singleflight: getSingleflightStats(),
          },
          queues: queueMetrics,
          concurrency: {
            configuredNodeInstances: 1,
            loadAvg: loadAvg.map((v) => Number(v.toFixed(2))),
            adaptiveLimiter: globalConcurrencyLimiter.getMetrics(),
          },
          circuitBreakers: getAllCircuitBreakerMetrics(),
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }
);

export default router;

