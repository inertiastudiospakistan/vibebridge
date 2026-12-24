# VibeBridge production image — multi-stage, non-root, healthchecked.
# Build: docker build -t vibebridge .
# Run:   docker run -e DATABASE_URL=... -e REDIS_URL=... -e SESSION_SECRET=... \
#          -e NEXT_PUBLIC_APP_URL=https://your-domain -p 3000:3000 vibebridge
# Local smoke only: add -e ALLOW_LOCAL_MODE=true (never in real production).

FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY package.json package-lock.json ./
COPY prisma ./prisma
# postinstall runs prisma generate; give it a syntactically valid URL.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npm run build

FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl curl \
  && addgroup -S vibebridge && adduser -S vibebridge -G vibebridge
ENV NODE_ENV=production
ENV PORT=7860
# Free HF Space demo: no Postgres/Redis available, run in-memory local mode.
# Data resets on restart; real production must set DATABASE_URL/REDIS_URL/SESSION_SECRET and drop this.
ENV ALLOW_LOCAL_MODE=true
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json

RUN mkdir -p public/uploads && chown -R vibebridge:vibebridge /app
USER vibebridge
EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/api/health" || exit 1

# Migrations run as a release step before rollout, not on container boot:
#   npx prisma migrate deploy
CMD ["npm", "start"]
