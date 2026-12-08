import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config.js';

export function runDashboardCascade(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // 1. Cascading Dropdown: Programme -> Batch -> Section
  const cascadeRes = http.get(`${BASE_URL}/api/v1/masters/cascade`, {
    headers,
    tags: { name: 'Master_Cascade' },
  });

  check(cascadeRes, {
    'cascade status is 200': (r) => r.status === 200,
    'has programmes': (r) => (r.json('data') || []).length > 0,
  });

  const programmes = cascadeRes.json('data') || [];
  if (programmes.length === 0) return;

  const prog = programmes[0];
  const batch = (prog.batches || [])[0];
  const section = (batch?.sections || [])[0];

  if (!prog || !batch || !section) return;

  // 2. Fetch Hour Schedule for Today
  const todayStr = new Date().toISOString().split('T')[0];
  const hoursRes = http.get(
    `${BASE_URL}/api/v1/attendance/hours-status?programmeId=${prog.id}&batchId=${batch.id}&sectionId=${section.id}&date=${todayStr}`,
    {
      headers,
      tags: { name: 'Attendance_HoursStatus' },
    }
  );

  check(hoursRes, {
    'hours status is 200': (r) => r.status === 200,
  });
}

