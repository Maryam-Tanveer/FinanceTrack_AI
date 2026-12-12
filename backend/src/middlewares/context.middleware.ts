import { createMiddleware } from 'hono/factory';
import { createAuth } from '../lib/auth';
import { createPrismaClient, type Db } from '../lib/prisma';
import { logger } from '../lib/logger';
import type { SendEmail } from '../lib/mailer';
import { resolveEmailSender } from '../services/email.service';
import { handOverGroups } from '../services/group.service';
import { handOverKametis } from '../services/kameti.service';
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

/**
 * Sends email after the response, so a slow or failing mail server can't break sign-up and the
 * response time doesn't reveal whether an account exists. On Workers, `waitUntil` keeps it running.
 */
const sendInBackground =
  (send: SendEmail, keepAlive: (promise: Promise<unknown>) => void): SendEmail =>
  async (message) => {
    keepAlive(
      send(message).catch((error: unknown) =>
        logger.error('Email could not be sent', error, { subject: message.subject }),
      ),
    );
  };

/** Puts the database client, the auth instance and the (optional) signed-in user on the context. */
export const requestContext = createMiddleware<AppEnv>(async (c, next) => {
  const { db, perRequest } = getDb(c.env.DATABASE_URL);
  const auth = createAuth({
    env: c.env,
    db,
    sendEmail: sendInBackground(resolveEmailSender(c.env), (promise) => {
      if (detectRuntime() !== 'node') c.executionCtx.waitUntil(promise);
    }),
    onUserCreated: (userId) => initializeNewUser(db, userId),
    beforeUserDeleted: async (userId) => {
      await handOverGroups(db, userId);
      await handOverKametis(db, userId);
    },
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
