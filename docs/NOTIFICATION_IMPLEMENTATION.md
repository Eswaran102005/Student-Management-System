# EduAttend – Enterprise Notification Architecture & Implementation Guide

## 1. Architectural Overview

The EduAttend Notification System is designed as a resilient, multi-channel communication engine supporting **In-App Alerts**, **Transactional Email**, **Carrier SMS**, and **WhatsApp**. It provides at-least-once delivery semantics with cryptographic deduplication, role-aware preference governance, and audit logging.

```
┌────────────────────────────────────────────────────────┐
│                   EduAttend Core API                   │
│   (Attendance, Registration, Security, Exam Cell)     │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
              ┌───────────────────────────┐
              │   NotificationService     │
              │  (Preference + Dedupe)    │
              └─────────────┬─────────────┘
                            │
      ┌─────────────────────┼─────────────────────┐
      ▼                     ▼                     ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ In-App Store │     │ Email (SMTP) │     │ SMS/WhatsApp │
│   (Prisma)   │     │ (Nodemailer) │     │  (Gateways)  │
└──────────────┘     └──────────────┘     └──────────────┘
```

---

## 2. Database Schema & Data Models

### 2.1 `InAppNotification`
Stores instant alerts displayed in the navigation topbar notification bell.
```prisma
model InAppNotification {
  id        String   @id @default(uuid()) @map("_id")
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  title     String
  message   String
  type      String   @default("INFO") // INFO, SUCCESS, WARNING, DANGER, SECURITY_ALERT
  actionUrl String?
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())
}
```

### 2.2 `NotificationLog`
Enterprise audit log tracking every outbound message across all channels.
```prisma
model NotificationLog {
  id                String    @id @default(uuid()) @map("_id")
  recipient         String
  channel           String    // EMAIL, IN_APP, SMS, WHATSAPP
  templateCode      String
  content           String
  status            String    // QUEUED, PROCESSING, SENT, DELIVERED, FAILED, RETRYING
  sentAt            DateTime?
  deliveredAt       DateTime?
  failureReason     String?
  errorDetails      String?
  retryCount        Int       @default(0)
  notificationType  String?   // TRANSACTIONAL, SECURITY, ATTENDANCE, SYSTEM
  relatedEntityId   String?
  relatedEntityType String?
  idempotencyKey    String?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
}
```

### 2.3 `NotificationPreference`
Role-aware preference table allowing users to customize channels without compromising security invariants.
```prisma
model NotificationPreference {
  id                    String   @id @default(uuid()) @map("_id")
  userId                String   @unique
  user                  User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  emailNotifications    Boolean  @default(true)
  inAppNotifications    Boolean  @default(true)
  smsNotifications      Boolean  @default(false)
  whatsappNotifications Boolean  @default(false)
  attendanceAlerts      Boolean  @default(true)
  leaveUpdates          Boolean  @default(true)
  securityAlerts        Boolean  @default(true) // Enforced TRUE
  newsletterUpdates     Boolean  @default(false)
  updatedAt             DateTime @updatedAt
}
```

---

## 3. REST API Specification

### 3.1 User Notification Inbox
All inbox endpoints require a valid Bearer token and enforce strict user ownership.

#### `GET /api/v1/notifications/inbox`
Retrieves paginated notifications for the authenticated user.
- **Query Parameters**:
  - `page` (optional, default `1`): Page number.
  - `limit` (optional, default `20`): Page size.
  - `isRead` (optional, boolean): Filter by read status (`true` / `false`).
  - `type` (optional, string): Filter by notice category (`SECURITY_ALERT`, `INFO`, `ATTENDANCE`).
- **Response**:
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "b3e34b76-b9dc-46d8-a831-dfd8036511b0",
        "title": "Unrecognized Login Detected",
        "message": "A login from Chrome on macOS was recorded.",
        "type": "SECURITY_ALERT",
        "actionUrl": "/settings/sessions",
        "isRead": false,
        "createdAt": "2026-11-16T14:20:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 20,
      "totalPages": 1
    }
  }
}
```

#### `GET /api/v1/notifications/inbox/unread-count`
Returns the exact count of unread notifications for badge rendering.
```json
{
  "success": true,
  "data": {
    "unreadCount": 3
  }
}
```

#### `PATCH /api/v1/notifications/inbox/:id/read`
Marks an individual notification as read. Fails with HTTP 404 if the notification belongs to another account.

#### `POST /api/v1/notifications/inbox/read-all`
Marks all active in-app notifications for the user as read.

#### `DELETE /api/v1/notifications/inbox/clear-read`
Deletes all read notifications for the current user to keep the inbox clean.

---

### 3.2 User Notification Preferences

#### `GET /api/v1/notifications/preferences`
Retrieves current channel preferences. Automatically provisions default record if first access.

#### `PUT /api/v1/notifications/preferences`
Updates notification settings.
- **Safety Rule**: If `{ "securityAlerts": false }` is provided, returns HTTP 400.

---

### 3.3 Administrative Endpoints (RBAC: `NOTIFICATIONS`)

#### `GET /api/v1/notifications/stats`
Returns institutional delivery metrics, counts by channel, failure rates, and queue counts.

#### `GET /api/v1/notifications/logs`
Returns institutional outbound delivery logs with search, status filters, and pagination.

#### `POST /api/v1/notifications/logs/:id/retry`
Triggers an immediate retry for a failed or retrying delivery log entry. Increments `retryCount`.

---

## 4. Idempotency & Safe Retry Engine

```typescript
// Safe Retry Implementation
static async retry(logId: string): Promise<{ success: boolean; status: string }> {
  const log = await prisma.notificationLog.findUnique({ where: { id: logId } });
  if (!log) throw new Error('Notification log record not found');

  await prisma.notificationLog.update({
    where: { id: logId },
    data: {
      status: 'RETRYING',
      retryCount: { increment: 1 },
    },
  });

  return this.dispatch({
    recipient: log.recipient,
    channel: log.channel as any,
    templateCode: log.templateCode,
    subject: log.content.split('\n\n')[0].replace('Subject: ', ''),
    content: log.content.split('\n\n')[1] || log.content,
    idempotencyKey: `${log.idempotencyKey || log.id}-retry-${log.retryCount + 1}`,
  });
}
```

---

## 5. Verification & Testing Evidence

Full test coverage implemented in `backend/tests/notifications_security_registration.test.ts`:
- Verified unread count integrity.
- Verified IDOR prevention across tenants.
- Verified immutable security alert preference enforcement.
- Verified duplicate suppression via unique idempotency keys.
- Verified retry counter increment.

