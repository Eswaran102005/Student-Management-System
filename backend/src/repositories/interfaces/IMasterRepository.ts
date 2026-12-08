export interface IMasterRepository {
  getProgrammes(activeOnly?: boolean): Promise<any[]>;
  getBatchesByProgramme(programmeId: string, activeOnly?: boolean): Promise<any[]>;
  getSectionsByBatch(batchId: string, activeOnly?: boolean): Promise<any[]>;
  getAcademicYears(): Promise<any[]>;
  getActiveSemester(): Promise<any | null>;
  getProformas(): Promise<any[]>;
}

