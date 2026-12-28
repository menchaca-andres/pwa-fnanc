import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url:
      process.env.URL_BASE_DATOS_MIGRACION ??
      process.env.URL_BASE_DATOS ??
      'postgresql://fnanc_api:fnanc_api_local@localhost:5432/fnanc?schema=public',
  },
});
