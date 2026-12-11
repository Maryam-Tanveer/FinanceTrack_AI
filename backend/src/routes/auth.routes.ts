import { Hono } from 'hono';
import type { AppEnv } from '../types/app.types';

/** Better Auth handles every `/api/auth/*` endpoint (sign-up, sign-in, sessions, OAuth, ...). */
export const authRoutes = new Hono<AppEnv>().on(['GET', 'POST'], '/*', (c) =>
  c.get('auth').handler(c.req.raw),
);
