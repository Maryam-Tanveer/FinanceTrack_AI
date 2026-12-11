import { Hono } from 'hono';
import { getMe } from '../controllers/user.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';

export const userRoutes = new Hono<AuthedEnv>().use(requireAuth).get('/', getMe);
