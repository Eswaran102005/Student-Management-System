require('dotenv').config({ path: 'backend/.env' });
require('dotenv').config({ path: '.env' });
const { PrismaClient } = require('@prisma/client');
const { MongoClient } = require('mongodb');

const sqlitePrisma = new PrismaClient();
const mongoUri = process.env.DATABASE_URL;
if (!mongoUri) {
  throw new Error('DATABASE_URL environment variable is required');
}
const mongoClient = new MongoClient(mongoUri);

async function transferAllData() {
  console.log('🚀 Starting Data Migration from SQLite to MongoDB Atlas...');
  await mongoClient.connect();
  const db = mongoClient.db('eduattend');
  console.log(' Connected to MongoDB Atlas "eduattend" database.');

  const modelMap = [
    { name: 'Role', clientProp: 'role' },
    { name: 'User', clientProp: 'user' },
    { name: 'Module', clientProp: 'module' },
    { name: 'Permission', clientProp: 'permission' },
    { name: 'AcademicYear', clientProp: 'academicYear' },
    { name: 'Programme', clientProp: 'programme' },
    { name: 'Batch', clientProp: 'batch' },
    { name: 'Semester', clientProp: 'semester' },
    { name: 'Section', clientProp: 'section' },
    { name: 'Proforma', clientProp: 'proforma' },
    { name: 'Student', clientProp: 'student' },
    { name: 'CalendarLevel', clientProp: 'calendarLevel' },
    { name: 'Holiday', clientProp: 'holiday' },
    { name: 'HolidayMapping', clientProp: 'holidayMapping' },
    { name: 'CalendarHour', clientProp: 'calendarHour' },
    { name: 'Activity', clientProp: 'activity' },
    { name: 'SubActivity', clientProp: 'subActivity' },
    { name: 'NonWorkingDay', clientProp: 'nonWorkingDay' },
    { name: 'SplitWorkingDay', clientProp: 'splitWorkingDay' },
    { name: 'CourseCalendarMapping', clientProp: 'courseCalendarMapping' },
    { name: 'DayOrderAllocation', clientProp: 'dayOrderAllocation' },
    { name: 'AttendanceHeader', clientProp: 'attendanceHeader' },
    { name: 'AttendanceEntry', clientProp: 'attendanceEntry' },
    { name: 'AttendanceAudit', clientProp: 'attendanceAudit' },
    { name: 'MLODEntry', clientProp: 'mLODEntry' },
    { name: 'LongAbsent', clientProp: 'longAbsent' },
    { name: 'BoostUpRequest', clientProp: 'boostUpRequest' },
    { name: 'InAppNotification', clientProp: 'inAppNotification' },
    { name: 'NotificationTemplate', clientProp: 'notificationTemplate' },
    { name: 'NotificationLog', clientProp: 'notificationLog' },
    { name: 'SubstituteAssignment', clientProp: 'substituteAssignment' },
    { name: 'OnlineLeaveRequest', clientProp: 'onlineLeaveRequest' },
    { name: 'AttendanceCorrectionRequest', clientProp: 'attendanceCorrectionRequest' },
    { name: 'ScheduledReport', clientProp: 'scheduledReport' },
    { name: 'StudentNote', clientProp: 'studentNote' },
    { name: 'FeatureFlag', clientProp: 'featureFlag' },
    { name: 'RecycleBinItem', clientProp: 'recycleBinItem' },
    { name: 'PasswordResetToken', clientProp: 'passwordResetToken' },
    { name: 'UserSession', clientProp: 'userSession' },
    { name: 'LoginHistory', clientProp: 'loginHistory' },
    { name: 'AuditLog', clientProp: 'auditLog' },
  ];

  let totalMigrated = 0;

  for (const { name, clientProp } of modelMap) {
    if (!sqlitePrisma[clientProp]) continue;
    try {
      const rows = await sqlitePrisma[clientProp].findMany();
      if (rows && rows.length > 0) {
        // Clear existing collection
        const col = db.collection(name);
        await col.deleteMany({});

        // Map id to _id
        const mappedRows = rows.map((r) => {
          const doc = { ...r };
          doc._id = r.id;
          return doc;
        });

        await col.insertMany(mappedRows);
        console.log(`  ✓ Transferred ${rows.length} records into collection "${name}"`);
        totalMigrated += rows.length;
      } else {
        // Ensure collection exists
        await db.createCollection(name).catch(() => {});
        console.log(`  - Collection "${name}" initialized (0 records)`);
      }
    } catch (err) {
      console.error(`  ✗ Error transferring "${name}":`, err.message);
    }
  }

  console.log(`\n🎉 Data transfer complete! Total records transferred: ${totalMigrated}`);
  await mongoClient.close();
  await sqlitePrisma.$disconnect();
}

transferAllData().catch((err) => {
  console.error('Fatal transfer error:', err);
  process.exit(1);
});

