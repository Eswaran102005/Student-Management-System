import { Router } from 'express';
import {
  sendStudentRegistrationOtp,
  verifyStudentRegistrationOtp,
  submitStudentRegistration,
} from '../controllers/studentRegistration.controller';
import {
  validateInvitationToken,
  sendInvitationOtp,
  verifyInvitationOtp,
  setupInvitationMfa,
  completeStaffProfileAndActivate,
} from '../controllers/staffInvitation.controller';
import {
  listUserSessions,
  revokeUserSession,
  revokeAllOtherSessions,
} from '../controllers/session.controller';
import { authenticateToken } from '../middlewares/auth';
import { authLimiter } from '../middlewares/security';

const router = Router();

// ----------------------------------------------------
// 1. PUBLIC STUDENT SELF-REGISTRATION WORKFLOW
// ----------------------------------------------------
router.post('/student/register/send-otp', authLimiter, sendStudentRegistrationOtp);
router.post('/student/register/verify-otp', authLimiter, verifyStudentRegistrationOtp);
router.post('/student/register/submit', submitStudentRegistration);

// ----------------------------------------------------
// 2. PUBLIC STAFF INVITATION ACCEPTANCE WORKFLOW
// ----------------------------------------------------
router.get('/invitation/validate', validateInvitationToken);
router.post('/invitation/send-otp', authLimiter, sendInvitationOtp);
router.post('/invitation/verify-otp', authLimiter, verifyInvitationOtp);
router.post('/invitation/mfa-setup', authLimiter, setupInvitationMfa);
router.post('/invitation/complete-profile', completeStaffProfileAndActivate);

// ----------------------------------------------------
// 3. AUTHENTICATED USER SESSION MANAGEMENT
// ----------------------------------------------------
router.get('/sessions', authenticateToken, listUserSessions);
router.delete('/sessions/other', authenticateToken, revokeAllOtherSessions);
router.delete('/sessions/:id', authenticateToken, revokeUserSession);

export default router;

