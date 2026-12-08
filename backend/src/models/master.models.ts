import mongoose, { Schema, Document, Types } from 'mongoose';

// ----------------------------------------------------
// 5. AcademicYear Model
// ----------------------------------------------------
export interface IAcademicYear extends Document {
  name: string; // e.g. 2024-2025
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const AcademicYearSchema = new Schema<IAcademicYear>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'academicYears' }
);

export const AcademicYear = mongoose.models.AcademicYear || mongoose.model<IAcademicYear>('AcademicYear', AcademicYearSchema);

// ----------------------------------------------------
// 6. Course Model (Institution Course / Degree)
// ----------------------------------------------------
export interface ICourse extends Document {
  code: string; // e.g. BCA, BSC, BE
  name: string;
  department?: string;
  durationYears: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const CourseSchema = new Schema<ICourse>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    department: { type: String, trim: true },
    durationYears: { type: Number, default: 3 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'courses' }
);

export const Course = mongoose.models.Course || mongoose.model<ICourse>('Course', CourseSchema);

// ----------------------------------------------------
// 7. Programme Model
// ----------------------------------------------------
export interface IProgramme extends Document {
  code: string;
  name: string;
  courseId?: Types.ObjectId;
  department?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const ProgrammeSchema = new Schema<IProgramme>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course' },
    department: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'programmes' }
);

export const Programme = mongoose.models.Programme || mongoose.model<IProgramme>('Programme', ProgrammeSchema);

// ----------------------------------------------------
// 8. Batch Model
// ----------------------------------------------------
export interface IBatch extends Document {
  name: string; // e.g. 2024-2027
  programmeId: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const BatchSchema = new Schema<IBatch>(
  {
    name: { type: String, required: true, trim: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'batches' }
);

BatchSchema.index({ programmeId: 1, name: 1 }, { unique: true });

export const Batch = mongoose.models.Batch || mongoose.model<IBatch>('Batch', BatchSchema);

// ----------------------------------------------------
// 9. Semester Model
// ----------------------------------------------------
export interface ISemester extends Document {
  academicYearId: Types.ObjectId;
  semesterNumber: number; // 1..8
  name: string; // e.g. Semester 1
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const SemesterSchema = new Schema<ISemester>(
  {
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    semesterNumber: { type: Number, required: true, min: 1, max: 12 },
    name: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'semesters' }
);

SemesterSchema.index({ academicYearId: 1, semesterNumber: 1 }, { unique: true });

export const Semester = mongoose.models.Semester || mongoose.model<ISemester>('Semester', SemesterSchema);

// ----------------------------------------------------
// 10. Section Model
// ----------------------------------------------------
export interface ISection extends Document {
  batchId: Types.ObjectId;
  name: string; // e.g. A, B, C
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const SectionSchema = new Schema<ISection>(
  {
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    name: { type: String, required: true, uppercase: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'sections' }
);

SectionSchema.index({ batchId: 1, name: 1 }, { unique: true });

export const Section = mongoose.models.Section || mongoose.model<ISection>('Section', SectionSchema);

// ----------------------------------------------------
// 11. Student Model
// ----------------------------------------------------
export interface IStudent extends Document {
  applicationId: string;
  registerNo: string;
  fullName: string;
  gender?: string;
  contactNo: string;
  parentEmail?: string;
  parentContactNo?: string;
  institutionName: string;
  courseName: string;
  schoolLastStudied?: string;
  photoUrl?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LONG_ABSENT' | 'DISCONTINUED';
  programmeId: Types.ObjectId;
  batchId: Types.ObjectId;
  sectionId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const StudentSchema = new Schema<IStudent>(
  {
    applicationId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    registerNo: { type: String, required: true, unique: true, uppercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    gender: { type: String, default: 'Male' },
    contactNo: { type: String, required: true, trim: true },
    parentEmail: { type: String, lowercase: true, trim: true },
    parentContactNo: { type: String, trim: true },
    institutionName: { type: String, default: 'Apex Institute of Technology & Science' },
    courseName: { type: String, required: true, trim: true },
    schoolLastStudied: { type: String, trim: true },
    photoUrl: { type: String },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'LONG_ABSENT', 'DISCONTINUED'],
      default: 'ACTIVE',
    },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
  },
  { timestamps: true, collection: 'students' }
);

StudentSchema.index({ registerNo: 1 }, { unique: true });
StudentSchema.index({ applicationId: 1 }, { unique: true });
StudentSchema.index({ programmeId: 1, batchId: 1, sectionId: 1 });
StudentSchema.index({ status: 1 });

export const Student = mongoose.models.Student || mongoose.model<IStudent>('Student', StudentSchema);

