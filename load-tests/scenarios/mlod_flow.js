import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config.js';

export function runMLODFlow(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const res = http.get(`${BASE_URL}/api/v1/leaves/mlod?date=${todayStr}`, {
    headers,
    tags: { name: 'Leaves_MLOD_List' },
  });

  check(res, {
    'mlod list is 200': (r) => r.status === 200,
  });
}

