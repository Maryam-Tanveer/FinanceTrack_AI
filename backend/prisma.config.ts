import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Load local secrets for the CLI. .dev.vars wins over .env, matching wrangler's behaviour.
for (const file of ['.dev.vars', '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

/**
 * Schema changes must not go through Neon's connection pooler (`-pooler` host).
 * Use DIRECT_DATABASE_URL when given; otherwise derive the direct host from DATABASE_URL.
 */
const toDirectUrl = (url: string): string => url.replace(/-pooler(?=\.)/, '');

const migrationUrl = process.env.DIRECT_DATABASE_URL ?? toDirectUrl(process.env.DATABASE_URL ?? '');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: migrationUrl },
});
