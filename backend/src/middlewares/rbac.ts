import { Request, Response, NextFunction } from 'express';

export type RbacAction = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve';

// Hierarchy order for role checking (higher index = higher privilege)
export const ROLE_HIERARCHY: Record<string, number> = {
  Student: 10,
  Parent: 10,
  Accountant: 20,
  'Exam Cell': 25,
  Staff: 30,
  Faculty: 30,
  'Class Advisor': 35,
  HOD: 40,
  Management: 50,
  Principal: 55,
  Admin: 100,
  'Super Admin': 100,
};

/**
 * Checks if a role has at least the required hierarchy level
 */
export function hasMinimumRole(userRole: string, minimumRole: string): boolean {
  const userRank = ROLE_HIERARCHY[userRole] || 0;
  const minRank = ROLE_HIERARCHY[minimumRole] || 0;
  return userRank >= minRank;
}

export function requirePermission(moduleCode: string, action: RbacAction = 'view') {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: User not authenticated',
      });
    }

    // Super Admin and Admin have unrestricted superuser access
    if (user.roleName === 'Admin' || user.roleName === 'Super Admin') {
      return next();
    }

    const modPerm = user.permissions[moduleCode];
    if (!modPerm) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: No permissions for module ${moduleCode}`,
      });
    }

    let hasRight = false;
    switch (action) {
      case 'view':
        hasRight = modPerm.canView;
        break;
      case 'create':
        hasRight = modPerm.canCreate;
        break;
      case 'edit':
        hasRight = modPerm.canEdit;
        break;
      case 'delete':
        hasRight = modPerm.canDelete;
        break;
      case 'export':
        hasRight = modPerm.canExport;
        break;
      case 'approve':
        hasRight = modPerm.canApprove;
        break;
    }

    if (!hasRight) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Insufficient rights to ${action} in ${moduleCode}`,
      });
    }

    next();
  };
}

/**
 * Require one of the specified roles
 */
export function requireRoles(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    if (user.roleName === 'Admin' || user.roleName === 'Super Admin') {
      return next();
    }

    if (!allowedRoles.includes(user.roleName)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Role '${user.roleName}' does not have access to this resource.`,
      });
    }

    next();
  };
}
