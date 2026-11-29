# Multi-stage Dockerfile for VaniKirana
# Stage 1: Build client and server
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Install native compilation dependencies for better-sqlite3
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Prune dev dependencies for lean runtime
RUN npm prune --production

# Stage 2: Minimal Production Runtime
FROM node:22-bookworm-slim AS runner

WORKDIR /app

# Install curl for Docker healthcheck
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=8080
ENV HOST=0.0.0.0
ENV DB_PATH=/app/data/vanikirana.db

# Create directory for SQLite persistence volume
RUN mkdir -p /app/data

COPY package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8080/api/health || exit 1

CMD ["node", "dist/server/server/index.js"]
