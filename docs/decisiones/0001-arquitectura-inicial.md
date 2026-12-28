# ADR 0001: Arquitectura inicial de FNANC

- **Estado:** Aceptado
- **Fecha:** 2026-12-28

## Contexto

FNANC es una PWA de finanzas personales con requisito estricto de costo cero. Necesita compartir validaciones y tipos entre frontend y backend, mantener una separacion clara de responsabilidades y ejecutarse en contenedores livianos con 512 MB de RAM en produccion.

## Decision

1. **Monorepo con Bun workspaces:** gestiona `apps/web`, `apps/api` y `packages/contratos` con un solo `bun.lock` y politica `minimumReleaseAge = 604800` (7 dias) en `bunfig.toml`.
2. **Runtime de API en Node 24 LTS:** Bun instala dependencias y compila artefactos, pero la API se ejecuta sobre `node:24-slim` tanto en local (Docker) como en produccion (Render) para garantizar paridad de `glibc` con binarios nativos (`argon2`, Prisma).
3. **Monolito modular:** la API se organiza en modulos (`autenticacion`, `usuarios`, `categorias`, `movimientos`, `resumen`, `salud`) con capas `presentacion`, `aplicacion`, `dominio` e `infraestructura`.
4. **Contratos compartidos con Zod:** `packages/contratos` define esquemas Zod y tipos TypeScript compilados a JavaScript en `dist/` para que Node 24 los importe sin depender de type-stripping en `node_modules`.
5. **Frontend estatico con Angular 22 y proxy en Cloudflare Pages Functions:** `apps/web/functions/api/[[path]].ts` agrega `SECRETO_PROXY` y reenvia `CF-Connecting-IP` sin consumir cuota de Functions en archivos estaticos.

## Consecuencias

- Un solo repositorio y pipeline de CI validan contratos, API, web y contenedor final en conjunto.
- Las dependencias nativas se prueban explicitamente dentro de `node:24-slim` en CI.
- La compatibilidad de NestJS y Prisma con TypeScript 6 se controla por configuracion (`rootDir` aislado en `tsconfig.build.json`).
