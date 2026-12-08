import mongoose, { Schema, Document, Types } from 'mongoose';

// ----------------------------------------------------
// 1. Role Model
// ----------------------------------------------------
export interface IRole extends Document {
  name: string;
  description?: string;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const RoleSchema = new Schema<IRole>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, trim: true },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'roles' }
);

export const Role = mongoose.models.Role || mongoose.model<IRole>('Role', RoleSchema);

// ----------------------------------------------------
// 2. Module Model
// ----------------------------------------------------
export interface IModule extends Document {
  name: string;
  code: string;
  menuOrder: number;
  icon?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const ModuleSchema = new Schema<IModule>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    menuOrder: { type: Number, default: 0 },
    icon: { type: String, default: 'LayoutDashboard' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'modules' }
);

export const Module = mongoose.models.Module || mongoose.model<IModule>('Module', ModuleSchema);

// ----------------------------------------------------
// 3. Permission Model
// ----------------------------------------------------
export interface IPermission extends Document {
  roleId: Types.ObjectId;
  moduleId: Types.ObjectId;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  canApprove: boolean;
  otherRights?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const PermissionSchema = new Schema<IPermission>(
  {
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    moduleId: { type: Schema.Types.ObjectId, ref: 'Module', required: true },
    canView: { type: Boolean, default: false },
    canCreate: { type: Boolean, default: false },
    canEdit: { type: Boolean, default: false },
    canDelete: { type: Boolean, default: false },
    canExport: { type: Boolean, default: false },
    canApprove: { type: Boolean, default: false },
    otherRights: { type: String, default: '' },
  },
  { timestamps: true, collection: 'permissions' }
);

PermissionSchema.index({ roleId: 1, moduleId: 1 }, { unique: true });

export const Permission = mongoose.models.Permission || mongoose.model<IPermission>('Permission', PermissionSchema);

// ----------------------------------------------------
// 4. User Model
// ----------------------------------------------------
export interface IUser extends Document {
  email: string;
  passwordHash: string;
  fullName: string;
  contactNo?: string;
  roleId: Types.ObjectId;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true, trim: true },
    contactNo: { type: String, trim: true },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: { type: String },
  },
  { timestamps: true, collection: 'users' }
);

UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ roleId: 1 });

export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

