export interface AttendanceFilter {
  programmeId: string;
  batchId: string;
  sectionId: string;
  date: Date;
  hour?: number;
}

export interface StudentAttendanceInput {
  studentId: string;
  status: 'PRESENT' | 'ABSENT';
}

export interface SaveAttendanceData {
  programmeId: string;
  batchId: string;
  sectionId: string;
  date: Date;
  hour: number;
  dayOrder?: number;
  markedById: string;
  reason?: string;
  attendance: StudentAttendanceInput[];
}

export interface IAttendanceRepository {
  findHeaderWithDetails(filter: AttendanceFilter): Promise<any | null>;
  findHeadersInRange(
    programmeId: string,
    batchId: string,
    sectionId: string,
    startDate: Date,
    endDate: Date
  ): Promise<any[]>;
  saveOrUpdateAttendance(data: SaveAttendanceData): Promise<{
    header: any;
    isUpdate: boolean;
    createdCount: number;
    updatedCount: number;
    auditCount: number;
  }>;
  lockAttendanceSession(headerId: string): Promise<any>;
  getAuditHistory(headerId: string): Promise<any[]>;
}

