import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config.js';

export function runStudentSearch(token) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const searchTerms = ['Aarav', 'BCA', 'Section', '2024'];
  const term = searchTerms[Math.floor(Math.random() * searchTerms.length)];

  const res = http.get(`${BASE_URL}/api/v1/students?search=${term}&limit=20`, {
    headers,
    tags: { name: 'Student_Search' },
  });

  check(res, {
    'search status is 200': (r) => r.status === 200,
    'has students array': (r) => Array.isArray(r.json('data.students')),
  });
}

