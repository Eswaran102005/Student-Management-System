export const BASE_URL = __ENV.API_URL || 'http://localhost:5001';

export const THRESHOLDS = {
  http_req_duration: ['p(95)<250', 'p(99)<500'], // 95% of requests must complete below 250ms
  http_req_failed: ['rate<0.01'],                 // Error rate strictly below 1%
};

// 4-Stage Scaling Ladder: 500 -> 1,000 -> 2,000 -> 5,000 VUs
export const STAGES_5000_VUS = [
  { duration: '1m', target: 500 },   // Warm-up to 500 VUs
  { duration: '2m', target: 500 },   // Steady at 500 VUs
  { duration: '1m', target: 1000 },  // Ramp to 1,000 VUs
  { duration: '2m', target: 1000 },  // Steady at 1,000 VUs
  { duration: '2m', target: 2000 },  // Ramp to 2,000 VUs
  { duration: '3m', target: 2000 },  // Steady at 2,000 VUs
  { duration: '3m', target: 5000 },  // Ramp to 5,000 VUs (Peak Load)
  { duration: '5m', target: 5000 },  // Sustain 5,000 VUs
  { duration: '2m', target: 0 },     // Graceful ramp-down
];

