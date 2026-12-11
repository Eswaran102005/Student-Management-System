import { Router } from 'express';
import {
  login,
  verifyMfaLogin,
  forgotPassword,
  resetPassword,
  changePassword,
  me,
  refreshToken,
  logout,
  setupMfa,
  verifyAndEnableMfa,
  disableMfa,
} from '../controllers/auth.controller';
import { authenticateToken } from '../middlewares/auth';
import { authLimiter } from '../middlewares/security';

const router = Router();

// Distributed rate-limited authentication routes
router.post('/login', authLimiter, login);
router.post('/mfa/verify-login', authLimiter, verifyMfaLogin);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.post('/refresh', authLimiter, refreshToken);
router.post('/logout', logout);

// Protected authenticated routes
router.post('/change-password', authenticateToken, changePassword);
router.get('/me', authenticateToken, me);
router.post('/mfa/setup', authenticateToken, setupMfa);
router.post('/mfa/verify', authenticateToken, verifyAndEnableMfa);
router.post('/mfa/disable', authenticateToken, disableMfa);

export default router;
