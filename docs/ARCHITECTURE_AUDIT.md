# PRODUCTION ARCHITECTURE AUDIT & SCALE UPGRADE SPECIFICATION
## Student Management & Attendance System — Target: 5,000 Concurrent Virtual Users
**Target Cloud**: AWS ap-south-1 (Mumbai)  
**Date**: November 2026  
**Status**: APPROVED ARCHITECTURE BLUEPRINT  

---

## 1. EXECUTIVE SUMMARY & CODEBASE AUDIT

### 1.1 Existing System Overview
The existing **Student Management & Attendance System** is an educational enterprise platform currently running as a monorepo:
- **Frontend (`client/`)**: React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Axios, React Router v6.
- **Backend (`server/`)**: Node.js, Express.js, TypeScript, Prisma ORM + Mongoose, JWT authentication, ExcelJS, PDFKit, Nodemailer.
- **Database**: MongoDB Atlas (`cluster0.dmhigpg.mongodb.net/eduattend`) containing 763 production records across 26 collections.
- **Visual Identity**: Apex University Deep Burgundy design system (`#800021`, `#881144`, `#243A66`, `#C24366`, `#FF69B4`, `#FFE4D8`).

---

### 1.2 Existing Bottlenecks Under 5,000 Concurrent Virtual Users

An audit of the current implementation against a target workload of **5,000 concurrent virtual users (VUs)** generating approximately **1,500 – 3,500 requests per second (RPS)** reveals several critical architectural bottlenecks:

| Component | Current State | Bottleneck Under 5,000 VUs | Remediation Strategy |
| :--- | :--- | :--- | :--- |
| **Process Model** | Monolithic single-process Express app | CPU starvation during heavy operations (PDF/Excel generation, bulk attendance calculations) blocks the Node.js event loop for all users. | **Modular Monolith**: Split deployment into stateless **API Service** (ECS Fargate) and dedicated **Background Worker Service** (BullMQ + ECS Fargate). |
| **PDF & Excel Exports** | Synchronous streaming inside HTTP handler (`export.service.ts`) using `pdfkit` and `exceljs` | 10–20 concurrent semester report exports freeze the entire Node thread, causing 504 Gateway Timeouts across the ALB. | Offload all report and certificate generation to **BullMQ worker queues** with async job IDs, polling/WebSocket notifications, and S3 pre-signed downloads. |
| **Rate Limiting** | In-memory `express-rate-limit` in `auth.routes.ts` | In-memory rate limiting is isolated per container. Behind 6–20 ECS tasks, limits are divided by $N$ and ineffective; memory leaks under high IP diversity. | Implement **Redis-backed distributed rate limiting** (`rate-limit-redis`) connecting to Amazon ElastiCache for Valkey. |
| **Caching Layer** | 0% caching — every request hits MongoDB Atlas over WAN | Hot read endpoints (Programme $\to$ Batch $\to$ Section cascade, Day Order calculation, User permissions, Active Semesters) will saturate MongoDB connection pools. | Multi-tier caching with **ElastiCache Valkey (`cache.r7g.large`)**: Cache-aside for masters, user permissions, and timetable headers with TTL + cache invalidation on mutations. |
| **Attendance Marking Concurrency** | Check-then-act pattern (`findFirst` then `create`), followed by sequential unbatched `for` loops updating individual student records | 1. Race condition allows duplicate `AttendanceHeader` documents.<br>2. 60 students per section = 60–120 sequential MongoDB queries per save. At 500 concurrent staff submits, this causes 30,000–60,000 queries/sec, crashing Atlas connection pool. | 1. **MongoDB compound unique index** on `(programmeId, batchId, sectionId, date, hour)`.<br>2. **Atomic upsert** with MongoDB `bulkWrite` in a single roundtrip.<br>3. **`X-Idempotency-Key`** caching in Valkey. |
| **Password Hashing** | Pure JavaScript `bcryptjs` | `bcryptjs` is single-threaded and CPU-intensive on Node.js main thread. 500 concurrent logins would max out CPU on all API tasks. | Upgrade to **Argon2id** (memory-hard, SIMD-accelerated, native bindings) with seamless, on-the-fly password re-hashing upon login for existing bcrypt users. |
| **Session & Tokens** | 1-day long-lived access token; refresh tokens verified via DB lookup | 1. Vulnerability window on token compromise.<br>2. Database load on every token refresh.<br>3. No instant revocation mechanism. | **Short-lived access tokens (15m)** + **Refresh token rotation** stored with revocation blocklists in Valkey. Store in **HttpOnly, Secure, SameSite=Strict cookies** with CSRF protection. |
| **Pagination** | Offset-based pagination (`skip: (page - 1) * limit`) | Scanning high offsets (e.g., skip 5,000 in students list) scans $O(N)$ index entries, causing high I/O and query latency. | Implement **Cursor-based pagination** (`cursor: _id` or compound key) with keyset scanning for high-volume endpoints. |
| **Database Pool Tuning** | Default unconfigured connection pool | 20 ECS API tasks with default pools will either exhaust MongoDB Atlas M40 connection limits (max ~1,500 connections) or experience connection queue timeouts. | Configure strict MongoDB pool bounds: `minPoolSize: 10`, `maxPoolSize: 75`, `maxIdleTimeMS: 30000`, `waitQueueTimeoutMS: 5000` per task. Total connections = $20 \times 75 = 1,500$ safely within M40 limits. |
| **Static Assets & SPA** | Dev server or direct backend proxying | High latency, bandwidth consumption, and vulnerability to DDoS attacks. | Deploy React SPA to **Private Amazon S3 bucket** fronted by **Amazon CloudFront CDN** and **AWS WAF** with origin access control (OAC). |

