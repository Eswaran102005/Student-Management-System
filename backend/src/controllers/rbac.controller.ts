import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { hashPassword } from '../utils/password';
import { invalidateCache } from '../config/redis';

// ---------------------------------------------
// MODULES
// ---------------------------------------------
const moduleSchema = z.object({
  name: z.string().min(1, 'Module name is required'),
  code: z.string().min(1, 'Module code is required').toUpperCase(),
  menuOrder: z.number().int().default(0),
  icon: z.string().optional(),
  isActive: z.boolean().default(true),
});

export async function listModules(req: Request, res: Response, next: NextFunction) {
  try {
    const modules = await prisma.module.findMany({
      orderBy: { menuOrder: 'asc' },
    });
    return res.json({ success: true, data: modules });
  } catch (err) {
    next(err);
  }
}

export async function createModule(req: Request, res: Response, next: NextFunction) {
  try {
    const data = moduleSchema.parse(req.body);
    const existing = await prisma.module.findUnique({ where: { code: data.code } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Module code already exists' });
    }

    const mod = await prisma.module.create({ data });

    // Also automatically create default permission records for existing roles
    const roles = await prisma.role.findMany();
    for (const role of roles) {
      await prisma.permission.create({
        data: {
          roleId: role.id,
          moduleId: mod.id,
          canView: role.name === 'Admin',
          canCreate: role.name === 'Admin',
          canEdit: role.name === 'Admin',
          canDelete: role.name === 'Admin',
          canExport: role.name === 'Admin',
          canApprove: role.name === 'Admin',
        },
      });
    }

    return res.status(201).json({ success: true, message: 'Module created successfully', data: mod });
  } catch (err) {
    next(err);
  }
}

export async function updateModule(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, menuOrder, icon, isActive } = req.body;
    const mod = await prisma.module.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(menuOrder !== undefined && { menuOrder: Number(menuOrder) }),
        ...(icon !== undefined && { icon }),
        ...(isActive !== undefined && { isActive }),
      },
    });
    return res.json({ success: true, message: 'Module updated successfully', data: mod });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------
// ROLES
// ---------------------------------------------
const roleSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  description: z.string().optional(),
});

export async function listRoles(req: Request, res: Response, next: NextFunction) {
  try {
    const roles = await prisma.role.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return res.json({ success: true, data: roles });
  } catch (err) {
    next(err);
  }
}

export async function createRole(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, description } = roleSchema.parse(req.body);
    const existing = await prisma.role.findUnique({ where: { name } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Role with this name already exists' });
    }

    const role = await prisma.role.create({
      data: { name, description },
    });

    // Populate default permissions for all modules
    const modules = await prisma.module.findMany();
    for (const m of modules) {
      await prisma.permission.create({
        data: {
          roleId: role.id,
          moduleId: m.id,
          canView: false,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canExport: false,
          canApprove: false,
        },
      });
    }

    return res.status(201).json({ success: true, message: 'Role created successfully', data: role });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------
// PERMISSIONS MATRIX
// ---------------------------------------------
export async function getRolePermissions(req: Request, res: Response, next: NextFunction) {
  try {
    const { roleId } = req.params;
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: { module: true },
          orderBy: { module: { menuOrder: 'asc' } },
        },
      },
    });

    if (!role) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }

    return res.json({ success: true, data: role });
  } catch (err) {
    next(err);
  }
}

const updatePermissionsSchema = z.object({
  permissions: z.array(
    z.object({
      moduleId: z.string(),
      canView: z.boolean(),
      canCreate: z.boolean(),
      canEdit: z.boolean(),
      canDelete: z.boolean(),
      canExport: z.boolean(),
      canApprove: z.boolean(),
      otherRights: z.string().nullable().optional(),
    })
  ),
});

