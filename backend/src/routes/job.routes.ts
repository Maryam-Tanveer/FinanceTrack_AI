import { runJobsHandler } from '../controllers/job.controller';
import { createRouter } from '../lib/openapi';
import type { AppEnv } from '../types/app.types';

/** Internal: called by a scheduler with the job secret, not by users. Not in the public API docs. */
export const jobRoutes = createRouter<AppEnv>();
jobRoutes.on(['GET', 'POST'], '/run', runJobsHandler);
