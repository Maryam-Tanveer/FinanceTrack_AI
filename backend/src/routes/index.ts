import { Scalar } from '@scalar/hono-api-reference';
import { createRouter } from '../lib/openapi';
import { requestContext } from '../middlewares/context.middleware';
import type { AppEnv } from '../types/app.types';
import { accountRoutes } from './account.routes';
import { aiRoutes } from './ai.routes';
import { billRoutes } from './bill.routes';
import { budgetRoutes } from './budget.routes';
import { authRoutes } from './auth.routes';
import { configRoutes } from './config.routes';
import { categoryRoutes } from './category.routes';
import { goalRoutes } from './goal.routes';
import { groupRoutes, inviteRoutes } from './group.routes';
import { healthRoutes } from './health.routes';
import { insightRoutes } from './insight.routes';
import { jobRoutes } from './job.routes';
import { kametiInviteRoutes, kametiRoutes } from './kameti.routes';
import { personRoutes } from './person.routes';
import { reminderRoutes } from './reminder.routes';
import { statsRoutes } from './stats.routes';
import { telegramRoutes } from './telegram.routes';
import { transactionRoutes } from './transaction.routes';
import { userRoutes } from './user.routes';

/** Every API router is mounted here, under `/api`. */
export const apiRoutes = createRouter<AppEnv>();

apiRoutes.openAPIRegistry.registerComponent('securitySchemes', 'sessionCookie', {
  type: 'apiKey',
  in: 'cookie',
  name: 'better-auth.session_token',
  description: 'Session cookie set by POST /api/auth/sign-in/email.',
});

// Public: no database or session needed.
apiRoutes.route('/health', healthRoutes);
apiRoutes.route('/config', configRoutes);
apiRoutes.doc31('/openapi.json', {
  openapi: '3.1.0',
  info: {
    title: 'FinTrack AI API',
    version: '1.0.0',
    description: 'Personal finance API. Amounts are integers in minor units (paisa).',
  },
});
apiRoutes.get('/docs', Scalar({ url: '/api/openapi.json', pageTitle: 'FinTrack AI API' }));

// Everything below gets the database client, the auth instance and the current user.
apiRoutes.use('*', requestContext);
apiRoutes.route('/auth', authRoutes);
apiRoutes.route('/me', userRoutes);
apiRoutes.route('/accounts', accountRoutes);
apiRoutes.route('/categories', categoryRoutes);
apiRoutes.route('/transactions', transactionRoutes);
apiRoutes.route('/persons', personRoutes);
apiRoutes.route('/stats', statsRoutes);
apiRoutes.route('/budgets', budgetRoutes);
apiRoutes.route('/goals', goalRoutes);
apiRoutes.route('/bills', billRoutes);
apiRoutes.route('/reminders', reminderRoutes);
apiRoutes.route('/groups', groupRoutes);
apiRoutes.route('/invites', inviteRoutes);
apiRoutes.route('/kametis', kametiRoutes);
apiRoutes.route('/kameti-invites', kametiInviteRoutes);
apiRoutes.route('/ai', aiRoutes);
apiRoutes.route('/insights', insightRoutes);
apiRoutes.route('/telegram', telegramRoutes);
apiRoutes.route('/jobs', jobRoutes);
