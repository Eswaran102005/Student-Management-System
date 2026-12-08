# ========================================================
# FRONTEND DOCKERFILE - REACT SPA PRODUCTION BUILD
# ========================================================

# Stage 1: Build React SPA
FROM node:20-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/
COPY shared/package.json ./shared/

RUN npm ci

COPY shared/ ./shared/
COPY frontend/ ./frontend/

RUN npm run build --workspace=frontend

# Stage 2: Serve via Nginx (or sync to S3)
FROM nginx:1.27-alpine

# Copy custom security-hardened Nginx configuration
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled static assets from builder
COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
