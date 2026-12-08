# EduAttend – Role-Based Internal Messaging & Announcement Architecture

## 1. Executive Summary

The **Role-Based Internal Messaging & Announcement System** transforms EduAttend from an alert-only notification center into an enterprise-grade institutional communication hub. It enforces strict collegiate Role-Based Access Control (RBAC), department boundaries, real-time push streaming via Server-Sent Events (SSE), secure attachment auditing, and a ceremonial 3D **Envelope Sealing Dispatch Animation**.

---

## 2. Logical Separation of Concerns

To guarantee zero regression of existing academic workflows (attendance alerts, medical leave approvals, low attendance warnings, system security alerts), the platform enforces strict architectural separation between **System Notifications** and **Internal Messages**:

| Dimension | System Notifications (`InAppNotification`) | Role-Based Messages (`InternalMessage`) |
| :--- | :--- | :--- |
| **Origin** | Machine / Event / Workflow / Scheduler | Authenticated Institutional Users |
| **Examples** | Daily low attendance alert, boost-up approval, MFA reset | Student-to-HOD query, Dean circular, Exam notice |
| **Recipient Model** | Single User ID | Multi-Recipient or Filtered Scope Query |
| **Interactivity** | Read / Acknowledge / Action Link | Bi-directional Threaded Replies (if allowed) |
| **Storage Collection** | `in_app_notifications` | `internal_messages`, `message_recipients`, `message_attachments` |
| **Real-time Event** | In-app poll / bell badge | SSE Stream (`new_message`, `announcement`, `message_read`) |

---

## 3. Server-Side RBAC & Communication Matrix

All recipient discovery (`GET /api/v1/messages/authorized-recipients`), message dispatch (`POST /api/v1/messages/send`), and announcement broadcasts (`POST /api/v1/messages/announcements`) are strictly validated against the sender's authenticated scope on the server. Frontend inputs are never trusted.

```mermaid
flowchart TD
    subgraph Roles
        S[Student]
        H[HOD]
        F[Faculty / Staff]
        A[Principal / Admin]
    end

    subgraph Targets
        OwnHOD[Own Department HOD]
        Admins[Principal & Admin]
        OwnDeptStudents[Own Department Students]
        CampusWide[Campus-Wide Community]
    end

    S -->|Permitted| OwnHOD
    S -.->|Blocked 400| Admins
    S -.->|Blocked 400| CampusWide

    H -->|Permitted| Admins
    H -->|Permitted| OwnDeptStudents
    H -.->|Blocked 400| CampusWide

    F -->|Permitted| Admins
    F -->|Permitted| OwnDeptStudents

    A -->|Permitted| CampusWide
    A -->|Permitted| Admins
    A -->|Permitted| OwnDeptStudents
```

### 3.1 Role Permissions Matrix

| Sender Role | Authorized Direct Recipients | Broadcast Announcement Scopes | Reply Permissions |
| :--- | :--- | :--- | :--- |
| **Student** | **Only their own department HOD** (resolved dynamically via `Programme.department`) | ❌ None (Returns 403) | Only in threads where `allowReply: true` and student is participant |
| **HOD** | Admin, Principal, Students of own department, Faculty of own department | Department-wide (`DEPARTMENT`), Class-specific (`CLASS`) | Can reply to student requests and administrative threads |
| **Faculty / Staff** | Admin, Principal, Students within assigned department | Class-specific (`CLASS`), Section-specific (`SECTION`) | Can reply to assigned students and administrative threads |
| **Admin** | Any active user across the institution | Campus-wide (`ALL`), Department (`DEPARTMENT`), Class (`CLASS`) | Full conversational and auditing privileges |
| **Principal** | Any active user across the institution | Campus-wide (`ALL`), Department (`DEPARTMENT`), Class (`CLASS`) | Full conversational and auditing privileges |

---

## 4. Message Categories & Lifecycle