export async function updateRolePermissions(req: Request, res: Response, next: NextFunction) {
  try {
    const { roleId } = req.params;
    const { permissions } = updatePermissionsSchema.parse(req.body);

    for (const p of permissions) {
      await prisma.permission.upsert({
        where: {
          roleId_moduleId: {
            roleId,
            moduleId: p.moduleId,
          },
        },
        update: {
          canView: p.canView,
          canCreate: p.canCreate,
          canEdit: p.canEdit,
          canDelete: p.canDelete,
          canExport: p.canExport,
          canApprove: p.canApprove,
          otherRights: p.otherRights,
        },
        create: {
          roleId,
          moduleId: p.moduleId,
          canView: p.canView,
          canCreate: p.canCreate,
          canEdit: p.canEdit,
          canDelete: p.canDelete,
          canExport: p.canExport,
          canApprove: p.canApprove,
          otherRights: p.otherRights,
        },
      });
    }

    // Invalidate permission cache for all users holding this role
    const roleUsers = await prisma.user.findMany({
      where: { roleId },
      select: { id: true },
    });
    await Promise.all(roleUsers.map((u) => invalidateCache(`user:perm:${u.id}`)));

    return res.json({ success: true, message: 'Role permissions updated successfully' });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------
// USERS MANAGEMENT
// ---------------------------------------------
const createUserSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  email: z.string().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  roleId: z.string().min(1, 'Role is required'),
  contactNo: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).default('ACTIVE'),
});

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const { search, roleId, status, page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = {};
    if (search) {
      where.OR = [
        { fullName: { contains: String(search) } },
        { email: { contains: String(search) } },
      ];
    }
    if (roleId) where.roleId = String(roleId);
    if (status) where.status = String(status);

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          fullName: true,
          contactNo: true,
          status: true,
          roleId: true,
          role: { select: { id: true, name: true } },
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: Number(limit),
      }),
    ]);

    return res.json({
      success: true,
      data: {
        users,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req: Request, res: Response, next: NextFunction) {
  try {
    const callerRole = (req as any).user?.roleName;
    const { fullName, email, password, roleId, contactNo, status } = createUserSchema.parse(req.body);

    const targetRole = await prisma.role.findUnique({ where: { id: roleId } });
    if (!targetRole) {
      return res.status(400).json({ success: false, message: 'Selected role does not exist' });
    }
    if (['Super Admin', 'Admin'].includes(targetRole.name) && callerRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Only Super Administrators can create ${targetRole.name} accounts.`,
      });
    }

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'User with this email already exists' });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        fullName,
        email: email.toLowerCase(),
        passwordHash,
        roleId,
        contactNo,
        status,
      },
      include: { role: true },
    });

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role.name,
        status: user.status,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const callerId = (req as any).user?.id;
    const callerRole = (req as any).user?.roleName;
    const { fullName, contactNo, roleId, status, password } = req.body;

    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (targetUser.role?.name === 'Super Admin' && callerRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Administrators can modify Super Admin accounts.',
      });
    }

    const data: any = {};
    if (fullName) data.fullName = fullName;
    if (contactNo !== undefined) data.contactNo = contactNo;

    if (roleId && roleId !== targetUser.roleId) {
      if (id === callerId) {
        return res.status(400).json({ success: false, message: 'You cannot change your own role.' });
      }
      const newRole = await prisma.role.findUnique({ where: { id: roleId } });
      if (!newRole) {
        return res.status(400).json({ success: false, message: 'Invalid role selected.' });
      }
      if (['Super Admin', 'Admin'].includes(newRole.name) && callerRole !== 'Super Admin') {
        return res.status(403).json({
          success: false,
          message: `Forbidden: Only Super Administrators can assign the ${newRole.name} role.`,
        });
      }
      data.roleId = roleId;
    }

    if (status) {
      if (id === callerId && status !== 'ACTIVE') {
        return res.status(400).json({ success: false, message: 'You cannot deactivate your own account.' });
      }
      data.status = status;
    }

    if (password) {
      if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters with an uppercase letter and a number.',
        });
      }
      data.passwordHash = await hashPassword(password);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      include: { role: true },
    });

    await invalidateCache(`user:perm:${id}`);
    if ((status && status !== 'ACTIVE') || data.passwordHash || data.roleId) {
      await prisma.userSession.deleteMany({ where: { userId: id } });
    }

    return res.json({
      success: true,
      message: 'User updated successfully',
      data: {
        id: updated.id,
        fullName: updated.fullName,
        email: updated.email,
        role: updated.role.name,
        status: updated.status,
      },
    });
  } catch (err) {
    next(err);
  }
}
