# EduAttend – Role-Based Messaging & Announcement Test Report

**Execution Timestamp**: 2026-11-16T15:22:34Z  
**Framework**: Vitest v2.1.9 + Supertest  
**Test Suite**: `backend/tests/messaging_rbac.test.ts`  
**Result**: **19 PASSED / 0 FAILED (100% Success Rate)**  
**Duration**: 30.38s  

---

## 1. Test Suite Summary Table

| Category | Test Case Description | Target Entity / Role | Result |
| :--- | :--- | :--- | :--- |
| **Student RBAC** | Allows student to send message to own department HOD | Student (CS) ➔ HOD (CS) | **PASSED** (1477ms) |
| **Student RBAC** | Rejects student attempting to message another department HOD | Student (CS) ➔ HOD (Mech) | **PASSED** (343ms) |
| **Student RBAC** | Rejects student attempting to message another student directly | Student (CS) ➔ Student (Mech) | **PASSED** (322ms) |
| **Student RBAC** | Rejects student attempting to broadcast an announcement | Student (CS) ➔ Campus-Wide | **PASSED** (315ms) |
| **HOD RBAC** | Allows HOD to message Admin | HOD (CS) ➔ Admin | **PASSED** (1466ms) |
| **HOD RBAC** | Allows HOD to message students within their own department | HOD (CS) ➔ Student (CS) | **PASSED** (1394ms) |
| **HOD RBAC** | Rejects HOD attempting to message students of different department | HOD (CS) ➔ Student (Mech) | **PASSED** (459ms) |
| **HOD RBAC** | Allows HOD to broadcast department-level announcement | HOD (CS) ➔ Department Scope | **PASSED** (932ms) |
| **HOD RBAC** | Rejects HOD attempting to broadcast campus-wide announcement | HOD (CS) ➔ ALL Scope | **PASSED** (328ms) |
| **Faculty RBAC** | Allows Faculty to message Admin and department students | Faculty (CS) ➔ Student (CS) | **PASSED** (1599ms) |
| **Faculty RBAC** | Allows Faculty to broadcast class-specific announcement | Faculty (CS) ➔ CLASS Scope | **PASSED** (994ms) |
| **Admin & Principal** | Allows Principal to broadcast campus-wide announcement | Principal ➔ ALL Scope | **PASSED** (1204ms) |
| **Admin & Principal** | Allows Admin to message any authorized role | Admin ➔ Student (Mech) | **PASSED** (1440ms) |
| **Thread & Reply** | Allows conversation recipient (HOD) to reply to student message | HOD (CS) ➔ Reply to Thread | **PASSED** (1463ms) |
| **Thread & Reply** | Rejects non-participant user attempting to reply to conversation | Student (Mech) ➔ Thread | **PASSED** (573ms) |
| **Read Tracking** | Tracks read status and updates unread counts | HOD (CS) ➔ Inbox Toggle | **PASSED** (1220ms) |
| **Attachments** | Stores base64 attachment with message and generates attachment record | Student (CS) ➔ PDF Upload | **PASSED** (1301ms) |
| **Attachments** | Allows sender and recipient to download the attachment | HOD (CS) ➔ Gateway Download | **PASSED** (301ms) |
| **Attachments** | Rejects unauthorized users attempting to download attachment (403) | Student (Mech) ➔ Download | **PASSED** (352ms) |

---

## 2. Key Security Verification Takeaways

1. **Student Department Isolation**: Students can never query, discover, or dispatch messages to any arbitrary staff member or students of other departments. They are strictly locked to their own department HOD (`resolveUserScope`).
2. **HOD Boundary Protection**: HODs cannot message students outside their department. Attempts return `400 Bad Request` with an explanatory message.
3. **Broadcast Privileges**: Only `Super Admin`, `Admin`, and `Principal` have permission to broadcast across the entire institution (`targetScope: 'ALL'`). HODs are confined to `DEPARTMENT` and Faculty to `CLASS`/`SECTION`.
4. **Conversation Thread Privacy**: A third party who is neither the original sender nor an intended recipient cannot inject replies into existing conversation threads (enforced with `403 Forbidden`).
5. **Attachment Access Gateway**: File paths are not directly exposed as static assets. The gateway endpoint `GET /api/v1/messages/attachments/:id/download` verifies session ownership before streaming bytes. Unauthorized attempts result in `403 Forbidden`.

