# Stage 1: Build static React + Vite frontend
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json postcss.config.js tailwind.config.js vite.config.ts ./
COPY public ./public
COPY src ./src
RUN npm run build

# Stage 2: Minimal Node 24 runtime (uses built-in node:sqlite & node:http, zero native builds)
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0
ENV DB_PATH=/app/data/gz-study.db

COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY server ./server

RUN mkdir -p /app/data && chown -R node:node /app

USER node

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/index.mjs"]
