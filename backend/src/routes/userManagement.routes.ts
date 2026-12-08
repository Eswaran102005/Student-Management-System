import { Router } from 'express';
import {
  listUsers,
  createUserOrInvite,
  updateUserStatus,
  updateUserDetails,
  resendInvitation,
  adminResetPassword,
  deleteOrDeactivateUser,
} from '../controllers/userManagement.controller';
import { authenticateToken } from '../middlewares/auth';
import { requireRoles } from '../middlewares/rbac';

const router = Router();

// Strict RBAC: All endpoints require authentication and Super Admin, Admin, or Principal role
router.use(authenticateToken);
router.use(requireRoles('Principal', 'Admin', 'Super Admin'));

// User listing with filters & pagination
router.get('/', listUsers);

// Role-specific invitation / creation (HOD, Faculty, Staff, Student)
router.post('/invite', createUserOrInvite);

// Account status management (ACTIVE, SUSPENDED, DEACTIVATED)
router.patch('/:id/status', updateUserStatus);

// Personal and assignment details update
router.patch('/:id', updateUserDetails);

// Resend invitation token
router.post('/:id/resend-invitation', resendInvitation);

// Admin-initiated password reset
router.post('/:id/reset-password', adminResetPassword);

// Safe deactivation / delete integrity guard
router.delete('/:id', deleteOrDeactivateUser);

export default router;

