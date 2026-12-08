"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('Seeding Student Attendance Management System database...');
    // 1. ROLES
    const adminRole = await prisma.role.upsert({
        where: { name: 'Admin' },
        update: {},
        create: {
            name: 'Admin',
            description: 'System Administrator with full access to master data, user rights, and calendar',
            isSystem: true
        }
    });
    const principalRole = await prisma.role.upsert({
        where: { name: 'Principal' },
        update: {},
        create: {
            name: 'Principal',
            description: 'Institutional head with rights to view analytics, reports, and approve Boost Up requests',
            isSystem: true
        }
    });
    const staffRole = await prisma.role.upsert({
        where: { name: 'Staff' },
        update: {},
        create: {
            name: 'Staff',
            description: 'Faculty / Class in-charge responsible for marking attendance, ML/OD, and viewing reports',
            isSystem: true
        }
    });
    const studentRole = await prisma.role.upsert({
        where: { name: 'Student' },
        update: {},
        create: {
            name: 'Student',
            description: 'Student / Parent with access to student portal, attendance stats, and leave requests',
            isSystem: true
        }
    });
    // 2. MODULES
    const modulesData = [
        { name: 'Dashboard', code: 'DASHBOARD', menuOrder: 1, icon: 'LayoutDashboard' },
        { name: 'Attendance Marking', code: 'ATTENDANCE', menuOrder: 2, icon: 'CheckSquare' },
        { name: 'ML / OD', code: 'ML_OD', menuOrder: 3, icon: 'Clock' },
        { name: 'Long Absent', code: 'LONG_ABSENT', menuOrder: 4, icon: 'UserMinus' },
        { name: 'Reports', code: 'REPORTS', menuOrder: 5, icon: 'FileBarChart' },
        { name: 'Boost Up Approval', code: 'BOOST_UP', menuOrder: 6, icon: 'TrendingUp' },
        { name: 'Student Registration', code: 'STUDENT_REGISTRATION', menuOrder: 7, icon: 'UserPlus' },
        { name: 'Calendar Module', code: 'CALENDAR', menuOrder: 8, icon: 'Calendar' },
        { name: 'Master Screens', code: 'MASTERS', menuOrder: 9, icon: 'Database' },
        { name: 'User Rights', code: 'USER_RIGHTS', menuOrder: 10, icon: 'ShieldCheck' },
        { name: 'Smart Analytics', code: 'ANALYTICS', menuOrder: 11, icon: 'LineChart' },
        { name: 'Notification Center', code: 'NOTIFICATIONS', menuOrder: 12, icon: 'Bell' },
        { name: 'Workflow Approvals', code: 'WORKFLOWS', menuOrder: 13, icon: 'GitPullRequest' },
        { name: 'Bulk Operations', code: 'BULK_OPERATIONS', menuOrder: 14, icon: 'UploadCloud' },
        { name: 'Student Portal', code: 'STUDENT_PORTAL', menuOrder: 15, icon: 'GraduationCap' },
        { name: 'Audit Logs', code: 'AUDIT_LOGS', menuOrder: 16, icon: 'History' },
        { name: 'Feature Settings', code: 'FEATURE_SETTINGS', menuOrder: 17, icon: 'Settings' }
    ];
    const createdModules = {};
    for (const m of modulesData) {
        const mod = await prisma.module.upsert({
            where: { code: m.code },
            update: { name: m.name, menuOrder: m.menuOrder, icon: m.icon },
            create: m
        });
        createdModules[m.code] = mod;
    }
    // 3. ROLE PERMISSIONS
    // Admin gets everything
    for (const mCode of Object.keys(createdModules)) {
        await prisma.permission.upsert({
            where: {
                roleId_moduleId: {
                    roleId: adminRole.id,
                    moduleId: createdModules[mCode].id
                }
            },
            update: {
                canView: true,
                canCreate: true,
                canEdit: true,
                canDelete: true,
                canExport: true,
                canApprove: true
            },
            create: {
                roleId: adminRole.id,
                moduleId: createdModules[mCode].id,
                canView: true,
                canCreate: true,
                canEdit: true,
                canDelete: true,
                canExport: true,
                canApprove: true
            }
        });
    }
    // Principal permissions
    const principalModules = ['DASHBOARD', 'REPORTS', 'BOOST_UP', 'ANALYTICS', 'NOTIFICATIONS', 'WORKFLOWS', 'AUDIT_LOGS'];
    for (const mCode of Object.keys(createdModules)) {
        const isPrincipal = principalModules.includes(mCode);
        await prisma.permission.upsert({
            where: {
                roleId_moduleId: {
                    roleId: principalRole.id,
                    moduleId: createdModules[mCode].id
                }
            },
            update: {
                canView: isPrincipal,
                canCreate: isPrincipal,
                canEdit: isPrincipal,
                canDelete: false,
                canExport: isPrincipal,
                canApprove: mCode === 'BOOST_UP' || mCode === 'WORKFLOWS'
            },
            create: {
                roleId: principalRole.id,
                moduleId: createdModules[mCode].id,
                canView: isPrincipal,
                canCreate: isPrincipal,
                canEdit: isPrincipal,
                canDelete: false,
                canExport: isPrincipal,
                canApprove: mCode === 'BOOST_UP' || mCode === 'WORKFLOWS'
            }
        });
    }
    // Staff permissions
    const staffModules = ['DASHBOARD', 'ATTENDANCE', 'ML_OD', 'LONG_ABSENT', 'REPORTS', 'BOOST_UP', 'STUDENT_REGISTRATION', 'NOTIFICATIONS'];
    for (const mCode of Object.keys(createdModules)) {
        const isStaff = staffModules.includes(mCode);
        await prisma.permission.upsert({
            where: {
                roleId_moduleId: {
                    roleId: staffRole.id,
                    moduleId: createdModules[mCode].id
                }
            },
            update: {
                canView: isStaff,
                canCreate: isStaff,
                canEdit: isStaff,
                canDelete: false,
                canExport: isStaff,
                canApprove: false
            },
            create: {
                roleId: staffRole.id,
                moduleId: createdModules[mCode].id,
                canView: isStaff,
                canCreate: isStaff,
                canEdit: isStaff,
                canDelete: false,
                canExport: isStaff,
                canApprove: false
            }
        });
    }
    // 4. USERS (1 Admin, 1 Principal, 2 Staff)
    const defaultPasswordHash = await bcryptjs_1.default.hash('Password123!', 10);
    const adminUser = await prisma.user.upsert({
        where: { email: 'admin@eduattend.edu' },
        update: { passwordHash: defaultPasswordHash },
        create: {
            email: 'admin@eduattend.edu',
            passwordHash: defaultPasswordHash,
            fullName: 'Dr. Arthur Vance (Admin)',
            contactNo: '+91 9876543210',
            roleId: adminRole.id,
            status: 'ACTIVE'
        }
    });
    const principalUser = await prisma.user.upsert({
        where: { email: 'principal@eduattend.edu' },
        update: { passwordHash: defaultPasswordHash },
        create: {
            email: 'principal@eduattend.edu',
            passwordHash: defaultPasswordHash,
            fullName: 'Dr. Eleanor Sterling (Principal)',
            contactNo: '+91 9876543211',
            roleId: principalRole.id,
            status: 'ACTIVE'
        }
    });
    const staffUser1 = await prisma.user.upsert({
        where: { email: 'staff1@eduattend.edu' },
        update: { passwordHash: defaultPasswordHash },
        create: {
            email: 'staff1@eduattend.edu',
            passwordHash: defaultPasswordHash,
            fullName: 'Prof. Marcus Brody',
            contactNo: '+91 9876543212',
            roleId: staffRole.id,
            status: 'ACTIVE'
        }
    });
    const staffUser2 = await prisma.user.upsert({
        where: { email: 'staff2@eduattend.edu' },
        update: { passwordHash: defaultPasswordHash },
        create: {
            email: 'staff2@eduattend.edu',
            passwordHash: defaultPasswordHash,
            fullName: 'Prof. Clara Oswald',
            contactNo: '+91 9876543213',
            roleId: staffRole.id,
            status: 'ACTIVE'
        }
    });
    // 5. MASTER DATA (Academic Year, 2 Programmes, Batches, Sections)
    const academicYear = await prisma.academicYear.upsert({
        where: { name: '2024-2025' },
        update: {},
        create: {
            name: '2024-2025',
            startDate: new Date('2024-06-01T00:00:00Z'),
            endDate: new Date('2025-05-31T23:59:59Z'),
            isActive: true
        }
    });
    const semester1 = await prisma.semester.upsert({
        where: {
            academicYearId_semesterNumber: {
                academicYearId: academicYear.id,
                semesterNumber: 1
            }
        },
        update: {},
        create: {
            academicYearId: academicYear.id,
            semesterNumber: 1,
            name: 'Semester 1 (Odd 2024-2025)',
            startDate: new Date('2024-07-01T00:00:00Z'),
            endDate: new Date('2024-12-15T23:59:59Z'),
            isActive: true
        }
    });
    // Programmes: BCA & BSc Computer Science
    const programmeBCA = await prisma.programme.upsert({
        where: { code: 'BCA' },
        update: {},
        create: {
            code: 'BCA',
            name: 'Bachelor of Computer Applications',
            department: 'School of Computing Sciences',
            isActive: true
        }
    });
    const programmeBSC = await prisma.programme.upsert({
        where: { code: 'BSC_CS' },
        update: {},
        create: {
            code: 'BSC_CS',
            name: 'Bachelor of Science in Computer Science',
            department: 'School of Computing Sciences',
            isActive: true
        }
    });
    // Batches
    const batchBCA = await prisma.batch.upsert({
        where: {
            programmeId_name: {
                programmeId: programmeBCA.id,
                name: '2024-2027'
            }
        },
        update: {},
        create: {
            name: '2024-2027',
            programmeId: programmeBCA.id,
            isActive: true
        }
    });
    const batchBSC = await prisma.batch.upsert({
        where: {
            programmeId_name: {
                programmeId: programmeBSC.id,
                name: '2024-2027'
            }
        },
        update: {},
        create: {
            name: '2024-2027',
            programmeId: programmeBSC.id,
            isActive: true
        }
    });
    // Sections
    const sectionBCA_A = await prisma.section.upsert({
        where: {
            batchId_name: {
                batchId: batchBCA.id,
                name: 'Section A'
            }
        },
        update: {},
        create: {
            name: 'Section A',
            batchId: batchBCA.id,
            isActive: true
        }
    });
    const sectionBSC_A = await prisma.section.upsert({
        where: {
            batchId_name: {
                batchId: batchBSC.id,
                name: 'Section A'
            }
        },
        update: {},
        create: {
            name: 'Section A',
            batchId: batchBSC.id,
            isActive: true
        }
    });
    // 6. PROFORMAS
    await prisma.proforma.upsert({
        where: { code: 'PROFORMA_A' },
        update: {},
        create: {
            code: 'PROFORMA_A',
            name: 'Regular Exam Eligibility (>= 75%)',
            minPercent: 75.0,
            maxPercent: 100.0,
            description: 'Eligible to appear for regular university examinations without condonation'
        }
    });
    await prisma.proforma.upsert({
        where: { code: 'PROFORMA_B' },
        update: {},
        create: {
            code: 'PROFORMA_B',
            name: 'Condonation Eligibility (65% - 74.99%)',
            minPercent: 65.0,
            maxPercent: 74.99,
            description: 'Requires Principal approval and medical/OD condonation fee'
        }
    });
    await prisma.proforma.upsert({
        where: { code: 'PROFORMA_C' },
        update: {},
        create: {
            code: 'PROFORMA_C',
            name: 'Detained / Redo (< 65%)',
            minPercent: 0.0,
            maxPercent: 64.99,
            description: 'Attendance below threshold; requires semester repeat or Boost Up review'
        }
    });
    // 7. CALENDAR & HOUR MAPPINGS
    const calLevel = await prisma.calendarLevel.upsert({
        where: { code: 'UG_LEVEL' },
        update: {},
        create: {
            name: 'Undergraduate General',
            code: 'UG_LEVEL',
            session: '2024-2025 ODD',
            startDate: new Date('2024-07-01T00:00:00Z'),
            endDate: new Date('2024-12-15T23:59:59Z'),
            noOfWorkingDays: 90,
            noOfWorkingHours: 6,
            workingDaysPerWeek: 5
        }
    });
    // 6 Hours configured per day: 4 FN, 2 AN
    const hoursConfig = [
        { hourNumber: 1, name: 'Hour 1', startTime: '09:00', endTime: '10:00', sessionType: 'FN' },
        { hourNumber: 2, name: 'Hour 2', startTime: '10:00', endTime: '11:00', sessionType: 'FN' },
        { hourNumber: 3, name: 'Hour 3', startTime: '11:15', endTime: '12:15', sessionType: 'FN' },
        { hourNumber: 4, name: 'Hour 4', startTime: '12:15', endTime: '13:15', sessionType: 'FN' },
        { hourNumber: 5, name: 'Hour 5', startTime: '14:00', endTime: '15:00', sessionType: 'AN' },
        { hourNumber: 6, name: 'Hour 6', startTime: '15:00', endTime: '16:00', sessionType: 'AN' }
    ];
    for (const h of hoursConfig) {
        const existing = await prisma.hourMapping.findFirst({
            where: { calendarLevelId: calLevel.id, hourNumber: h.hourNumber }
        });
        if (!existing) {
            await prisma.hourMapping.create({
                data: {
                    calendarLevelId: calLevel.id,
                    ...h
                }
            });
        }
    }
    // Sample Holidays
    const holidays = [
        { name: 'Independence Day', date: new Date('2024-08-15T00:00:00Z'), description: 'National Holiday' },
        { name: 'Gandhi Jayanti', date: new Date('2024-10-02T00:00:00Z'), description: 'National Holiday' },
        { name: 'Ayutha Pooja', date: new Date('2024-10-11T00:00:00Z'), description: 'Festival Holiday' },
        { name: 'Deepavali', date: new Date('2024-10-31T00:00:00Z'), description: 'Festival Holiday' }
    ];
    for (const hol of holidays) {
        await prisma.holiday.upsert({
            where: { date: hol.date },
            update: { name: hol.name, description: hol.description },
            create: hol
        });
        // Also map as Non-Working Day
        await prisma.nonWorkingDay.upsert({
            where: { date: hol.date },
            update: { reason: hol.name },
            create: { date: hol.date, reason: hol.name }
        });
    }
    // 8. DAY ORDER ALLOCATION (Populate Day Orders 1 to 6 for weekdays in current month)
    // Let's populate for recent dates around current system date (2024-10/2026-10)
    const today = new Date();
    let dayOrderCounter = 1;
    // Generate for past 30 days up to today
    for (let i = 30; i >= 0; i--) {
        const curDate = new Date();
        curDate.setDate(today.getDate() - i);
        curDate.setHours(0, 0, 0, 0);
        const dayOfWeek = curDate.getDay(); // 0 is Sunday, 6 is Saturday
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        if (isWeekend) {
            await prisma.nonWorkingDay.upsert({
                where: { date: curDate },
                update: {},
                create: { date: curDate, reason: dayOfWeek === 0 ? 'Sunday' : 'Saturday' }
            });
        }
        else {
            // Working day -> Day order
            const assignedDayOrder = dayOrderCounter;
            dayOrderCounter = (dayOrderCounter % 6) + 1;
            await prisma.dayOrderAllocation.upsert({
                where: {
                    semesterId_date: {
                        semesterId: semester1.id,
                        date: curDate
                    }
                },
                update: { dayOrder: assignedDayOrder, isWorking: true },
                create: {
                    semesterId: semester1.id,
                    date: curDate,
                    dayOrder: assignedDayOrder,
                    isWorking: true,
                    remark: `Day Order ${assignedDayOrder}`
                }
            });
        }
    }
    // 9. SAMPLE STUDENTS (30 total: 15 in BCA Sec A, 15 in BSc CS Sec A)
    const studentNames = [
        'Aarav Sharma', 'Aditi Rao', 'Akash Patel', 'Ananya Deshmukh', 'Arjun Verma',
        'Bhavna Iyer', 'Chetan Nair', 'Deepika Pillai', 'Divya Sundaram', 'Girish Reddy',
        'Hariharan K', 'Harini Menon', 'Ishaan Gupta', 'Janani R', 'Karthik Raja',
        'Kavya Nambiar', 'Madhavan S', 'Meera Krishnan', 'Naveen Kumar', 'Nithya Sri',
        'Pranav Joshi', 'Pooja Hegde', 'Rahul Dravid', 'Rithika Sen', 'Sai Vignesh',
        'Sneha Varma', 'Surya Prakash', 'Swetha Raman', 'Varun Dhawan', 'Yashaswini K'
    ];
    for (let i = 0; i < 30; i++) {
        const isBCA = i < 15;
        const prog = isBCA ? programmeBCA : programmeBSC;
        const batch = isBCA ? batchBCA : batchBSC;
        const section = isBCA ? sectionBCA_A : sectionBSC_A;
        const seq = String(i < 15 ? i + 1 : i - 14).padStart(4, '0');
        const regNo = `${prog.code}-2024-A-${seq}`;
        const appId = `APP-2024-${String(i + 1).padStart(4, '0')}`;
        await prisma.student.upsert({
            where: { registerNo: regNo },
            update: {},
            create: {
                applicationId: appId,
                registerNo: regNo,
                fullName: studentNames[i],
                gender: i % 2 === 0 ? 'Male' : 'Female',
                contactNo: `+91 912345${String(6780 + i)}`,
                parentEmail: `parent.${regNo.toLowerCase()}@example.com`,
                parentContactNo: `+91 998877${String(6650 + i)}`,
                institutionName: 'Apex College of Higher Education',
                courseName: prog.name,
                schoolLastStudied: 'City Matriculation Higher Secondary School',
                status: 'ACTIVE',
                programmeId: prog.id,
                batchId: batch.id,
                sectionId: section.id
            }
        });
    }
    // 10. DEFAULT FEATURE SETTINGS
    const defaultFeatures = [
        { key: 'SMART_ANALYTICS', name: 'Smart Analytics Dashboard', description: 'Institutional KPIs, 30-day trends, heatmap & drill-downs', isEnabled: true },
        { key: 'AT_RISK_WARNING', name: 'At-Risk Student Alerts', description: 'Flag students below 75% attendance threshold or trending down', isEnabled: true, configJson: JSON.stringify({ threshold: 75, dropRatePercent: 10 }) },
        { key: 'ATTENDANCE_CALCULATOR', name: 'Attendance Calculator', description: 'Allows students and staff to calculate leaves and targets', isEnabled: true },
        { key: 'PARENT_NOTIFICATIONS', name: 'Parent Notifications', description: 'Auto-dispatch alerts for absentees and consecutive absences', isEnabled: true, configJson: JSON.stringify({ consecutiveDays: 3 }) },
        { key: 'EDIT_LOCK_WORKFLOW', name: 'Attendance Edit Lock & Approval', description: 'Lock attendance marking after window; requires approval to edit', isEnabled: true, configJson: JSON.stringify({ lockWindowHours: 24 }) },
        { key: 'OFFLINE_PWA', name: 'Offline-First PWA & Sync', description: 'Enables offline attendance queuing in IndexedDB and background sync', isEnabled: true },
        { key: 'STUDENT_PORTAL', name: 'Student Leave Request Portal', description: 'Allows students to view attendance and upload medical/OD proof', isEnabled: true },
        { key: 'SUBSTITUTE_STAFF', name: 'Proxy & Substitute Staff Handling', description: 'Assign substitute faculty for specific hours with audit tracking', isEnabled: true },
        { key: 'TWO_FACTOR_AUTH', name: 'Two-Factor Authentication (OTP)', description: 'Email OTP security for Administrative and Principal roles', isEnabled: false }
    ];
    for (const f of defaultFeatures) {
        await prisma.featureSetting.upsert({
            where: { key: f.key },
            update: {},
            create: f
        });
    }
    console.log('Database seeded successfully with Admin, Principal, Staff, Masters, Calendar, and 30 Students!');
}
main()
    .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