---

## 2. TARGET ARCHITECTURE: AWS AP-SOUTH-1 (MUMBAI)

```mermaid
flowchart TD
    subgraph Users["5,000 Concurrent Virtual Users"]
        WebClients["Desktop & Mobile Web Browsers"]
    end

    subgraph Edge["AWS Edge Layer (Mumbai)"]
        R53["Route 53 DNS"]
        WAF["AWS WAF (Rate Limits, IP Reputation, SQLi/XSS Rules)"]
        CF["CloudFront CDN (Edge Caching, TLS 1.3 Termination)"]
        S3Client["S3 Private Bucket (React SPA Static Assets)"]
    end

    subgraph VPC["AWS VPC ap-south-1 (3 Availability Zones)"]
        subgraph PublicSubnets["Public Subnets (AZ-a, AZ-b, AZ-c)"]
            ALB["Application Load Balancer (SSL Offloading, Path Routing)"]
            NAT["NAT Gateways (AZ Redundant)"]
        end

        subgraph PrivateAppSubnets["Private Application Subnets"]
            subgraph ECS_API["ECS Fargate: API Service"]
                API1["API Task 1 (2 vCPU, 4GB)"]
                API2["API Task 2 (2 vCPU, 4GB)"]
                API3["API Task ... (Autoscale 4 to 20 Tasks)"]
            end

            subgraph ECS_Worker["ECS Fargate: Worker Service"]
                W1["Worker Task 1 (2 vCPU, 4GB)"]
                W2["Worker Task 2 (2 vCPU, 4GB)"]
                W3["Worker Task ... (Autoscale 2 to 8 Tasks)"]
            end
        end

        subgraph PrivateDataSubnets["Private Data Subnets"]
            subgraph ElastiCache["Amazon ElastiCache for Valkey (Multi-AZ)"]
                ValkeyPrimary["Primary Node (cache.r7g.large)"]
                ValkeyReplica["Replica Node (Auto-Failover)"]
                CacheDB["DB 0: App Cache (allkeys-lru)"]
                QueueDB["DB 1: BullMQ Queue (noeviction)"]
            end
        end
    end

    subgraph Atlas["MongoDB Atlas (AWS ap-south-1 VPC Peering / PrivateLink)"]
        PrimaryMongo[("M40 Primary Node")]
        SecondaryMongo1[("M40 Secondary Node 1")]
        SecondaryMongo2[("M40 Secondary Node 2 (Replica Set)")]
    end

    subgraph ManagedServices["AWS Managed Services"]
        Secrets["AWS Secrets Manager & KMS"]
        SES["Amazon SES (Transactional Email)"]
        S3Reports["Amazon S3 (Generated PDF/Excel Reports)"]
        CW["Amazon CloudWatch Logs & Metrics"]
    end

    WebClients -->|HTTPS| R53
    R53 --> WAF
    WAF --> CF
    CF -->|Static Assets| S3Client
    CF -->|/api/*| ALB
    ALB --> API1 & API2 & API3

    API1 & API2 & API3 -->|Cache & Rate Limit| ValkeyPrimary
    API1 & API2 & API3 -->|Enqueue Heavy Jobs| QueueDB
    QueueDB --> W1 & W2 & W3

    API1 & API2 & API3 -->|Read/Write| PrimaryMongo
    W1 & W2 & W3 -->|Read/Write| PrimaryMongo
    W1 & W2 & W3 -->|Upload Exports| S3Reports
    W1 & W2 & W3 -->|Send Emails| SES

    API1 & API2 & API3 -.->|Fetch Secrets| Secrets
    API1 & API2 & API3 -.->|Logs & Alarms| CW
```

---

## 3. CAPACITY PLANNING FOR 5,000 CONCURRENT USERS

