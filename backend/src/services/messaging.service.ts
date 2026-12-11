import { EventEmitter } from 'events';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { prisma } from '../prisma';

// Real-time Event Bus for SSE Streams
class MessagingEventEmitter extends EventEmitter {}
export const messagingEventBus = new MessagingEventEmitter();
messagingEventBus.setMaxListeners(1000);

export const MESSAGE_CATEGORIES = [
  'General Message',
  'Academic Information',
  'Attendance Alert',
  'Leave / OD Request',
  'Examination Announcement',
  'Fee Reminder',
  'Emergency Alert',
  'Complaint / Grievance',
  'Meeting Notice',
  'Administrative Notice',
  'Security Alert',
] as const;

export type MessageCategory = typeof MESSAGE_CATEGORIES[number];
export type MessagePriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type TargetScope = 'ALL' | 'DEPARTMENT' | 'CLASS' | 'SECTION' | 'INDIVIDUAL';

export interface UserScope {
  userId: string;
  roleName: string;
  department: string | null;
  programmeId: string | null;
  batchId: string | null;
  sectionId: string | null;
}

export interface SendMessageDto {
  senderId: string;
  senderRole: string;
  recipientIds: string[];
  subject: string;
  content: string;
  category: MessageCategory;
  priority?: MessagePriority;
  attachments?: {
    originalName: string;
    storedPath: string;
    fileSize: number;
    mimeType: string;
  }[];
  parentMessageId?: string;
  allowReply?: boolean;
}

export interface SendAnnouncementDto {
  senderId: string;
  senderRole: string;
  targetScope: TargetScope;
  targetDepartment?: string;
  targetProgrammeId?: string;
  targetBatchId?: string;
  targetSectionId?: string;
  subject: string;
  content: string;
  category: MessageCategory;
  priority?: MessagePriority;
  attachments?: {
    originalName: string;
    storedPath: string;
    fileSize: number;
    mimeType: string;
  }[];
}

export class MessagingService {
  /**
   * Resolves institutional scope (department, class, section) for any authenticated user
   */
  static async resolveUserScope(userId: string): Promise<UserScope> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const roleName = user.role?.name || 'Student';
    let department = user.department || null;
    let programmeId: string | null = null;
    let batchId: string | null = null;
    let sectionId: string | null = null;

    if (roleName === 'Student') {
      const student = await prisma.student.findFirst({
        where: {
          OR: [
            { parentEmail: user.email },
            { contactNo: user.contactNo || '' },
          ],
        },
        include: { programme: true },
      });

      if (student) {
        department = student.programme?.department || user.department || null;
        programmeId = student.programmeId;
        batchId = student.batchId;
        sectionId = student.sectionId;
      }
    }

