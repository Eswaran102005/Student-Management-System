import { AttendanceRepository } from './prisma/AttendanceRepository';
import { StudentRepository } from './prisma/StudentRepository';
import { MasterRepository } from './prisma/MasterRepository';

export const attendanceRepository = new AttendanceRepository();
export const studentRepository = new StudentRepository();
export const masterRepository = new MasterRepository();

export * from './interfaces/IAttendanceRepository';
export * from './interfaces/IStudentRepository';
export * from './interfaces/IMasterRepository';

