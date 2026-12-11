import { Hono } from 'hono';
import { requestContext } from '../middlewares/context.middleware';
import type { AppEnv } from '../types/app.types';
import { authRoutes } from './auth.routes';
import { healthRoutes } from './health.routes';
import { userRoutes } from './user.routes';

/** Every API router is mounted here, under `/api`. */
export const apiRoutes = new Hono<AppEnv>()
  .route('/health', healthRoutes)
  .use(requestContext)
  .route('/auth', authRoutes)
  .route('/me', userRoutes);
