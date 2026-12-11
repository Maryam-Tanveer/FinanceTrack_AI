import { Hono } from 'hono';
import { getHealth } from '../controllers/health.controller';
import type { AppEnv } from '../types/app.types';

export const healthRoutes = new Hono<AppEnv>().get('/', getHealth);
