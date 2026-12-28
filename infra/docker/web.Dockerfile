# syntax=docker/dockerfile:1

FROM oven/bun:1.3.13-debian
WORKDIR /app

COPY package.json bun.lock bunfig.toml tsconfig.base.json ./
COPY packages/contratos/package.json ./packages/contratos/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN bun install --frozen-lockfile

COPY packages/contratos ./packages/contratos
COPY apps/web ./apps/web

RUN bun run --filter @fnanc/contratos build

EXPOSE 4200
CMD ["bun", "run", "--filter", "@fnanc/web", "start"]
