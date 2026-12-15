import app from './app';
import env from './config/environment';
import { startDatabaseConnection, disconnectDatabase } from './config/database';
import { prisma } from './prisma';
import { redisClient } from './config/redis';
import { getTransporter } from './services/email.service';
import { closeQueues } from './services/queue.service';

const startServer = async () => {
  try {
    // 1. Start MongoDB Atlas connection immediately while binding the HTTP socket
    // Binding port right away prevents Vite/proxy ECONNREFUSED errors during startup or tsx watch restarts.
    const dbInitPromise = startDatabaseConnection();

    // 2. Start HTTP Listener immediately (Stateless container bound to 0.0.0.0)
    const server = app.listen(env.port, '0.0.0.0', () => {
      console.log(`🚀 Production-grade API listening on http://0.0.0.0:${env.port} in ${env.nodeEnv} mode`);
      console.log(`📑 Swagger Documentation available at http://localhost:${env.port}/api-docs`);
      console.log(`🩺 Health Probes: http://localhost:${env.port}/health/liveness & /health/readiness`);
    });

    // Keep HTTP keep-alive sockets open longer than Vite/ALB proxy idle timeouts to avoid ECONNRESET
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;

    // 3. Complete DB connection & SMTP verification without blocking TCP bind
    dbInitPromise
      .then(() => {
        console.log(`🔌 Connected to MongoDB Atlas at: ${env.databaseUrl.replace(/:([^:@]{3,})@/, ':****@')}`);
        getTransporter().catch((err: any) => {
          console.warn(`⚠️ [STARTUP SMTP CHECK] ${err.message}`);
        });
      })
      .catch((error) => {
        console.error('Fatal error connecting to MongoDB Atlas:', error);
        server.close(() => process.exit(1));
      });

    // 4. Graceful Shutdown (ECS Task Replacement & Rolling Deployments)
    const handleShutdown = async (signal: string) => {
      console.log(`\n${signal} received. Draining HTTP requests and closing connections...`);
      server.close(async () => {
        try {
          await closeQueues().catch(() => {});
          await redisClient.quit().catch(() => {});
          await prisma.$disconnect().catch(() => {});
          await disconnectDatabase();
          console.log('Server, Redis, and Database gracefully shut down. Exiting process.');
          process.exit(0);
        } catch (err) {
          console.error('Error during graceful shutdown:', err);
          process.exit(1);
        }
      });

      // Force kill after 15 seconds if drain times out
      setTimeout(() => {
        console.error('Forcefully terminating process after drain timeout.');
        process.exit(1);
      }, 15000);
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('Fatal error starting server:', error);
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
