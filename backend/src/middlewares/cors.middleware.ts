import { cors } from 'hono/cors';
import { createMiddleware } from 'hono/factory';
import { parseOrigins } from '../lib/auth';
import type { AppEnv } from '../types/app.types';

/** Allows the web app's origin(s) to call the API with the session cookie. */
export const corsMiddleware = createMiddleware<AppEnv>((c, next) =>
  cors({
    origin: parseOrigins(c.env.FRONTEND_URL),
    credentials: true,
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    // Lets a web app on another origin read the CSV export's file name.
    exposeHeaders: ['Content-Disposition'],
    maxAge: 600,
  })(c, next),
);
