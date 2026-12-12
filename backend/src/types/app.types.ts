import type { AiRunner } from '../lib/ai';
import type { Auth, AuthSession, AuthUser } from '../lib/auth';
import type { Db } from '../lib/prisma';

/** Runtime bindings available on `c.env` (Cloudflare bindings, or `process.env` on Node). */
export interface AppBindings {
  /** Workers AI: the native binding on Cloudflare, a REST client elsewhere (see lib/ai.ts). */
  AI?: AiRunner;
  ENVIRONMENT?: string;
  DEFAULT_CURRENCY?: string;
  USER_TIMEZONE?: string;
  DATABASE_URL?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_AI_API_TOKEN?: string;
  AI_DAILY_LIMIT?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  FRONTEND_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  EMAIL_FROM?: string;
  CRON_SECRET?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_BOT_USERNAME?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_API_BASE?: string;
}

/** Per-request values set by middlewares (`c.get(...)`). */
export interface AppVariables {
  db: Db;
  auth: Auth;
  user: AuthUser | null;
  session: AuthSession | null;
}

export interface AppEnv {
  Bindings: AppBindings;
  Variables: AppVariables;
}

/** Context after `requireAuth`: the user is guaranteed to be present. */
export interface AuthedEnv extends AppEnv {
  Variables: AppVariables & { user: AuthUser; session: AuthSession };
}
