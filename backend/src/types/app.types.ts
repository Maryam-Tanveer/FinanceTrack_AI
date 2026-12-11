import type { Env as LegacyEnv } from '../legacy/db/types';
import type { Auth, AuthSession, AuthUser } from '../lib/auth';
import type { Db } from '../lib/prisma';

/**
 * Runtime bindings available on `c.env` (Cloudflare bindings, or `process.env` on Node).
 * The legacy `Env` shape is kept until Phase 1 removes the legacy code.
 */
export type AppBindings = LegacyEnv & {
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_AI_API_TOKEN?: string;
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
  TELEGRAM_BOT_USERNAME?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_API_BASE?: string;
};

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
