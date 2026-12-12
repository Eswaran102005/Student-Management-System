# OTP_EMAIL_DELIVERY_AUDIT.md — Student Registration OTP & Email Audit

Scope: `backend/src/services/otp.service.ts`, `backend/src/services/email.service.ts`, `backend/src/controllers/studentRegistration.controller.ts`, `frontend/src/pages/auth/StudentSelfRegistrationPage.tsx`, `frontend/src/pages/auth/ForgotPasswordPage.tsx`.

---

## 1. Policy Verification Matrix

| Requirement | Implementation Verified | Evidence | Status |
| :--- | :--- | :--- | :---: |
| **6-Digit Cryptographic OTP** | `crypto.randomInt(100000, 1000000).toString()` | `otp.service.ts:83` | **PASS** |
| **30-Second Validity (Student Reg)** | `validityMs = isStudentReg ? 30 * 1000 : 10 * 60 * 1000` | `otp.service.ts:87`, tested in `notifications_security_registration.test.ts` (30s expiry test) | **PASS** |
| **30-Second Resend Cooldown (Separate)** | `cooldownMs = isStudentReg ? 30 * 1000 : 60 * 1000`; frontend syncs `setCooldown(res.data?.data?.expiresInSeconds || 30)` | `otp.service.ts:88`, `StudentSelfRegistrationPage.tsx:167` | **FIXED** |
| **Hashed OTP Storage (No Plaintext DB)** | `hashToken(rawOtp)` (SHA-256) stored in `EmailVerificationOtp.otpHash` | `otp.service.ts:84` | **PASS** |
| **Attempt Limit (Max 5) & Lockout** | Fixed off-by-one (`newAttempts >= record.maxAttempts` expires OTP immediately on 5th wrong guess) | `otp.service.ts`, verified in `notifications_security_registration.test.ts` | **FIXED** |
| **Old OTP Invalidation on Resend** | Purges/expires prior unverified OTPs for same email + purpose before issuing new OTP | `otp.service.ts:62-80` | **PASS** |
| **Single-Use Verification Ticket** | `verifyStudentRegistrationOtp` issues single-use ticket required by `/student/register/submit`; replay rejected | `notifications_security_registration.test.ts` (replay test PASS) | **PASS** |
| **No OTP / Preview Leakage in UI** | Zero OTP returned in responses; `ForgotPasswordPage.tsx` `previewUrl` removed | `ForgotPasswordPage.tsx` | **FIXED** |
| **SMTP Delivery Failure Rollback** | Registration OTP rolled back if SMTP dispatch fails; verified in `notifications_security_registration.test.ts` | `studentRegistration.controller.ts` | **PASS** |
| **Live Production Gmail / SMTP Delivery** | Placeholder Ethereal/demo SMTP rejected in `NODE_ENV=production` (`environment.ts`). Actual live inbox delivery requires valid external `SMTP_*` credentials. | `environment.ts` | **BLOCKED** |

