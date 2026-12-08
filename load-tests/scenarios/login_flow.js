import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config.js';

export function runLoginFlow() {
  const users = [
    { email: 'admin@eduattend.edu', pass: 'Password123!' },
    { email: 'principal@eduattend.edu', pass: 'Password123!' },
    { email: 'staff1@eduattend.edu', pass: 'Password123!' },
    { email: 'student1@eduattend.edu', pass: 'Password123!' },
  ];

  // Pick random user
  const user = users[Math.floor(Math.random() * users.length)];

  const loginRes = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ email: user.email, password: user.pass }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { name: 'Auth_Login' },
    }
  );

  const loginSuccess = check(loginRes, {
    'login status is 200': (r) => r.status === 200,
    'has accessToken': (r) => !!r.json('data.accessToken'),
  });

  if (!loginSuccess) return null;

  const token = loginRes.json('data.accessToken');

  // Verify /me profile
  const meRes = http.get(`${BASE_URL}/api/v1/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    tags: { name: 'Auth_Me' },
  });

  check(meRes, {
    'profile status is 200': (r) => r.status === 200,
  });

  return token;
}

