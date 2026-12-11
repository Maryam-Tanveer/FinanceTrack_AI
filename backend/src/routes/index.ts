import { Hono } from 'hono';
import type { AppEnv } from '../types/app.types';
import { healthRoutes } from './health.routes';

/** Every API router is mounted here, under `/api`. */
export const apiRoutes = new Hono<AppEnv>().route('/health', healthRoutes);
