import { Router } from 'express';
import {
  listModules,
  createModule,
  updateModule,
  listRoles,
  createRole,
  getRolePermissions,
  updateRolePermissions,
  listUsers,
  createUser,
  updateUser,
} from '../controllers/rbac.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

// Protect all RBAC routes with authentication
router.use(authenticateToken);

// Modules
router.get('/modules', requirePermission('USER_RIGHTS', 'view'), listModules);
router.post('/modules', requirePermission('USER_RIGHTS', 'create'), createModule);
router.put('/modules/:id', requirePermission('USER_RIGHTS', 'edit'), updateModule);

// Roles
router.get('/roles', requirePermission('USER_RIGHTS', 'view'), listRoles);
router.post('/roles', requirePermission('USER_RIGHTS', 'create'), createRole);

// Permissions
router.get('/permissions/:roleId', requirePermission('USER_RIGHTS', 'view'), getRolePermissions);
router.put('/permissions/:roleId', requirePermission('USER_RIGHTS', 'edit'), updateRolePermissions);

// Users
router.get('/users', requirePermission('USER_RIGHTS', 'view'), listUsers);
router.post('/users', requirePermission('USER_RIGHTS', 'create'), createUser);
router.put('/users/:id', requirePermission('USER_RIGHTS', 'edit'), updateUser);

export default router;
