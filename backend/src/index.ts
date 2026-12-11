/**
 * Cloudflare Workers entry point. Cloudflare injects the bindings (env vars,
 * secrets and the native Workers AI `AI` binding) into every request.
 * Scheduled jobs are added back in Phase 4.
 */
import { app } from './app';
import type { AppBindings } from './types/app.types';

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<AppBindings>;
