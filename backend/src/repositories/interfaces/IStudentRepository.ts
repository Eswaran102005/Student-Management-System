export interface StudentQueryFilter {
  programmeId?: string;
  batchId?: string;
  sectionId?: string;
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface IStudentRepository {
  findById(id: string): Promise<any | null>;
  findByRegisterNo(registerNo: string): Promise<any | null>;
  findStudents(filter: StudentQueryFilter): Promise<{ students: any[]; total: number }>;
  countActiveStudents(programmeId: string, batchId: string, sectionId: string): Promise<number>;
  createStudent(data: any): Promise<any>;
  updateStudent(id: string, data: any): Promise<any>;
  getStudent360(id: string): Promise<any | null>;
}

