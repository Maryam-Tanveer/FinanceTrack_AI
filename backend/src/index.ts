/**
 * Cloudflare Workers entry point. Cloudflare injects the bindings (env vars,
 * secrets and the native Workers AI `AI` binding) into every request.
 * The cron trigger in wrangler.toml runs the scheduled jobs (bills, reminders, weekly summaries).
 */
import { app } from './app';
import { runScheduledFromCron } from './controllers/job.controller';
import type { AppBindings } from './types/app.types';

export default {
  fetch: app.fetch,
  scheduled: (_controller, env, ctx) => {
    ctx.waitUntil(runScheduledFromCron(env));
  },
} satisfies ExportedHandler<AppBindings>;
