import app from './app';
import env from './config/environment';
import { connectDatabase, disconnectDatabase } from './config/database';
import { redisClient } from './config/redis';
import { getTransporter } from './services/email.service';

const startServer = async () => {
  try {
    // 1. Connect to MongoDB Atlas with production connection pool
    await connectDatabase();

    // 2. Verify SMTP mailer readiness at startup (non-blocking warning on misconfig)
    getTransporter().catch((err: any) => {
      console.warn(`⚠️ [STARTUP SMTP CHECK] ${err.message}`);
    });

    // 2. Start HTTP Listener (Stateless container bound to 0.0.0.0)
    const server = app.listen(env.port, '0.0.0.0', () => {
      console.log(`🚀 Production-grade API listening on http://0.0.0.0:${env.port} in ${env.nodeEnv} mode`);
      console.log(`📑 Swagger Documentation available at http://localhost:${env.port}/api-docs`);
      console.log(`🩺 Health Probes: http://localhost:${env.port}/health/liveness & /health/readiness`);
      console.log(`🔌 Connected to MongoDB Atlas at: ${env.databaseUrl.replace(/:([^:@]{3,})@/, ':****@')}`);
    });

    // 3. Graceful Shutdown (ECS Task Replacement & Rolling Deployments)
    const handleShutdown = async (signal: string) => {
      console.log(`\n${signal} received. Draining HTTP requests and closing connections...`);
      server.close(async () => {
        try {
          await redisClient.quit().catch(() => {});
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
