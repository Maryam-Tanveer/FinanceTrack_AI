import { createMiddleware } from 'hono/factory';
import { createAuth } from '../lib/auth';
import { createPrismaClient, type Db } from '../lib/prisma';
import { logEmail } from '../services/email.service';
import { initializeNewUser } from '../services/user.service';
import type { AppEnv } from '../types/app.types';
import { detectRuntime } from '../utils/runtime.util';

// On Node one client is reused across requests. On Workers, I/O objects can't outlive
// a request, so each request gets its own client, closed once the response is sent.
let sharedNodeClient: Db | undefined;

const getDb = (connectionString: string | undefined): { db: Db; perRequest: boolean } => {
  if (detectRuntime() === 'node') {
    sharedNodeClient ??= createPrismaClient(connectionString);
    return { db: sharedNodeClient, perRequest: false };
  }
  return { db: createPrismaClient(connectionString), perRequest: true };
};

/** Puts the database client, the auth instance and the (optional) signed-in user on the context. */
export const requestContext = createMiddleware<AppEnv>(async (c, next) => {
  const { db, perRequest } = getDb(c.env.DATABASE_URL);
  const auth = createAuth({
    env: c.env,
    db,
    sendEmail: logEmail,
    onUserCreated: (userId) => initializeNewUser(db, userId),
  });

  const result = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set('db', db);
  c.set('auth', auth);
  c.set('user', result?.user ?? null);
  c.set('session', result?.session ?? null);

  try {
    await next();
  } finally {
    if (perRequest) c.executionCtx.waitUntil(db.$disconnect());
  }
});