### 3.1 Traffic & Resource Modeling
- **Concurrent Virtual Users (VUs)**: 5,000
- **Average User Think Time**: 2 – 5 seconds
- **Peak Throughput Requirement**:
  $$\text{Peak RPS} = \frac{5,000 \text{ VUs}}{2.5 \text{ s}} \approx 2,000 \text{ requests/second}$$
- **Request Distribution**:
  - **Read Queries (Cached)**: 65% (~1,300 RPS) $\to$ Served from ElastiCache Valkey in $< 2\text{ms}$.
  - **Read Queries (Database)**: 20% (~400 RPS) $\to$ Served from MongoDB Atlas indexed queries in $< 15\text{ms}$.
  - **Attendance Marking & Writes**: 12% (~240 RPS) $\to$ Atomic bulk writes in $< 25\text{ms}$.
  - **Async Heavy Tasks (Reports, PDFs, Excel)**: 3% (~60 RPS) $\to$ BullMQ async queue.

### 3.2 Compute Sizing (ECS Fargate)
- **API Task Capacity**:
  - Each task: **2 vCPU, 4 GB RAM**.
  - A tuned Node.js instance with connection pooling and fast-path async handlers comfortably handles **150 – 200 RPS**.
  - Minimum Tasks: **4 tasks** ($4 \times 175 = 700\text{ RPS}$ baseline).
  - Desired Tasks: **6 tasks** ($6 \times 200 = 1,200\text{ RPS}$ normal load).
  - Maximum Tasks: **20 tasks** ($20 \times 200 = 4,000\text{ RPS}$ peak burst capacity).
  - Scaling Metrics: Target Tracking on ALB Request Count Per Target ($120\text{ req/min}$) and Average CPU Utilization ($> 70\%$).

- **Worker Task Capacity**:
  - Each task: **2 vCPU, 4 GB RAM**.
  - Dedicated to BullMQ consumers: PDF generation, Excel generation, bulk notifications, student imports.
  - Minimum Tasks: **2 tasks**.
  - Maximum Tasks: **8 tasks**.
  - Scaling Metric: BullMQ Queue Backlog depth ($> 50$ jobs waiting $\to$ scale up).

### 3.3 Database Sizing (MongoDB Atlas M40)
- **Cluster Tier**: Dedicated **M40** (4 vCPU, 16 GB RAM).
- **Topology**: 3-Node Replica Set across AWS ap-south-1 AZs.
- **Storage**: 80 GB General Purpose SSD (3,000 IOPS baseline).
- **Max Connections**: 1,500 connections.
- **Client Pool Configuration**:
  - `minPoolSize`: 10
  - `maxPoolSize`: 75 per container
  - At 20 max API tasks: $20 \times 75 = 1,500$ (safely within cluster limits, with aggressive idle connection pruning).

### 3.4 In-Memory Cache (Amazon ElastiCache for Valkey)
- **Instance Type**: `cache.r7g.large` (2 vCPU, 13.07 GB RAM).
- **Architecture**: Multi-AZ with automatic failover (1 Primary, 1 Replica).
- **Key Isolation**:
  - `DB 0`: Application Cache (`allkeys-lru` eviction policy).
  - `DB 1`: BullMQ Job Queue (`noeviction` eviction policy to prevent job loss).
- **Cache Hit Target**: $\ge 85\%$ on hot read paths.

---

## 4. SECURITY & AUTHENTICATION UPGRADE

### 4.1 Argon2id Migration
To mitigate CPU exhaustion while upgrading cryptographic security:
- Password hashing algorithm: **Argon2id** (memory: 64MB, iterations: 3, parallelism: 1).
- **Transparent Dual-Verifier Compatibility**:
  - The login controller detects whether `passwordHash` starts with `$argon2id$` or legacy `$2a$`/`$2b$` (bcrypt).
  - If a legacy bcrypt hash is detected, it validates with `bcrypt.compare`. Upon successful login, it immediately re-hashes the plain password using **Argon2id** and saves the updated hash in MongoDB Atlas.
  - Zero user disruption or forced password resets.

### 4.2 Short-Lived Access Tokens & Refresh Rotation
- **Access Token**: JWT valid for **15 minutes**, signed with `RS256` or secure HMAC secret.
- **Refresh Token**: Cryptographically secure random 256-bit token valid for **7 days**.
- **Storage**:
  - Tokens issued in **HttpOnly, Secure, SameSite=Strict cookies**.
  - Refresh token family tracking in Valkey. If a previously consumed refresh token is presented, the entire token family is immediately revoked (anti-theft rotation).

### 4.3 Multi-Factor Authentication (MFA / TOTP)
- **Required for**: `Admin` and `Principal` roles.
- **Standard**: RFC 6238 TOTP (Google Authenticator, Microsoft Authenticator).
- **Backup Codes**: 8 single-use hashed recovery codes generated during enrollment.

