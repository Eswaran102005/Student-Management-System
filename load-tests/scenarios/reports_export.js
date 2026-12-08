import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config.js';

export function runReportsExport(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Request Daily Attendance Report JSON / trigger
  const res = http.get(
    `${BASE_URL}/api/v1/reports/daily?programmeId=c01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c&batchId=b01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c&sectionId=s01a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c&date=${todayStr}`,
    {
      headers,
      tags: { name: 'Reports_DailyData' },
    }
  );

  check(res, {
    'report status is 200': (r) => r.status === 200,
  });
}

