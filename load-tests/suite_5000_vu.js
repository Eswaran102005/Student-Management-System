// ========================================================
// k6 COMPREHENSIVE LOAD TEST - TARGET: 5,000 VIRTUAL USERS
// APEX UNIVERSITY ATTENDANCE & CAMPUS SYSTEM
// ========================================================

import { sleep } from 'k6';
import { THRESHOLDS, STAGES_5000_VUS } from './config.js';
import { runLoginFlow } from './scenarios/login_flow.js';
import { runDashboardCascade } from './scenarios/dashboard_cascade.js';
import { runAttendanceMarking } from './scenarios/attendance_marking.js';
import { runStudentSearch } from './scenarios/student_search.js';
import { runReportsExport } from './scenarios/reports_export.js';
import { runMLODFlow } from './scenarios/mlod_flow.js';

export const options = {
  stages: STAGES_5000_VUS,
  thresholds: THRESHOLDS,
};

export default function () {
  // 1. User Authenticates (Login + Profile retrieval)
  const token = runLoginFlow();
  if (!token) {
    sleep(1);
    return;
  }

  // Realistic User Think Time
  sleep(Math.random() * 2 + 1);

  // 2. User Navigates to Dashboard & Loads Timetable Hours
  runDashboardCascade(token);
  sleep(Math.random() * 2 + 1);

  // 3. 40% of Users Mark or Modify Attendance
  if (Math.random() < 0.4) {
    runAttendanceMarking(token);
    sleep(1);
  }

  // 4. 30% of Users Perform Student Searches
  if (Math.random() < 0.3) {
    runStudentSearch(token);
    sleep(1);
  }

  // 5. 20% of Users Request Reports
  if (Math.random() < 0.2) {
    runReportsExport(token);
    sleep(1);
  }

  // 6. 10% of Users Check ML/OD
  if (Math.random() < 0.1) {
    runMLODFlow(token);
    sleep(1);
  }
}

