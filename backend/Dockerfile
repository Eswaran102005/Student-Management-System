# ========================================================
# PRODUCTION DOCKERFILE - MULTI-STAGE BUILD
# TARGET: AWS ECS FARGATE (API & WORKER SERVICES)
# ========================================================

# ----------------------------------------------------
# Stage 1: Build & TypeScript Compilation
# ----------------------------------------------------
FROM node:20-bookworm-slim AS builder

WORKDIR /app

# Install build tools for native modules (e.g., argon2)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy dependency manifests
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY shared/package.json ./shared/

# Install all dependencies (including devDependencies)
RUN npm ci

# Copy shared source and backend source
COPY shared/ ./shared/
COPY backend/ ./backend/

# Build shared library and backend TypeScript
RUN npm run build --workspace=backend

# ----------------------------------------------------
# Stage 2: Production Distroless / Slim Runtime
# ----------------------------------------------------
FROM node:20-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5001

# Install dumb-init for proper PID 1 signal forwarding (SIGTERM / SIGINT)
RUN apt-get update && apt-get install -y --no-install-recommends \
    dumb-init \
    && rm -rf /var/lib/apt/lists/*

# Copy root manifests and production dependencies
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY shared/package.json ./shared/

# Install only production dependencies
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled artifacts from builder
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/prisma ./backend/prisma

# Run as non-root user for security compliance
USER node

WORKDIR /app/backend

EXPOSE 5001

ENTRYPOINT ["/usr/bin/dumb-init", "--"]

# Default command starts API service. ECS Task Definition overrides command to ["node", "dist/worker.js"] for workers.
CMD ["node", "dist/server.js"]
