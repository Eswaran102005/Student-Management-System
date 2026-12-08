#!/usr/bin/env node

/**
 * ========================================================
 * APEX UNIVERSITY - LOCAL BENCHMARK & CONCURRENCY RUNNER
 * Simulates concurrent virtual users against local API
 * ========================================================
 */

const BASE_URL = process.env.API_URL || 'http://localhost:5001';
const CONCURRENT_USERS = parseInt(process.env.VUS || '100', 10);
const DURATION_SECONDS = parseInt(process.env.DURATION || '10', 10);

console.log('========================================================');
console.log('🚀 APEX UNIVERSITY CONCURRENCY & THROUGHPUT BENCHMARK');
console.log(`🎯 Target Endpoint: ${BASE_URL}`);
console.log(`👥 Concurrent Virtual Users: ${CONCURRENT_USERS}`);
console.log(`⏱️ Duration: ${DURATION_SECONDS} seconds`);
console.log('========================================================\n');

let totalRequests = 0;
let successfulRequests = 0;
let failedRequests = 0;
const latencies = [];

async function simulateVU(vuId, endTime) {
  // 1. Login
  let token = null;
  try {
    const t0 = Date.now();
    const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@eduattend.edu', password: 'Password123!' }),
    });
    const t1 = Date.now();
    latencies.push(t1 - t0);
    totalRequests++;

    if (res.status === 200) {
      successfulRequests++;
      const data = await res.json();
      token = data.data?.accessToken;
    } else {
      failedRequests++;
    }
  } catch (err) {
    totalRequests++;
    failedRequests++;
  }

  // Loop until time is up
  while (Date.now() < endTime) {
    try {
      const t0 = Date.now();
      // Health / Readiness check
      const res = await fetch(`${BASE_URL}/health/readiness`);
      const t1 = Date.now();
      latencies.push(t1 - t0);
      totalRequests++;
      if (res.status === 200) successfulRequests++;
      else failedRequests++;
    } catch {
      totalRequests++;
      failedRequests++;
    }

    if (token) {
      try {
        const t0 = Date.now();
        // Master cascade
        const res = await fetch(`${BASE_URL}/api/v1/masters/cascade`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const t1 = Date.now();
        latencies.push(t1 - t0);
        totalRequests++;
        if (res.status === 200) successfulRequests++;
        else failedRequests++;
      } catch {
        totalRequests++;
        failedRequests++;
      }
    }

    // Small jitter
    await new Promise((r) => setTimeout(r, 10 + Math.random() * 20));
  }
}

async function runBenchmark() {
  const startTime = Date.now();
  const endTime = startTime + DURATION_SECONDS * 1000;

  const vuPromises = [];
  for (let i = 1; i <= CONCURRENT_USERS; i++) {
    vuPromises.push(simulateVU(i, endTime));
  }

  await Promise.all(vuPromises);
  const totalDuration = (Date.now() - startTime) / 1000;

  // Calculate percentiles
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p90 = latencies[Math.floor(latencies.length * 0.9)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] || 0;
  const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1));
  const rps = Math.round(totalRequests / totalDuration);

  console.log('--------------------------------------------------------');
  console.log('📊 BENCHMARK RESULTS');
  console.log('--------------------------------------------------------');
  console.log(`Total Requests:      ${totalRequests}`);
  console.log(`Successful (200 OK): ${successfulRequests}`);
  console.log(`Failed:              ${failedRequests} (${((failedRequests / totalRequests) * 100).toFixed(2)}%)`);
  console.log(`Total Duration:      ${totalDuration.toFixed(2)}s`);
  console.log(`Throughput:          ${rps} req/sec`);
  console.log(`Average Latency:     ${avg} ms`);
  console.log(`P50 Latency:         ${p50} ms`);
  console.log(`P90 Latency:         ${p90} ms`);
  console.log(`P95 Latency:         ${p95} ms`);
  console.log(`P99 Latency:         ${p99} ms`);
  console.log('--------------------------------------------------------');

  if (p95 < 250 && failedRequests === 0) {
    console.log('✅ PERFORMANCE SLA PASSED: P95 < 250ms with 0 errors.');
  } else if (failedRequests === 0) {
    console.log('✅ ZERO ERRORS: All requests succeeded under high concurrency.');
  } else {
    console.log('⚠️ WARNING: Review latency and failure thresholds.');
  }
}

runBenchmark().catch(console.error);

