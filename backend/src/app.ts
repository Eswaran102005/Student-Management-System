import express, { Express } from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import env from './config/environment';
import { waitForDatabaseReady } from './config/database';
import { setupSwagger } from './config/swagger';
import { errorHandler } from './middlewares/errorHandler';
import { securityHeaders, corsOptions, generalApiLimiter } from './middlewares/security';
import { globalConcurrencyLimiter } from './middlewares/concurrencyLimiter';
import { idempotencyMiddleware } from './middlewares/idempotency';
import { correlationIdMiddleware } from './middlewares/correlationId';
import { noSqlSanitizer } from './middlewares/sanitizer';

// Route imports
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import rbacRoutes from './routes/rbac.routes';
import masterRoutes from './routes/master.routes';
import calendarRoutes from './routes/calendar.routes';
import studentRoutes from './routes/student.routes';
import attendanceRoutes from './routes/attendance.routes';
import leavesRoutes from './routes/leaves.routes';
import reportsRoutes from './routes/reports.routes';
import boostupRoutes from './routes/boostup.routes';
import analyticsRoutes from './routes/analytics.routes';
import settingsRoutes from './routes/settings.routes';
import notificationsRoutes from './routes/notifications.routes';
import schedulerRoutes from './routes/scheduler.routes';
import workflowsRoutes from './routes/workflows.routes';
import bulkRoutes from './routes/bulk.routes';
import registrationRoutes from './routes/registration.routes';
import adminSecurityRoutes from './routes/adminSecurity.routes';
import messagingRoutes from './routes/messaging.routes';
import userManagementRoutes from './routes/userManagement.routes';

export const createApp = (): Express => {
  const app = express();

  // Trust reverse proxy (ALB / CloudFront) for correct IP rate-limiting & SSL offload
  app.set('trust proxy', 1);

  // 1. Correlation ID Middleware (propagates X-Correlation-ID for distributed tracing)
  app.use(correlationIdMiddleware);

  // 2. Security Headers & CORS
  app.use(securityHeaders);
  app.use(corsOptions);

  // 3. Response Compression (Gzip/Brotli), skipping SSE streams to prevent buffering
  app.use(
    compression({
      filter: (req, res) => {
        if (
          req.path.endsWith('/stream') ||
          req.headers.accept?.includes('text/event-stream')
        ) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );

  // 4. Body Parsing & Cookie Parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // 5. NoSQL Injection Sanitization (strips MongoDB operators from req.body/params/query)
  app.use(noSqlSanitizer);

  // 6. Idempotency Key Handling on Mutations
  app.use(idempotencyMiddleware(86400));

  // 7. Swagger Documentation
  setupSwagger(app);

  // 8. Production Health & Readiness Probes (for AWS ALB & ECS Fargate)
  app.use('/health', healthRoutes);

  // Backwards-compatible /api/health endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'Student Management & Attendance System API',
      database: 'MongoDB Atlas',
      cache: 'Amazon ElastiCache for Valkey',
      timestamp: new Date().toISOString(),
    });
  });

  // 9. REST API Routes (/api/v1 and /api aliases) with general rate limiting
  app.use('/api', generalApiLimiter);

  const ensureDatabaseReady: express.RequestHandler = async (_req, _res, next) => {
    try {
      await waitForDatabaseReady();
      next();
    } catch (err) {
      next(err);
    }
  };

  const mountRoutes = (prefix: string) => {
    app.use(`${prefix}/health`, healthRoutes);
    app.use(prefix, (req, res, next) => {
      if (req.path === '/health' || req.path.startsWith('/health/')) {
        return next();
      }
      return ensureDatabaseReady(req, res, next);
    });
    // Critical auth & attendance workflows get priority headroom via bulkhead isolation
    app.use(`${prefix}/auth`, globalConcurrencyLimiter.middleware({ critical: true }), authRoutes);
    app.use(`${prefix}/rbac`, rbacRoutes);
    app.use(`${prefix}/masters`, masterRoutes);
    app.use(`${prefix}/calendar`, calendarRoutes);
    app.use(`${prefix}/students`, studentRoutes);
    app.use(`${prefix}/attendance`, globalConcurrencyLimiter.middleware({ critical: true }), attendanceRoutes);
    app.use(`${prefix}/leaves`, leavesRoutes);
    app.use(`${prefix}/reports`, globalConcurrencyLimiter.middleware({ critical: false }), reportsRoutes);
    app.use(`${prefix}/boost-up`, boostupRoutes);
    app.use(`${prefix}/analytics`, globalConcurrencyLimiter.middleware({ critical: false }), analyticsRoutes);
    app.use(`${prefix}/settings`, settingsRoutes);
    app.use(`${prefix}/notifications`, notificationsRoutes);
    app.use(`${prefix}/scheduler`, schedulerRoutes);
    app.use(`${prefix}/workflows`, workflowsRoutes);
    app.use(`${prefix}/bulk`, bulkRoutes);
    app.use(`${prefix}/auth`, registrationRoutes);
    app.use(`${prefix}/admin`, adminSecurityRoutes);
    app.use(`${prefix}/admin/users`, userManagementRoutes);
    app.use(`${prefix}/messages`, messagingRoutes);
  };

  mountRoutes('/api/v1');
  mountRoutes('/api');

  // 10. Global Error Handler
  app.use(errorHandler);

  return app;
};

export const app = createApp();
export default app;
