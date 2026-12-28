# syntax=docker/dockerfile:1

FROM oven/bun:1.3.13-debian AS constructor
WORKDIR /app

# Copiar manifiestos y lockfile para aprovechar cache de capas
COPY package.json bun.lock bunfig.toml tsconfig.base.json ./
COPY packages/contratos/package.json ./packages/contratos/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN bun install --frozen-lockfile

# Copiar codigo fuente necesario y compilar contratos + API
COPY packages/contratos ./packages/contratos
COPY apps/api ./apps/api

RUN bun run --filter @fnanc/contratos build && bun run --filter @fnanc/api build

# Preparar artefactos de produccion solo para la API y contratos
FROM oven/bun:1.3.13-debian AS dependencias_prod
WORKDIR /app

COPY package.json bun.lock bunfig.toml ./
COPY packages/contratos/package.json ./packages/contratos/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN bun install --frozen-lockfile --production --filter @fnanc/api --filter @fnanc/contratos

FROM node:24-slim AS produccion
WORKDIR /app

ENV NODE_ENV=production
ENV ENTORNO=produccion
ENV PUERTO=3000

COPY --from=dependencias_prod --chown=node:node /app/node_modules ./node_modules
COPY --from=dependencias_prod --chown=node:node /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=dependencias_prod --chown=node:node /app/packages/contratos/node_modules ./packages/contratos/node_modules

COPY --from=constructor --chown=node:node /app/package.json ./package.json
COPY --from=constructor --chown=node:node /app/packages/contratos/package.json ./packages/contratos/package.json
COPY --from=constructor --chown=node:node /app/packages/contratos/dist ./packages/contratos/dist
COPY --from=constructor --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=constructor --chown=node:node /app/apps/api/dist ./apps/api/dist

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PUERTO || '3000') + '/api/v1/salud').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/api/dist/main.js"]
