export enum RoleEnum {
  SUPER_ADMIN = 'Super Admin',
  ADMIN = 'Admin',
  PRINCIPAL = 'Principal',
  MANAGEMENT = 'Management',
  HOD = 'HOD',
  STAFF = 'Staff',
  FACULTY = 'Faculty',
  CLASS_ADVISOR = 'Class Advisor',
  EXAM_CELL = 'Exam Cell',
  ACCOUNTANT = 'Accountant',
  STUDENT = 'Student',
  PARENT = 'Parent'
}

export enum AttendanceStatusEnum {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT'
}

export enum MLODTypeEnum {
  ML = 'ML',
  OD = 'OD'
}

export enum SessionTypeEnum {
  FULL = 'FULL',
  FN = 'FN',
  AN = 'AN'
}

export enum BoostUpStatusEnum {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  CANCELLED = 'CANCELLED'
}

export enum StudentStatusEnum {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  LONG_ABSENT = 'LONG_ABSENT',
  DISCONTINUED = 'DISCONTINUED'
}

export interface UserDTO {
  id: string;
  email: string;
  fullName: string;
  role: string;
  roleId: string;
  contactNo?: string;
  status: string;
  twoFactorEnabled?: boolean;
}

export interface PermissionDTO {
  moduleCode: string;
  moduleName: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  canApprove: boolean;
  otherRights?: string;
}

export interface CascadingFilterOption {
  id: string;
  name: string;
  code?: string;
}

export interface HourCardItem {
  hourNumber: number;
  name: string;
  startTime: string;
  endTime: string;
  sessionType: SessionTypeEnum;
  isMarked: boolean;
  markedAt?: string;
  markedBy?: string;
  presentCount?: number;
  absentCount?: number;
  totalStudents?: number;
  isLocked?: boolean;
}

export interface StudentAttendanceRow {
  studentId: string;
  registerNo: string;
  fullName: string;
  status: StudentStatusEnum;
  attendanceStatus: AttendanceStatusEnum;
  isMLOD?: boolean;
  mlodType?: MLODTypeEnum;
}

export interface DayOrderInfo {
  date: string;
  dayOrder: number | null;
  isWorkingDay: boolean;
  reason?: string;
  semesterId?: string;
  semesterName?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}
