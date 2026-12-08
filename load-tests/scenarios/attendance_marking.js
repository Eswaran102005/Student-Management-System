import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config.js';

export function runAttendanceMarking(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-Idempotency-Key': `k6-vu-${__VU}-${Date.now()}`,
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // 1. Fetch Students in Section
  const sheetRes = http.get(
    `${BASE_URL}/api/v1/attendance/students?programmeId=c01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c&batchId=b01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c&sectionId=s01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c&date=${todayStr}&hour=1`,
    {
      headers,
      tags: { name: 'Attendance_GetStudents' },
    }
  );

  check(sheetRes, {
    'get students is 200': (r) => r.status === 200,
  });

  const students = sheetRes.json('data.students') || [];
  if (students.length === 0) return;

  // 2. Mark Attendance Payload (Simulate P/A toggling)
  const attendancePayload = students.map((s, idx) => ({
    studentId: s.id,
    status: idx % 10 === 0 ? 'ABSENT' : 'PRESENT', // 90% Present, 10% Absent
  }));

  const saveRes = http.post(
    `${BASE_URL}/api/v1/attendance/save`,
    JSON.stringify({
      programmeId: 'c01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c',
      batchId: 'b01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c',
      sectionId: 's01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c',
      date: todayStr,
      hour: 1,
      dayOrder: 1,
      reason: 'Regular daily marking by staff',
      attendance: attendancePayload,
    }),
    {
      headers,
      tags: { name: 'Attendance_Save' },
    }
  );

  check(saveRes, {
    'save attendance status is 200': (r) => r.status === 200,
  });
}