### 4.4 Distributed Rate Limiting & Abuse Prevention
- Redis-backed rate limiting per IP and per authenticated user:
  - Auth routes (`/auth/login`, `/auth/forgot-password`): **10 requests / 15 minutes**.
  - Attendance marking (`/attendance/save`): **120 requests / minute**.
  - General API endpoints: **600 requests / minute**.
  - Report generation triggers: **15 requests / 5 minutes**.

---

## 5. DATABASE CONCURRENCY & TRANSACTION RESILIENCE

### 5.1 Duplicate Attendance Prevention
To eliminate race conditions when multiple staff or automated syncs trigger attendance marking simultaneously:
1. **Compound Unique Index**:
   ```javascript
   db.AttendanceHeader.createIndex(
     { programmeId: 1, batchId: 1, sectionId: 1, date: 1, hour: 1 },
     { unique: true }
   );
   ```
2. **Idempotency Keys**:
   - Clients send `X-Idempotency-Key: <UUIDv4>` header on attendance submissions.
   - Valkey checks if the key was processed within the last 24 hours:
     - If processing: Returns HTTP 409 (Conflict / In Progress).
     - If completed: Returns cached response instantly.
     - If new: Proceeds and caches response atomically upon completion.
3. **Atomic Bulk Writes (`bulkWrite`)**:
   - Replaces the sequential 60-query loop with a single MongoDB atomic `bulkWrite` containing `updateOne` (upsert: true) operations.

---

## 6. BACKGROUND PROCESSING (BULLMQ WORKER SERVICE)

### 6.1 Worker Architecture
All CPU-intensive operations are removed from the Express web server and delegated to BullMQ:
- **`report-generation` queue**:
  - Daily, Monthly, and Semester Attendance Reports.
  - Renders Excel (`exceljs`) or PDF (`pdfkit`) asynchronously.
  - Uploads to private S3 bucket (`s3://eduattend-reports/`).
  - Generates pre-signed URL (1-hour validity).
- **`bulk-notification` queue**:
  - Automated parent notifications for absent students via Amazon SES.
- **`student-import` queue**:
  - Validates and bulk-inserts CSV/Excel student rosters with row-level error reporting.

---

## 7. MONITORING & OBSERVABILITY

1. **Structured JSON Logging**: Winston logger outputting standardized JSON logs with correlation IDs (`X-Correlation-Id`), forwarded to Amazon CloudWatch Logs.
2. **Health & Probe Endpoints**:
   - `/health/liveness`: Checks if Express HTTP event loop is alive.
   - `/health/readiness`: Checks active connectivity to MongoDB Atlas, Valkey Primary, and BullMQ worker responsiveness.
3. **Admin System Health Dashboard**:
   - Real-time React dashboard displaying:
     - Active Virtual Users (estimate)
     - Valkey cache hit/miss ratio & memory usage
     - MongoDB connection pool saturation & response latency
     - BullMQ job queue backlog depth & failed job counts
     - Container CPU/Memory utilization

---

## 8. INFRASTRUCTURE AS CODE (TERRAFORM)

The infrastructure is codified in Terraform targeting `ap-south-1` across 3 environments (`dev`, `staging`, `prod`):
- `terraform/modules/vpc`: 3 AZ VPC, public subnets, private app subnets, private data subnets, NAT Gateways.
- `terraform/modules/alb`: HTTPS ALB, ACM certificate, target groups with health checks.
- `terraform/modules/ecs`: ECS Fargate cluster, task definitions (API + Worker), autoscaling policies.
- `terraform/modules/elasticache`: ElastiCache for Valkey multi-AZ replication group.
- `terraform/modules/s3_cloudfront`: S3 bucket, CloudFront distribution with WAF association.
- `terraform/modules/waf`: AWS WAF v2 Web ACL with managed rule sets (CommonRuleSet, BadInputs, RateLimiting).
- `terraform/modules/secrets`: AWS Secrets Manager and KMS customer-managed keys.

---

## 9. LOAD TESTING SPECIFICATION (k6)

Realistic load testing scripts simulating 500, 1,000, 2,000, and 5,000 virtual users:
- **Test Scenarios**:
  - `login_flow`: Form submission, token generation, profile retrieval.
  - `dashboard_cascade`: Programme $\to$ Batch $\to$ Section cascading queries.
  - `attendance_marking`: Concurrent attendance submission with idempotency keys.
  - `reports_export`: Background report trigger and status polling.
- **Target Performance Thresholds**:
  - P95 Response Time: $< 250\text{ms}$ on cached endpoints, $< 500\text{ms}$ on writes.
  - P99 Response Time: $< 1,000\text{ms}$.
  - HTTP Failure Rate: $< 0.1\%$.

