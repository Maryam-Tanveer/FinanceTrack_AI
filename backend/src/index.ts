/**
 * Cloudflare Workers entry point. Cloudflare injects the bindings (env vars,
 * secrets and the native Workers AI `AI` binding) into every request.
 */
import { app } from './app';
import { runLegacyScheduledTasks } from './legacy/legacy.app';
import type { AppBindings } from './types/app.types';

export default {
  fetch: app.fetch,
  scheduled(event, env, ctx) {
    ctx.waitUntil(runLegacyScheduledTasks(event, env));
  },
} satisfies ExportedHandler<AppBindings>;
