import { Queue, QueueEvents, Job } from 'bullmq';
import { getQueueRedisOptions, isRedisActive } from '../config/redis';

// Redis connection options for BullMQ
const connection = getQueueRedisOptions();

// Queue definitions
export const reportQueue = new Queue('report-generation', {
  connection: connection as any,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { count: 1000, age: 3600 },
    removeOnFail: { count: 500, age: 86400 },
  },
});

export const notificationQueue = new Queue('bulk-notifications', {
  connection: connection as any,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: { count: 5000, age: 3600 },
  },
});

export const importQueue = new Queue('student-imports', {
  connection: connection as any,
  defaultJobOptions: {
    attempts: 2,
    removeOnComplete: { count: 100 },
  },
});

// Suppress unhandled connection errors in development when local Redis daemon is offline
reportQueue.on('error', () => {});
notificationQueue.on('error', () => {});
importQueue.on('error', () => {});

// Queue Helper Functions with optional jobId deduplication
export const enqueueReportJob = async (type: 'EXCEL' | 'PDF', payload: any, jobId?: string) => {
  if (!isRedisActive()) {
    return { id: `local-disabled-${Date.now()}`, status: 'redis-unavailable' };
  }
  const job = await reportQueue.add(`export-${type.toLowerCase()}`, payload, jobId ? { jobId } : undefined);
  return { id: job.id, status: 'queued' };
};

export const enqueueNotificationJob = async (type: string, payload: any, jobId?: string) => {
  if (!isRedisActive()) {
    return { id: `local-disabled-${Date.now()}`, status: 'redis-unavailable' };
  }
  return await notificationQueue.add(`notify-${type}`, payload, jobId ? { jobId } : undefined);
};

export const enqueueImportJob = async (payload: any, jobId?: string) => {
  if (!isRedisActive()) {
    return { id: `local-disabled-${Date.now()}`, status: 'redis-unavailable' };
  }
  return await importQueue.add('bulk-student-import', payload, jobId ? { jobId } : undefined);
};

export const closeQueues = async () => {
  await Promise.allSettled([
    reportQueue.close(),
    notificationQueue.close(),
    importQueue.close(),
  ]);
};

// Queue Health & Metrics for Admin Dashboard
export const getQueueMetrics = async () => {
  if (!isRedisActive()) {
    return {
      status: 'LOCAL_FALLBACK',
      reportQueue: { waiting: 0, active: 0, completed: 0, failed: 0 },
      notificationQueue: { waiting: 0, active: 0, completed: 0, failed: 0 },
      importQueue: { waiting: 0, active: 0, completed: 0, failed: 0 },
    };
  }

  const [reportCounts, notifCounts, importCounts] = await Promise.all([
    reportQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
    notificationQueue.getJobCounts('waiting', 'active', 'completed', 'failed'),
    importQueue.getJobCounts('waiting', 'active', 'completed', 'failed'),
  ]);

  return {
    status: 'ONLINE',
    reportQueue: reportCounts,
    notificationQueue: notifCounts,
    importQueue: importCounts,
  };
};
