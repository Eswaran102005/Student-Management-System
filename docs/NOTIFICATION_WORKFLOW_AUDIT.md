# NOTIFICATION_WORKFLOW_AUDIT.md — Notification Center & Role-Based Messaging

Scope: `backend/src/routes/notifications.routes.ts`, `backend/src/routes/messaging.routes.ts`, `backend/src/services/notification.service.ts`, `backend/src/controllers/messaging.controller.ts`, `backend/src/services/messaging.service.ts`, `frontend/src/pages/messaging/MessagingCenterPage.tsx`, `frontend/src/components/navigation/NotificationPanel.tsx`.

| Capability | Verified Backend & Frontend Enforcement | Test Evidence | Status |
| :--- | :--- | :--- | :---: |
| **In-App Inbox, Read/Delete & Unread Count** | Ownership checked (`userId === req.user.id`); mark single/all read, delete single/clear-read. | `notifications_security_registration.test.ts` | **PASS** |
| **Idempotency & Mandatory Security Alerts** | Duplicate `idempotencyKey` prevented; users cannot disable mandatory security alerts in preferences. | `notifications_security_registration.test.ts` | **PASS** |
| **Delivery Logs, Stats & Retries** | Admin/Staff (`NOTIFICATIONS` permission) delivery logs, metrics, and safe retry endpoint verified; Scheduled Report `run-now` uses real dispatch counts. | `notifications_scheduler.test.ts` (10/10) | **PASS** |
| **Role-Based Messaging & Recipient Discovery** | `getAuthorizedRecipients` enforces role-based matrix + OR department scoping even without `roleFilter`; Student only messages authorized recipients. | `messaging_rbac.test.ts` (19/19) | **FIXED** |
| **Inbox Filters, Threads & Replies** | `getInbox` supports `filter` (`ALL`, `UNREAD`, `ANNOUNCEMENTS`, `ARCHIVED`); `getMessageDetails` returns `replies` thread. | `messaging_rbac.test.ts` (19/19) | **FIXED** |
| **Department Announcements & Attachment Guard** | Target Department converted to database-backed dropdown (`MessagingCenterPage.tsx`); inline base64 attachments enforce MIME allowlist & decoded size limit (`400` on `text/html`). | `comprehensive_audit_regression.test.ts` | **FIXED** |
| **Real-Time SSE Stream** | `GET /api/v1/messages/stream` accepts JWT via query string strictly for `/stream` (`auth.ts`), delivering live message events. | `comprehensive_audit_regression.test.ts`, `messaging_rbac.test.ts` | **FIXED** |

