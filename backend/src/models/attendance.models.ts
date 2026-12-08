import mongoose, { Schema, Document, Types } from 'mongoose';

// ----------------------------------------------------
// 21. Attendance Model (Header + Student Detail Entries)
// ----------------------------------------------------
export interface IAttendanceDetail {
  studentId: Types.ObjectId;
  status: 'PRESENT' | 'ABSENT';
  remarks?: string;
}

export interface IAttendance extends Document {
  programmeId: Types.ObjectId;
  batchId: Types.ObjectId;
  sectionId: Types.ObjectId;
  date: Date;
  hour: number; // 1..8
  dayOrder: number; // 1..6
  markedById: Types.ObjectId;
  status: 'SUBMITTED' | 'LOCKED' | 'AMENDED';
  details: IAttendanceDetail[];
  createdAt: Date;
  updatedAt: Date;
}

export const AttendanceDetailSchema = new Schema<IAttendanceDetail>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    status: { type: String, enum: ['PRESENT', 'ABSENT'], required: true },
    remarks: { type: String, trim: true },
  },
  { _id: true }
);

export const AttendanceSchema = new Schema<IAttendance>(
  {
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    date: { type: Date, required: true },
    hour: { type: Number, required: true, min: 1, max: 12 },
    dayOrder: { type: Number, default: 1 },
    markedById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['SUBMITTED', 'LOCKED', 'AMENDED'], default: 'SUBMITTED' },
    details: [AttendanceDetailSchema],
  },
  { timestamps: true, collection: 'attendance' }
);

// Compound unique index to prevent duplicate attendance marking
AttendanceSchema.index(
  { programmeId: 1, batchId: 1, sectionId: 1, date: 1, hour: 1 },
  { unique: true }
);
AttendanceSchema.index({ date: 1 });
AttendanceSchema.index({ 'details.studentId': 1 });

export const Attendance = mongoose.models.Attendance || mongoose.model<IAttendance>('Attendance', AttendanceSchema);

// ----------------------------------------------------
// 22. MlOdRecord Model
// ----------------------------------------------------
export interface IMlOdRecord extends Document {
  studentId: Types.ObjectId;
  type: 'ML' | 'OD';
  fromDate: Date;
  toDate: Date;
  noOfDays: number;
  session: 'FULL' | 'FN' | 'AN';
  reason?: string;
  documentUrl?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approvedById?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const MlOdRecordSchema = new Schema<IMlOdRecord>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    type: { type: String, enum: ['ML', 'OD'], required: true },
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    noOfDays: { type: Number, required: true },
    session: { type: String, enum: ['FULL', 'FN', 'AN'], default: 'FULL' },
    reason: { type: String, trim: true },
    documentUrl: { type: String },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'APPROVED' },
    approvedById: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'mlOdRecords' }
);

MlOdRecordSchema.index({ studentId: 1, fromDate: 1, toDate: 1 });

export const MlOdRecord = mongoose.models.MlOdRecord || mongoose.model<IMlOdRecord>('MlOdRecord', MlOdRecordSchema);

// ----------------------------------------------------
// 23. LongAbsentRecord Model
// ----------------------------------------------------
export interface ILongAbsentRecord extends Document {
  studentId: Types.ObjectId;
  date: Date;
  remark: string;
  markedById?: Types.ObjectId;
  resolvedDate?: Date;
  status: 'OPEN' | 'RESOLVED';
  createdAt: Date;
  updatedAt: Date;
}

export const LongAbsentRecordSchema = new Schema<ILongAbsentRecord>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    date: { type: Date, required: true },
    remark: { type: String, required: true, trim: true },
    markedById: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedDate: { type: Date },
    status: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN' },
  },
  { timestamps: true, collection: 'longAbsentRecords' }
);

LongAbsentRecordSchema.index({ studentId: 1, date: 1 });

export const LongAbsentRecord = mongoose.models.LongAbsentRecord || mongoose.model<ILongAbsentRecord>('LongAbsentRecord', LongAbsentRecordSchema);

// ----------------------------------------------------
// 24. BoostupRequest Model
// ----------------------------------------------------
export interface IBoostupRequest extends Document {
  studentId: Types.ObjectId;
  proformaId?: Types.ObjectId;
  currentPercentage: number;
  requestedPercentage: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'CANCELLED';
  requestedById: Types.ObjectId;
  reviewedById?: Types.ObjectId;
  reviewRemarks?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const BoostupRequestSchema = new Schema<IBoostupRequest>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    proformaId: { type: Schema.Types.ObjectId },
    currentPercentage: { type: Number, required: true },
    requestedPercentage: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'CANCELLED'], default: 'PENDING' },
    requestedById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedById: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewRemarks: { type: String, trim: true },
    reviewedAt: { type: Date },
  },
  { timestamps: true, collection: 'boostupRequests' }
);

BoostupRequestSchema.index({ studentId: 1, status: 1 });

export const BoostupRequest = mongoose.models.BoostupRequest || mongoose.model<IBoostupRequest>('BoostupRequest', BoostupRequestSchema);

// ----------------------------------------------------
// 25. Notification Model
// ----------------------------------------------------
export interface INotification extends Document {
  userId: Types.ObjectId;
  title: string;
  message: string;
  type: 'INFO' | 'WARNING' | 'ALERT' | 'SUCCESS';
  linkUrl?: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: { type: String, enum: ['INFO', 'WARNING', 'ALERT', 'SUCCESS'], default: 'INFO' },
    linkUrl: { type: String },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'notifications' }
);

NotificationSchema.index({ userId: 1, isRead: 1 });

export const Notification = mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);

// ----------------------------------------------------
// 26. AuditLog Model
// ----------------------------------------------------
export interface IAuditLog extends Document {
  userId?: Types.ObjectId;
  action: string;
  module: string;
  entityId?: string;
  oldValue?: string;
  newValue?: string;
  ipAddress?: string;
  timestamp: Date;
}

export const AuditLogSchema = new Schema<IAuditLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    module: { type: String, required: true },
    entityId: { type: String },
    oldValue: { type: String },
    newValue: { type: String },
    ipAddress: { type: String },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'auditLogs' }
);

AuditLogSchema.index({ module: 1, timestamp: -1 });
AuditLogSchema.index({ userId: 1 });

export const AuditLog = mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

