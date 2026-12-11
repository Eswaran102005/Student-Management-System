import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import NotificationService from '../services/notification.service';

export async function getScheduledReports(req: Request, res: Response, next: NextFunction) {
  try {
    const schedules = await prisma.scheduledReport.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      success: true,
      data: schedules,
    });
  } catch (err) {
    next(err);
  }
}

const createScheduleSchema = z.object({
  name: z.string().min(1),
  reportType: z.enum(['DAILY', 'MONTHLY', 'SEMESTER', 'BOOST_UP']),
  cronExpr: z.string().min(1),
  recipients: z.string().min(1),
  filtersJson: z.string().optional(),
  format: z.enum(['PDF', 'EXCEL']).default('PDF'),
});

export async function createScheduledReport(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createScheduleSchema.parse(req.body);

    const schedule = await prisma.scheduledReport.create({
      data: {
        name: data.name,
        reportType: data.reportType,
        cronExpr: data.cronExpr,
        recipients: data.recipients,
        filtersJson: data.filtersJson || '{}',
        format: data.format,
      },
    });

    return res.status(201).json({
      success: true,
      data: schedule,
      message: 'Scheduled report job created successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteScheduledReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    await prisma.scheduledReport.delete({ where: { id } });

    return res.json({
      success: true,
      message: 'Scheduled report job deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function runScheduledReportNow(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const schedule = await prisma.scheduledReport.findUnique({ where: { id } });

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Scheduled report not found' });
    }

    const recipientEmails = schedule.recipients
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const [activeStudents, totalSessions] = await Promise.all([
      prisma.student.count({ where: { status: 'ACTIVE' } }),
      prisma.attendanceHeader.count(),
    ]);

    let dispatchedCount = 0;
    let failedCount = 0;

    for (const email of recipientEmails) {
      const targetUser = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
        select: { id: true },
      });
      const dispatchRes = await NotificationService.dispatch({
        userId: targetUser?.id,
        recipient: email,
        channel: 'IN_APP',
        templateCode: 'SCHEDULED_REPORT',
        notificationType: 'SYSTEM',
        title: `Scheduled ${schedule.reportType} Report: ${schedule.name}`,
        message: `Generated ${schedule.reportType} (${schedule.format}) summary across ${activeStudents} active students and ${totalSessions} attendance sessions.`,
        relatedEntityId: schedule.id,
        relatedEntityType: 'ScheduledReport',
      });
      if (dispatchRes.success) dispatchedCount++;
      else failedCount++;
    }

    const updated = await prisma.scheduledReport.update({
      where: { id },
      data: { lastRunAt: new Date() },
    });

    return res.json({
      success: true,
      message: `Report job '${schedule.name}' executed (${dispatchedCount} notified, ${failedCount} failed).`,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}
