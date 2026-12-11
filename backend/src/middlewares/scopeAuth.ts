import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma';

export interface UserScope {
  isGlobal: boolean;
  roleName: string;
  department?: string | null;
  assignedSectionIds?: string[];
  studentId?: string | null;
  parentEmail?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      userScope?: UserScope;
    }
  }
}

/**
 * Resolves the institutional resource scope for the current authenticated user.
 * Supports Super Admin, Principal, Management, HOD, Faculty, Class Advisor,
 * Exam Cell, Accountant, Student, and Parent.
 */
export async function resolveUserScope(req: Request, res: Response, next: NextFunction) {
  const user = req.user;
  if (!user) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const role = user.roleName;

  // 1. Institutional Leadership: Unrestricted Global Scope
  if (['Super Admin', 'Admin', 'Principal', 'Management'].includes(role)) {
    req.userScope = {
      isGlobal: true,
      roleName: role,
    };
    return next();
  }

  // 2. Student Scope: Restricted strictly to the student's own registration record
  if (role === 'Student') {
    const normalizedEmail = user.email.toLowerCase().trim();
    const student = await prisma.student.findFirst({
      where: {
        OR: [
          { parentEmail: normalizedEmail },
          { applicationId: normalizedEmail },
          { applicationId: user.email },
          { registerNo: normalizedEmail.split('@')[0].toUpperCase() },
          { contactNo: user.email },
        ],
      },
    });

    req.userScope = {
      isGlobal: false,
      roleName: role,
      studentId: student ? student.id : null,
      department: student?.courseName || null,
    };
    return next();
  }

  // 3. Parent Scope: Restricted strictly to the parent's registered children
  if (role === 'Parent') {
    req.userScope = {
      isGlobal: false,
      roleName: role,
      parentEmail: user.email.toLowerCase(),
    };
    return next();
  }

  // 4. Academic Staff / Faculty / HOD Scope
  const userRecord = await prisma.user.findUnique({
    where: { id: user.id },
    select: { department: true },
  });

  req.userScope = {
    isGlobal: false,
    roleName: role,
    department: userRecord?.department || null,
  };

  next();
}

/**
 * Middleware ensuring horizontal privilege escalation is prevented on student-scoped endpoints.
 * When a studentId is in req.params or req.body or req.query:
 * - Admin / Principal / Faculty have academic access
 * - Student can ONLY access their own studentId
 * - Parent can ONLY access students with matching parentEmail
 */
export async function enforceStudentOwnership(req: Request, res: Response, next: NextFunction) {
  const user = req.user;
  const userScope = req.userScope;

  if (!user || !userScope) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  // Superusers bypass ownership checks
  if (userScope.isGlobal || ['Staff', 'Faculty', 'Class Advisor', 'HOD', 'Exam Cell', 'Accountant'].includes(userScope.roleName)) {
    return next();
  }

  const requestedStudentId = req.params.studentId || req.params.id || req.body?.studentId || (req.query?.studentId as string);

  if (userScope.roleName === 'Student') {
    if (!userScope.studentId || (requestedStudentId && userScope.studentId !== requestedStudentId)) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: You may only access your own student academic records.',
      });
    }
  }

  if (userScope.roleName === 'Parent') {
    if (requestedStudentId) {
      const student = await prisma.student.findUnique({
        where: { id: requestedStudentId },
      });
      if (!student || student.parentEmail?.toLowerCase() !== userScope.parentEmail) {
        return res.status(403).json({
          success: false,
          message: 'Access Denied: You may only access academic records of your registered children.',
        });
      }
    }
  }

  next();
}

/**
 * Middleware preventing cross-department tampering for Department-Scoped roles (HOD).
 */
export async function enforceDepartmentScope(req: Request, res: Response, next: NextFunction) {
  const userScope = req.userScope;
  if (!userScope || userScope.isGlobal) {
    return next();
  }

  if (userScope.roleName === 'HOD' && userScope.department) {
    const programmeId = req.params.programmeId || req.body?.programmeId || (req.query?.programmeId as string);
    if (programmeId) {
      const programme = await prisma.programme.findUnique({
        where: { id: programmeId },
      });
      if (programme && programme.department && programme.department !== userScope.department) {
        return res.status(403).json({
          success: false,
          message: `Access Denied: HOD of ${userScope.department} cannot manage programmes belonging to ${programme.department}.`,
        });
      }
    }
  }

  next();
}

