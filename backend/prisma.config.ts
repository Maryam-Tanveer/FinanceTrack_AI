import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Load local secrets for the CLI. .dev.vars wins over .env, matching wrangler's behaviour.
for (const file of ['.dev.vars', '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

/**
 * Prisma CLI configuration (Prisma 7). Migrations use DIRECT_DATABASE_URL when set,
 * because Neon's pooled connection (`-pooler` host) is not meant for schema changes.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL ?? '' },
});
