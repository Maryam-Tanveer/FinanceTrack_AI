import { defineConfig } from 'prisma/config';

/** Prisma CLI configuration (Prisma 7). The connection URL comes from the environment. */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
