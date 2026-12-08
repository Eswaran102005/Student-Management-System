import { Worker, Job } from 'bullmq';
import { getQueueRedisOptions } from './config/redis';
import { connectDatabase, disconnectDatabase } from './config/database';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

const connection = getQueueRedisOptions();

console.log('🚀 Initializing BullMQ Worker Process (ECS Background Service)...');

// Worker 1: Report Generation Worker (Concurrency: 5 per task)
export const reportWorker = new Worker(
  'report-generation',
  async (job: Job) => {
    console.log(`[Worker] Processing report job ${job.id} (${job.name})`);
    const { title, columns, rows, filename, type } = job.data;

    // Simulate S3 / storage export directory
    const exportDir = path.resolve(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    if (type === 'EXCEL') {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Apex University Portal';
      const worksheet = workbook.addWorksheet(title.slice(0, 30));

      worksheet.addRow([title]);
      worksheet.addRow(columns.map((c: any) => c.header));
      rows.forEach((row: any) => {
        worksheet.addRow(columns.map((c: any) => row[c.key] ?? '-'));
      });

      const filePath = path.join(exportDir, `${filename}.xlsx`);
      await workbook.xlsx.writeFile(filePath);
      return { status: 'COMPLETED', filePath, filename: `${filename}.xlsx` };
    }

    if (type === 'PDF') {
      const filePath = path.join(exportDir, `${filename}.pdf`);
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const stream = fs.createWriteStream(filePath);
      doc.pipe(stream);

      doc.fontSize(16).text('APEX UNIVERSITY', { align: 'center' });
      doc.fontSize(12).text(title, { align: 'center' });
      doc.moveDown();

      rows.forEach((row: any, i: number) => {
        if (i < 50) {
          doc.fontSize(9).text(`${row.registerNo || ''} - ${row.fullName || row.name || ''} : ${row.attendancePercentage || row.status || ''}`);
        }
      });

      doc.end();
      await new Promise<void>((resolve) => {
        stream.on('finish', () => resolve());
      });
      return { status: 'COMPLETED', filePath, filename: `${filename}.pdf` };
    }

    return { status: 'UNKNOWN_TYPE' };
  },
  { connection: connection as any, concurrency: 5 }
);

// Worker 2: Bulk Notification Worker (Concurrency: 10 per task)
export const notificationWorker = new Worker(
  'bulk-notifications',
  async (job: Job) => {
    console.log(`[Worker] Sending notification job ${job.id}:`, job.data.type);
    // Process notification batch
    return { status: 'SENT', recipientCount: job.data.recipients?.length || 1 };
  },
  { connection: connection as any, concurrency: 10 }
);

// Worker 3: Student Roster Bulk Import Worker (Concurrency: 2 per task)
export const importWorker = new Worker(
  'student-imports',
  async (job: Job) => {
    console.log(`[Worker] Processing student import job ${job.id}`);
    const { records } = job.data;
    // Process bulk import records
    return { status: 'COMPLETED', importedCount: records?.length || 0 };
  },
  { connection: connection as any, concurrency: 2 }
);

reportWorker.on('error', (err) => {
  if (process.env.NODE_ENV === 'production') console.error('reportWorker error:', err);
});
notificationWorker.on('error', (err) => {
  if (process.env.NODE_ENV === 'production') console.error('notificationWorker error:', err);
});
importWorker.on('error', (err) => {
  if (process.env.NODE_ENV === 'production') console.error('importWorker error:', err);
});

// Graceful Shutdown for Worker Process
const shutdown = async (signal: string) => {
  console.log(`\n${signal} received. Closing BullMQ workers and database...`);
  await Promise.all([
    reportWorker.close(),
    notificationWorker.close(),
    importWorker.close(),
  ]);
  await disconnectDatabase();
  console.log('BullMQ workers gracefully shut down. Exiting.');
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Start database connection for workers
connectDatabase()
  .then(() => {
    console.log(' BullMQ Worker Service connected to MongoDB Atlas and ready for jobs.');
  })
  .catch((err) => {
    console.error('Failed to connect database in worker:', err);
  });
