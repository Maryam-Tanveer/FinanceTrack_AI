import type { Env as LegacyEnv } from '../legacy/db/types';

/**
 * Runtime bindings available on `c.env`. Until Phase 1 removes the legacy code,
 * they mirror the legacy `Env` shape plus the Workers AI REST credentials.
 */
export type AppBindings = LegacyEnv & {
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_AI_API_TOKEN?: string;
};

export interface AppEnv {
  Bindings: AppBindings;
}