### 4.1 Eleven (11) Institutional Categories
1. `General Message`: Official inquiries, advisories, non-urgent communications.
2. `Academic Information`: Syllabus updates, assignment deadlines, seminar circulars.
3. `Attendance Alert`: Direct deficiency notices and condonation warnings.
4. `Leave / OD Request`: On-Duty (OD) and Medical Leave (ML) formal requests to HOD.
5. `Examination Announcement`: Hall ticket issuance, schedule releases, seating lists.
6. `Fee Reminder`: Tuition and examination fee payment deadlines.
7. `Emergency Alert`: Campus closures, weather emergencies, urgent safety directives.
8. `Complaint / Grievance`: Formal student inquiries submitted to HOD.
9. `Meeting Notice`: Departmental academic review, faculty council meetings.
10. `Administrative Notice`: Policy changes, holiday announcements, campus protocol.
11. `Security Alert`: Session anomalies, suspicious device warnings, access revocation.

### 4.2 Message Lifecycle & Read Receipts
- **`QUEUED`**: Message accepted into the transaction queue.
- **`SENT`**: Database persistence complete, attachments linked.
- **`DELIVERED`**: Recipient records created and SSE push dispatched.
- **`READ`**: Recipient opened the message detail pane; timestamps captured (`readAt`).
- **`ARCHIVED`**: Message moved out of active inbox by recipient.

---

## 5. Real-Time Streaming Architecture (SSE)

Real-time message push is implemented via authenticated **Server-Sent Events (SSE)** at `GET /api/v1/messages/stream`:

- **Handshake**: Browser establishes persistent HTTP connection with `Cache-Control: no-cache` and `Connection: keep-alive`. Authentication is accepted via `Authorization: Bearer <token>` or `?token=<jwt>` query param.
- **Node.js Event Bus**: `messagingEventBus` broadcasts events to user-specific channels (`user:<userId>`).
- **Heartbeat**: 25-second ping frame (`: ping\n\n`) ensures firewalls, Cloudflare, and reverse proxies do not prematurely drop idle connections.
- **Event Types**:
  - `connected`: Handshake confirmation.
  - `new_message`: Pushes sender name, subject, category, priority, and timestamp.
  - `unread_count`: Direct integer update for the top-bar bell and sidebar badge.
  - `message_read`: Dispatched to sender when recipient opens the thread.
  - `announcement`: High-priority circular broadcast.
- **Resilient Fallback**: Frontend `useRealtimeMessages` hook automatically runs a 30-second polling fallback query to ensure badges remain fresh even if SSE connection drops.

---

## 6. Secure Attachment Storage & Access Control

- **Allowed File Types**: PDF, PNG, JPG, JPEG, WEBP, DOC, DOCX, XLS, XLSX, TXT, CSV.
- **File Limit**: Strictly validated to 10 MB per attachment.
- **Storage Strategy**: Files are saved with cryptographically random UUID names (`crypto.randomUUID() + ext`) in `uploads/attachments/` outside web root.
- **Authorized Download Gateway** (`GET /api/v1/messages/attachments/:id/download`):
  - Strictly validates that the requesting user is the **uploader**, **message sender**, **intended recipient**, or an **institutional Admin**.
  - Unauthorized users are immediately rejected with `403 Forbidden`.

---

## 7. Ceremonial Envelope Sealing Animation

The **`EnvelopeSealAnimation`** component provides a physical dispatch aesthetic for formal institutional correspondence:
1. **Stage 1 (Folding)**: 3D paper letter slides into the deep burgundy (`#800021`) envelope body.
2. **Stage 2 (Sealing)**: Envelope top flap folds downward via 3D `rotateX(180deg)` perspective transform.
3. **Stage 3 (Wax Stamp Impact)**: A 24K gold metallic wax seal strikes the closure point with impact ripples, wax droplets, and the institutional "EA" crest.
4. **Stage 4 (Flight Dispatch)**: The sealed envelope takes flight with an upward trajectory (`translateY(-240px)` + `scale(0.35)` + `opacity: 0`).
5. **Stage 5 (Confirmed Badge)**: Transition to an emerald verification checkmark badge confirming institutional dispatch.