    return {
      userId: user.id,
      roleName,
      department,
      programmeId,
      batchId,
      sectionId,
    };
  }

  /**
   * Strict server-side recipient permission validator (Phase 2)
   */
  static async validateRecipientPermission(
    senderScope: UserScope,
    recipientUser: { id: string; role: { name: string }; department: string | null }
  ): Promise<void> {
    const senderRole = senderScope.roleName;
    const recipientRole = recipientUser.role?.name;

    // Super Admin & Admin have unrestricted institution-wide messaging
    if (senderRole === 'Super Admin' || senderRole === 'Admin') {
      return;
    }

    // Principal can message all authorized roles
    if (senderRole === 'Principal') {
      return;
    }

    // 1. STUDENT PERMISSIONS
    if (senderRole === 'Student') {
      // Students can ONLY send messages to their own HOD
      if (recipientRole !== 'HOD') {
        throw new Error(
          'Students are only permitted to message the Head of Department (HOD).'
        );
      }
      if (!senderScope.department) {
        throw new Error(
          'Your student account is not assigned to a department. Please contact Academic Office.'
        );
      }
      if (
        !recipientUser.department ||
        recipientUser.department.toLowerCase() !== senderScope.department.toLowerCase()
      ) {
        throw new Error(
          `Students can only message their own department HOD (${senderScope.department}).`
        );
      }
      return;
    }

    // 2. HOD PERMISSIONS
    if (senderRole === 'HOD') {
      if (recipientRole === 'Admin' || recipientRole === 'Principal' || recipientRole === 'Super Admin') {
        return;
      }
      if (recipientRole === 'Student') {
        const studentScope = await this.resolveUserScope(recipientUser.id);
        if (
          !studentScope.department ||
          studentScope.department.toLowerCase() !== (senderScope.department || '').toLowerCase()
        ) {
          throw new Error('HOD can only message students belonging to their own department.');
        }
        return;
      }
      if (recipientRole === 'Faculty' || recipientRole === 'Staff') {
        if (
          recipientUser.department &&
          senderScope.department &&
          recipientUser.department.toLowerCase() === senderScope.department.toLowerCase()
        ) {
          return;
        }
      }
      throw new Error(`HOD cannot message users with role '${recipientRole}' outside their department.`);
    }

    // 3. FACULTY & STAFF PERMISSIONS
    if (senderRole === 'Faculty' || senderRole === 'Staff') {
      if (recipientRole === 'Admin' || recipientRole === 'Principal' || recipientRole === 'Super Admin') {
        return;
      }
      if (recipientRole === 'Student') {
        const studentScope = await this.resolveUserScope(recipientUser.id);
        if (
          senderScope.department &&
          studentScope.department &&
          studentScope.department.toLowerCase() !== senderScope.department.toLowerCase()
        ) {
          throw new Error(
            `${senderRole} can only message students within their assigned department (${senderScope.department}).`
          );
        }
        return;
      }
      throw new Error(`${senderRole} can only message Admin, Principal, or authorized department students.`);
    }

    throw new Error(`Role '${senderRole}' is not permitted to initiate internal messaging.`);
  }

  /**
   * Search authorized recipients dynamically filtered by caller's role & scope
   */
  static async getAuthorizedRecipients(opts: {
    userId: string;
    search?: string;
    roleFilter?: string;
    limit?: number;
  }): Promise<{
    allowedRoles: string[];
    recipients: {
      id: string;
      fullName: string;
      email: string;
      roleName: string;
      department: string | null;
      designation: string | null;
    }[];
  }> {
    const caller = await this.resolveUserScope(opts.userId);
    const limitNum = Math.min(50, Math.max(1, opts.limit || 20));
    const where: any = { status: 'ACTIVE', id: { not: opts.userId } };

    let allowedRoles: string[] = [];

    switch (caller.roleName) {
      case 'Student':
        allowedRoles = ['HOD'];
        where.role = { name: 'HOD' };
        if (caller.department) {
          where.department = { equals: caller.department, mode: 'insensitive' };
        }
        break;

      case 'HOD':
        allowedRoles = ['Admin', 'Principal', 'Student', 'Faculty', 'Staff'];
        if (opts.roleFilter && allowedRoles.includes(opts.roleFilter)) {
          where.role = { name: opts.roleFilter };
          if (['Student', 'Faculty', 'Staff'].includes(opts.roleFilter) && caller.department) {
            where.department = { equals: caller.department, mode: 'insensitive' };
          }
        } else if (caller.department) {
          where.OR = [
            { role: { name: { in: ['Admin', 'Principal'] } } },
            {
              role: { name: { in: ['Student', 'Faculty', 'Staff'] } },
              department: { equals: caller.department, mode: 'insensitive' },
            },
          ];
        } else {
          where.role = { name: { in: allowedRoles } };
        }
        break;

      case 'Faculty':
      case 'Staff':
        allowedRoles = ['Admin', 'Principal', 'Student'];
        if (opts.roleFilter && allowedRoles.includes(opts.roleFilter)) {
          where.role = { name: opts.roleFilter };
          if (opts.roleFilter === 'Student' && caller.department) {
            where.department = { equals: caller.department, mode: 'insensitive' };
          }
        } else if (caller.department) {
          where.OR = [
            { role: { name: { in: ['Admin', 'Principal'] } } },
            {
              role: { name: 'Student' },
              department: { equals: caller.department, mode: 'insensitive' },
            },
          ];
        } else {
          where.role = { name: { in: allowedRoles } };
        }
        break;

      case 'Admin':
      case 'Principal':
      case 'Super Admin':
      default:
        allowedRoles = ['Principal', 'Admin', 'HOD', 'Faculty', 'Staff', 'Student'];
        if (opts.roleFilter && allowedRoles.includes(opts.roleFilter)) {
          where.role = { name: opts.roleFilter };
        } else {
          where.role = { name: { in: allowedRoles } };
        }
        break;
    }

    if (opts.search) {
      where.OR = [
        { fullName: { contains: opts.search, mode: 'insensitive' } },
        { email: { contains: opts.search, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        department: true,
        designation: true,
        role: { select: { name: true } },
      },
      take: limitNum,
      orderBy: { fullName: 'asc' },
    });

    const formatted = users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      roleName: u.role?.name || 'User',
      department: u.department,
      designation: u.designation,
    }));

    return { allowedRoles, recipients: formatted };
  }

  /**
   * Compose and send internal message with recipient permission enforcement
   */
  static async sendMessage(dto: SendMessageDto): Promise<{
    messageId: string;
    deliveryStatus: string;
    recipientCount: number;
  }> {
    const senderScope = await this.resolveUserScope(dto.senderId);

    if (!dto.recipientIds || dto.recipientIds.length === 0) {
      throw new Error('At least one recipient must be specified.');
    }

    // Security rule: Only Admin and Principal can send system security alerts
    if (dto.category === 'Security Alert' && !['Admin', 'Principal', 'Super Admin'].includes(senderScope.roleName)) {
      throw new Error('Only institutional administrators can dispatch messages under Security Alert category.');
    }

    // Resolve and validate all recipients
    const recipients = await prisma.user.findMany({
      where: { id: { in: dto.recipientIds }, status: 'ACTIVE' },
      select: { id: true, department: true, role: { select: { name: true } } },
    });

    if (recipients.length === 0) {
      throw new Error('No valid active recipients found.');
    }

    // Validate permission for each recipient
    for (const r of recipients) {
      await this.validateRecipientPermission(senderScope, r);
    }

    // Create message and recipient links inside transaction
    const created = await prisma.$transaction(async (tx) => {
      const msg = await tx.internalMessage.create({
        data: {
          senderId: dto.senderId,
          senderRole: senderScope.roleName,
          subject: dto.subject.trim(),
          content: dto.content.trim(),
          category: dto.category,
          priority: dto.priority || 'NORMAL',
          isAnnouncement: false,
          targetScope: 'INDIVIDUAL',
          parentMessageId: dto.parentMessageId || null,
          threadId: dto.parentMessageId || undefined,
          allowReply: dto.allowReply ?? true,
          deliveryStatus: 'DELIVERED',
          deliveredAt: new Date(),
        },
      });

      // Update threadId to self if top-level message
      if (!dto.parentMessageId) {
        await tx.internalMessage.update({
          where: { id: msg.id },
          data: { threadId: msg.id },
        });
      }

      // Link attachments
      if (dto.attachments && dto.attachments.length > 0) {
        await tx.messageAttachment.createMany({
          data: dto.attachments.map((att) => ({
            messageId: msg.id,
            fileName: path.basename(att.storedPath),
            originalName: att.originalName,
            storedPath: att.storedPath,
            fileSize: att.fileSize,
            mimeType: att.mimeType,
            uploadedById: dto.senderId,
          })),
        });
      }

      // Create MessageRecipient records
      await tx.messageRecipient.createMany({
        data: recipients.map((r) => ({
          messageId: msg.id,
          recipientId: r.id,
          recipientRole: r.role?.name || 'User',
          deliveryStatus: 'DELIVERED',
          deliveredAt: new Date(),
          isRead: false,
        })),
      });

      return msg;
    });

    // Real-time dispatch via SSE event bus
    for (const r of recipients) {
      const unreadCount = await this.getUnreadCount(r.id);
      messagingEventBus.emit(`user:${r.id}`, {
        type: 'new_message',
        data: {
          id: created.id,
          subject: created.subject,
          senderName: (await prisma.user.findUnique({ where: { id: dto.senderId }, select: { fullName: true } }))?.fullName,
          senderRole: senderScope.roleName,
          category: created.category,
          priority: created.priority,
          createdAt: created.createdAt,
        },
      });
      messagingEventBus.emit(`user:${r.id}`, {
        type: 'unread_count',
        data: { count: unreadCount },
      });
    }

    const fullMsg = await prisma.internalMessage.findUnique({
      where: { id: created.id },
      include: {
        attachments: true,
        recipients: {
          include: {
            recipient: {
              select: { id: true, fullName: true, email: true, department: true },
            },
          },
        },
      },
    });

    return {
      ...fullMsg!,
      messageId: created.id,
      deliveryStatus: 'DELIVERED',
      recipientCount: recipients.length,
    };
  }

  /**
   * Reply to an existing authorized conversation
   */
  static async replyMessage(opts: {
    senderId: string;
    parentMessageId: string;
    content: string;
    attachments?: SendMessageDto['attachments'];
  }): Promise<{ messageId: string }> {
    const senderScope = await this.resolveUserScope(opts.senderId);

    const parent = await prisma.internalMessage.findUnique({
      where: { id: opts.parentMessageId },
      include: {
        recipients: true,
      },
    });

    if (!parent) {
      throw new Error('Original message not found');
    }

    if (!parent.allowReply) {
      throw new Error('Replies are not permitted on this institutional notice.');
    }

    // Verify caller was either the sender or an intended recipient of the parent
    const isParticipant =
      parent.senderId === opts.senderId ||
      parent.recipients.some((r) => r.recipientId === opts.senderId);

    if (!isParticipant && !['Admin', 'Super Admin'].includes(senderScope.roleName)) {
      throw new Error('You are not a participant in this conversation.');
    }

    // In a reply, if caller was a recipient, reply goes back to original sender
    const replyRecipientId = parent.senderId === opts.senderId
      ? parent.recipients[0]?.recipientId
      : parent.senderId;

    if (!replyRecipientId) {
      throw new Error('Cannot determine reply recipient.');
    }

    const replySubject = parent.subject.startsWith('Re: ') ? parent.subject : `Re: ${parent.subject}`;

    const res = await this.sendMessage({
      senderId: opts.senderId,
      senderRole: senderScope.roleName,
      recipientIds: [replyRecipientId],
      subject: replySubject,
      content: opts.content,
      category: parent.category as MessageCategory,
      priority: parent.priority as MessagePriority,
      parentMessageId: parent.id,
      attachments: opts.attachments,
    });

    const fullReply = await prisma.internalMessage.findUnique({
      where: { id: res.messageId },
      include: {
        attachments: true,
        sender: {
          select: { id: true, fullName: true, email: true, department: true },
        },
      },
    });

    return {
      ...fullReply!,
      messageId: res.messageId,
    };
  }

  /**
   * Create role-scoped announcement (Phase 3 & 4)
   */
  static async sendAnnouncement(dto: SendAnnouncementDto): Promise<any> {
    const senderScope = await this.resolveUserScope(dto.senderId);

    if (!['Super Admin', 'Admin', 'Principal', 'HOD', 'Faculty'].includes(senderScope.roleName)) {
      throw new Error('Forbidden: Insufficient privileges to broadcast announcements.');
    }

    // Permission validations for targeting scope
    if (dto.targetScope === 'ALL') {
      if (!['Super Admin', 'Admin', 'Principal'].includes(senderScope.roleName)) {
        throw new Error('Only Admin and Principal can broadcast college-wide announcements.');
      }
    } else if (dto.targetScope === 'DEPARTMENT') {
      if (senderScope.roleName === 'HOD') {
        if (!senderScope.department) {
          throw new Error('Your HOD account has no assigned department.');
        }
        dto.targetDepartment = senderScope.department; // Lock to own department
      } else if (!['Admin', 'Principal', 'Super Admin'].includes(senderScope.roleName)) {
        throw new Error('You do not have permission to publish department-wide announcements.');
      }
    } else if (dto.targetScope === 'CLASS' || dto.targetScope === 'SECTION') {
      if (!['Admin', 'Principal', 'HOD', 'Faculty'].includes(senderScope.roleName)) {
        throw new Error('You do not have permission to publish class/section announcements.');
      }
    }

    // Resolve recipient user IDs based on targeting criteria
    const userWhere: any = { status: 'ACTIVE', id: { not: dto.senderId } };

    if (dto.targetScope === 'ALL') {
      // All active users
    } else if (dto.targetScope === 'DEPARTMENT') {
      userWhere.department = { equals: dto.targetDepartment, mode: 'insensitive' };
    } else if (dto.targetScope === 'CLASS' || dto.targetScope === 'SECTION') {
      if (!dto.targetProgrammeId && !dto.targetBatchId && !dto.targetSectionId) {
        if (senderScope.department) {
          userWhere.department = { equals: senderScope.department, mode: 'insensitive' };
        }
        userWhere.role = { name: 'Student' };
      } else {
        const studentWhere: any = { status: 'ACTIVE' };
        if (dto.targetProgrammeId) studentWhere.programmeId = dto.targetProgrammeId;
        if (dto.targetBatchId) studentWhere.batchId = dto.targetBatchId;
        if (dto.targetSectionId) studentWhere.sectionId = dto.targetSectionId;

        const targetedStudents = await prisma.student.findMany({
          where: studentWhere,
          select: { parentEmail: true, contactNo: true },
        });

        const emails = targetedStudents.map((s) => s.parentEmail).filter(Boolean) as string[];
        userWhere.email = { in: emails };
      }
    }

    const recipients = await prisma.user.findMany({
      where: userWhere,
      select: { id: true, role: { select: { name: true } } },
    });

    if (recipients.length === 0) {
      throw new Error('No active recipients match the specified announcement targeting scope.');
    }

    const created = await prisma.$transaction(async (tx) => {
      const msg = await tx.internalMessage.create({
        data: {
          senderId: dto.senderId,
          senderRole: senderScope.roleName,
          subject: dto.subject.trim(),
          content: dto.content.trim(),
          category: dto.category,
          priority: dto.priority || 'HIGH',
          isAnnouncement: true,
          targetScope: dto.targetScope,
          targetDepartment: dto.targetDepartment || null,
          targetProgrammeId: dto.targetProgrammeId || null,
          targetBatchId: dto.targetBatchId || null,
          targetSectionId: dto.targetSectionId || null,
          allowReply: false, // Announcements default to broadcast-only
          deliveryStatus: 'DELIVERED',
          deliveredAt: new Date(),
        },
      });

      await tx.internalMessage.update({
        where: { id: msg.id },
        data: { threadId: msg.id },
      });

      if (dto.attachments && dto.attachments.length > 0) {
        await tx.messageAttachment.createMany({
          data: dto.attachments.map((att) => ({
            messageId: msg.id,
            fileName: path.basename(att.storedPath),
            originalName: att.originalName,
            storedPath: att.storedPath,
            fileSize: att.fileSize,
            mimeType: att.mimeType,
            uploadedById: dto.senderId,
          })),
        });
      }

      await tx.messageRecipient.createMany({
        data: recipients.map((r) => ({
          messageId: msg.id,
          recipientId: r.id,
          recipientRole: r.role?.name || 'User',
          deliveryStatus: 'DELIVERED',
          deliveredAt: new Date(),
          isRead: false,
        })),
      });

      return msg;
    });

    // Notify all recipients via SSE
    for (const r of recipients) {
      messagingEventBus.emit(`user:${r.id}`, {
        type: 'announcement',
        data: {
          id: created.id,
          subject: created.subject,
          senderRole: senderScope.roleName,
          category: created.category,
          priority: created.priority,
          createdAt: created.createdAt,
        },
      });
    }

    const fullAnnouncement = await prisma.internalMessage.findUnique({
      where: { id: created.id },
      include: {
        attachments: true,
      },
    });

    return {
      ...fullAnnouncement!,
      announcementId: created.id,
      recipientCount: recipients.length,
      deliveryStatus: 'DELIVERED',
    };
  }

  /**
   * Retrieves inbox messages for the authenticated user with filters and pagination
   */
  static async getInbox(opts: {
    userId: string;
    page?: number;
    limit?: number;
    category?: string;
    priority?: string;
    isRead?: boolean;
    isArchived?: boolean;
    isAnnouncement?: boolean;
    search?: string;
  }) {
    const pageNum = Math.max(1, opts.page || 1);
    const limitNum = Math.min(100, Math.max(1, opts.limit || 20));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      recipientId: opts.userId,
      isArchived: opts.isArchived ?? false,
    };

    if (typeof opts.isRead === 'boolean') {
      where.isRead = opts.isRead;
    }

    const messageWhere: any = {};
    if (typeof opts.isAnnouncement === 'boolean') {
      messageWhere.isAnnouncement = opts.isAnnouncement;
    }
    if (opts.category && opts.category !== 'ALL') {
      messageWhere.category = opts.category;
    }
    if (opts.priority && opts.priority !== 'ALL') {
      messageWhere.priority = opts.priority;
    }
    if (opts.search) {
      messageWhere.OR = [
        { subject: { contains: opts.search, mode: 'insensitive' } },
        { content: { contains: opts.search, mode: 'insensitive' } },
        { sender: { fullName: { contains: opts.search, mode: 'insensitive' } } },
      ];
    }

    if (Object.keys(messageWhere).length > 0) {
      where.message = messageWhere;
    }

    const [recipientRows, total] = await Promise.all([
      prisma.messageRecipient.findMany({
        where,
        include: {
          message: {
            include: {
              sender: { select: { id: true, fullName: true, email: true, department: true } },
              attachments: { select: { id: true, originalName: true, fileSize: true, mimeType: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.messageRecipient.count({ where }),
    ]);

    const formatted = recipientRows.map((r) => ({
      id: r.id,
      recipientRecordId: r.id,
      messageId: r.message.id,
      message: r.message,
      subject: r.message.subject,
      content: r.message.content,
      contentPreview: r.message.content.slice(0, 160),
      category: r.message.category,
      priority: r.message.priority,
      isAnnouncement: r.message.isAnnouncement,
      allowReply: r.message.allowReply,
      sender: r.message.sender,
      senderName: r.message.sender?.fullName || 'System',
      senderEmail: r.message.sender?.email,
      senderRole: r.message.senderRole,
      senderDepartment: r.message.sender?.department,
      isRead: r.isRead,
      readAt: r.readAt,
      deliveryStatus: r.deliveryStatus,
      attachments: r.message.attachments,
      attachmentCount: r.message.attachments.length,
      createdAt: r.message.createdAt,
    }));

    return {
      messages: formatted,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  /**
   * Retrieves sent messages for the authenticated user
   */
  static async getSentMessages(opts: {
    userId: string;
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
  }) {
    const pageNum = Math.max(1, opts.page || 1);
    const limitNum = Math.min(100, Math.max(1, opts.limit || 20));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      senderId: opts.userId,
    };

    if (opts.category && opts.category !== 'ALL') {
      where.category = opts.category;
    }
    if (opts.search) {
      where.OR = [
        { subject: { contains: opts.search, mode: 'insensitive' } },
        { content: { contains: opts.search, mode: 'insensitive' } },
      ];
    }

    const [messages, total] = await Promise.all([
      prisma.internalMessage.findMany({
        where,
        include: {
          attachments: { select: { id: true, originalName: true, fileSize: true } },
          recipients: {
            include: {
              recipient: { select: { fullName: true, email: true, department: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.internalMessage.count({ where }),
    ]);

    const formatted = messages.map((m) => {
      const recipientCount = m.recipients.length;
      const readCount = m.recipients.filter((r) => r.isRead).length;
      const firstRecipient = m.recipients[0]?.recipient;

      return {
        messageId: m.id,
        subject: m.subject,
        contentPreview: m.content.slice(0, 160),
        category: m.category,
        priority: m.priority,
        isAnnouncement: m.isAnnouncement,
        recipientCount,
        readCount,
        primaryRecipient: firstRecipient ? `${firstRecipient.fullName} (${firstRecipient.email})` : 'Multiple',
        deliveryStatus: m.deliveryStatus,
        attachmentCount: m.attachments.length,
        createdAt: m.createdAt,
      };
    });

    return {
      messages: formatted,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  /**
   * Get full message details with authorization check and auto-mark-read
   */
  static async getMessageDetails(messageId: string, userId: string) {
    const message = await prisma.internalMessage.findUnique({
      where: { id: messageId },
      include: {
        sender: { select: { id: true, fullName: true, email: true, department: true, role: { select: { name: true } } } },
        attachments: true,
        recipients: {
          include: {
            recipient: { select: { id: true, fullName: true, email: true, department: true, role: { select: { name: true } } } },
          },
        },
      },
    });

    if (!message) {
      throw new Error('Message not found');
    }

    const isSender = message.senderId === userId;
    const recipientRecord = message.recipients.find((r) => r.recipientId === userId);

    if (!isSender && !recipientRecord) {
      const caller = await this.resolveUserScope(userId);
      if (!['Super Admin', 'Admin'].includes(caller.roleName)) {
        throw new Error('Access denied: You are not authorized to view this communication record.');
      }
    }

    // Auto mark as read if recipient opening for the first time
    if (recipientRecord && !recipientRecord.isRead) {
      await prisma.messageRecipient.update({
        where: { id: recipientRecord.id },
        data: { isRead: true, readAt: new Date() },
      });
      recipientRecord.isRead = true;
      recipientRecord.readAt = new Date();

      // Emit read receipt to sender via SSE
      messagingEventBus.emit(`user:${message.senderId}`, {
        type: 'message_read',
        data: { messageId: message.id, recipientId: userId, readAt: new Date() },
      });

      // Update unread count for reader
      const newUnread = await this.getUnreadCount(userId);
      messagingEventBus.emit(`user:${userId}`, {
        type: 'unread_count',
        data: { count: newUnread },
      });
    }

    const replies = await prisma.internalMessage.findMany({
      where: { parentMessageId: message.id },
      include: {
        sender: { select: { id: true, fullName: true, email: true, department: true } },
        attachments: { select: { id: true, originalName: true, fileSize: true, mimeType: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return {
      id: message.id,
      subject: message.subject,
      content: message.content,
      category: message.category,
      priority: message.priority,
      isAnnouncement: message.isAnnouncement,
      targetScope: message.targetScope,
      allowReply: message.allowReply,
      createdAt: message.createdAt,
      sender: {
        id: message.sender.id,
        fullName: message.sender.fullName,
        email: message.sender.email,
        roleName: message.senderRole,
        department: message.sender.department,
      },
      recipients: message.recipients.map((r) => ({
        id: r.recipient.id,
        fullName: r.recipient.fullName,
        email: r.recipient.email,
        roleName: r.recipientRole,
        department: r.recipient.department,
        isRead: r.isRead,
        readAt: r.readAt,
      })),
      attachments: message.attachments.map((a) => ({
        id: a.id,
        originalName: a.originalName,
        fileSize: a.fileSize,
        mimeType: a.mimeType,
      })),
      replies: replies.map((rep) => ({
        id: rep.id,
        content: rep.content,
        createdAt: rep.createdAt,
        sender: {
          id: rep.sender.id,
          fullName: rep.sender.fullName,
          role: { name: rep.senderRole },
        },
        attachments: rep.attachments,
      })),
      userState: {
        isSender,
        isRead: recipientRecord?.isRead ?? true,
        isArchived: recipientRecord?.isArchived ?? false,
      },
    };
  }

  /**
   * Mark message read / unread / archive
   */
  static async updateRecipientState(
    messageId: string,
    userId: string,
    updates: { isRead?: boolean; isArchived?: boolean }
  ) {
    const record = await prisma.messageRecipient.findFirst({
      where: {
        recipientId: userId,
        OR: [{ id: messageId }, { messageId: messageId }],
      },
    });

    if (!record) {
      throw new Error('Message recipient record not found');
    }

    const data: any = {};
    if (typeof updates.isRead === 'boolean') {
      data.isRead = updates.isRead;
      data.readAt = updates.isRead ? new Date() : null;
    }
    if (typeof updates.isArchived === 'boolean') {
      data.isArchived = updates.isArchived;
      data.archivedAt = updates.isArchived ? new Date() : null;
    }

    const updated = await prisma.messageRecipient.update({
      where: { id: record.id },
      data,
    });

    return updated;
  }

  /**
   * Accurate unread message count for badge display
   */
  static async getUnreadCount(userId: string): Promise<number> {
    const count = await prisma.messageRecipient.count({
      where: {
        recipientId: userId,
        isRead: false,
        isArchived: false,
      },
    });
    return count;
  }
}

export default MessagingService;
