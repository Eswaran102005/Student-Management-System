// ----------------------------------------------------
// Export all 26 Mongoose Models for MongoDB Atlas
// ----------------------------------------------------

// 1-4: Auth & RBAC
export { User, Role, Module, Permission } from './auth.models';
export type { IUser, IRole, IModule, IPermission } from './auth.models';

// 5-11: Masters & Students
export {
  AcademicYear,
  Course,
  Programme,
  Batch,
  Semester,
  Section,
  Student,
} from './master.models';
export type {
  IAcademicYear,
  ICourse,
  IProgramme,
  IBatch,
  ISemester,
  ISection,
  IStudent,
} from './master.models';

// 12-20: Calendar Module
export {
  Holiday,
  CalendarLevel,
  HolidayMapping,
  CalendarMapping,
  HourMapping,
  Activity,
  SubActivity,
  NonWorkingDay,
  DayOrder,
} from './calendar.models';
export type {
  IHoliday,
  ICalendarLevel,
  IHolidayMapping,
  ICalendarMapping,
  IHourMapping,
  IActivity,
  ISubActivity,
  INonWorkingDay,
  IDayOrder,
} from './calendar.models';

// 21-26: Attendance, Leaves & Workflows
export {
  Attendance,
  MlOdRecord,
  LongAbsentRecord,
  BoostupRequest,
  Notification,
  AuditLog,
} from './attendance.models';
export type {
  IAttendance,
  IAttendanceDetail,
  IMlOdRecord,
  ILongAbsentRecord,
  IBoostupRequest,
  INotification,
  IAuditLog,
} from './attendance.models';

