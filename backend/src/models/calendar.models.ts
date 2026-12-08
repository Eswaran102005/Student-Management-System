import mongoose, { Schema, Document, Types } from 'mongoose';

// ----------------------------------------------------
// 12. Holiday Model
// ----------------------------------------------------
export interface IHoliday extends Document {
  name: string;
  date: Date;
  description?: string;
  isRestricted: boolean;
  academicYearId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const HolidaySchema = new Schema<IHoliday>(
  {
    name: { type: String, required: true, trim: true },
    date: { type: Date, required: true },
    description: { type: String, trim: true },
    isRestricted: { type: Boolean, default: false },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear' },
  },
  { timestamps: true, collection: 'holidays' }
);

HolidaySchema.index({ date: 1 });

export const Holiday = mongoose.models.Holiday || mongoose.model<IHoliday>('Holiday', HolidaySchema);

// ----------------------------------------------------
// 13. CalendarLevel Model
// ----------------------------------------------------
export interface ICalendarLevel extends Document {
  code: string;
  name: string;
  session: 'ODD' | 'EVEN' | 'ANNUAL';
  startDate: Date;
  endDate: Date;
  noOfWorkingDays: number;
  noOfWorkingHours: number;
  workingDaysPerWeek: number;
  academicYearId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const CalendarLevelSchema = new Schema<ICalendarLevel>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    session: { type: String, enum: ['ODD', 'EVEN', 'ANNUAL'], default: 'ODD' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    noOfWorkingDays: { type: Number, default: 90 },
    noOfWorkingHours: { type: Number, default: 8 },
    workingDaysPerWeek: { type: Number, default: 5 },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear' },
  },
  { timestamps: true, collection: 'calendarLevels' }
);

export const CalendarLevel = mongoose.models.CalendarLevel || mongoose.model<ICalendarLevel>('CalendarLevel', CalendarLevelSchema);

// ----------------------------------------------------
// 14. HolidayMapping Model
// ----------------------------------------------------
export interface IHolidayMapping extends Document {
  holidayId: Types.ObjectId;
  date: Date;
  calendarLevelId?: Types.ObjectId;
  isNonWorking: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const HolidayMappingSchema = new Schema<IHolidayMapping>(
  {
    holidayId: { type: Schema.Types.ObjectId, ref: 'Holiday', required: true },
    date: { type: Date, required: true },
    calendarLevelId: { type: Schema.Types.ObjectId, ref: 'CalendarLevel' },
    isNonWorking: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'holidayMappings' }
);

HolidayMappingSchema.index({ holidayId: 1, date: 1 });

export const HolidayMapping = mongoose.models.HolidayMapping || mongoose.model<IHolidayMapping>('HolidayMapping', HolidayMappingSchema);

// ----------------------------------------------------
// 15. CalendarMapping Model (Course to Calendar Level)
// ----------------------------------------------------
export interface ICalendarMapping extends Document {
  calendarLevelId: Types.ObjectId;
  programmeId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const CalendarMappingSchema = new Schema<ICalendarMapping>(
  {
    calendarLevelId: { type: Schema.Types.ObjectId, ref: 'CalendarLevel', required: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
  },
  { timestamps: true, collection: 'calendarMappings' }
);

CalendarMappingSchema.index({ calendarLevelId: 1, programmeId: 1 }, { unique: true });

export const CalendarMapping = mongoose.models.CalendarMapping || mongoose.model<ICalendarMapping>('CalendarMapping', CalendarMappingSchema);

// ----------------------------------------------------
// 16. HourMapping Model
// ----------------------------------------------------
export interface IHourMapping extends Document {
  calendarLevelId: Types.ObjectId;
  hourNumber: number; // 1..8
  name: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  sessionType: 'FN' | 'AN';
  createdAt: Date;
  updatedAt: Date;
}

export const HourMappingSchema = new Schema<IHourMapping>(
  {
    calendarLevelId: { type: Schema.Types.ObjectId, ref: 'CalendarLevel', required: true },
    hourNumber: { type: Number, required: true, min: 1, max: 12 },
    name: { type: String, required: true, trim: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    sessionType: { type: String, enum: ['FN', 'AN'], default: 'FN' },
  },
  { timestamps: true, collection: 'hourMappings' }
);

HourMappingSchema.index({ calendarLevelId: 1, hourNumber: 1 }, { unique: true });

export const HourMapping = mongoose.models.HourMapping || mongoose.model<IHourMapping>('HourMapping', HourMappingSchema);

// ----------------------------------------------------
// 17. Activity Model
// ----------------------------------------------------
export interface IActivity extends Document {
  name: string;
  code?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const ActivitySchema = new Schema<IActivity>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, trim: true },
    description: { type: String, trim: true },
  },
  { timestamps: true, collection: 'activities' }
);

export const Activity = mongoose.models.Activity || mongoose.model<IActivity>('Activity', ActivitySchema);

// ----------------------------------------------------
// 18. SubActivity Model
// ----------------------------------------------------
export interface ISubActivity extends Document {
  activityId: Types.ObjectId;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const SubActivitySchema = new Schema<ISubActivity>(
  {
    activityId: { type: Schema.Types.ObjectId, ref: 'Activity', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
  },
  { timestamps: true, collection: 'subActivities' }
);

SubActivitySchema.index({ activityId: 1, name: 1 });

export const SubActivity = mongoose.models.SubActivity || mongoose.model<ISubActivity>('SubActivity', SubActivitySchema);

// ----------------------------------------------------
// 19. NonWorkingDay Model
// ----------------------------------------------------
export interface INonWorkingDay extends Document {
  calendarLevelId?: Types.ObjectId;
  date: Date;
  reason: string;
  isHoliday: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const NonWorkingDaySchema = new Schema<INonWorkingDay>(
  {
    calendarLevelId: { type: Schema.Types.ObjectId, ref: 'CalendarLevel' },
    date: { type: Date, required: true },
    reason: { type: String, required: true, trim: true },
    isHoliday: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'nonWorkingDays' }
);

NonWorkingDaySchema.index({ date: 1 });

export const NonWorkingDay = mongoose.models.NonWorkingDay || mongoose.model<INonWorkingDay>('NonWorkingDay', NonWorkingDaySchema);

// ----------------------------------------------------
// 20. DayOrder Model
// ----------------------------------------------------
export interface IDayOrder extends Document {
  semesterId: Types.ObjectId;
  date: Date;
  dayOrderNumber: number; // 1..6
  isNonWorking: boolean;
  activityId?: Types.ObjectId;
  subActivityId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const DayOrderSchema = new Schema<IDayOrder>(
  {
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    date: { type: Date, required: true },
    dayOrderNumber: { type: Number, required: true, min: 0, max: 10 },
    isNonWorking: { type: Boolean, default: false },
    activityId: { type: Schema.Types.ObjectId, ref: 'Activity' },
    subActivityId: { type: Schema.Types.ObjectId, ref: 'SubActivity' },
  },
  { timestamps: true, collection: 'dayOrders' }
);

DayOrderSchema.index({ semesterId: 1, date: 1 }, { unique: true });
DayOrderSchema.index({ date: 1 });

export const DayOrder = mongoose.models.DayOrder || mongoose.model<IDayOrder>('DayOrder', DayOrderSchema);

