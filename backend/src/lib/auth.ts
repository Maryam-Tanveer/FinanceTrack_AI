import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { DEFAULT_FRONTEND_URL } from '../config/constants';
import type { SendEmail } from '../services/email.service';
import type { AppBindings } from '../types/app.types';
import type { Db } from './prisma';

export interface AuthDependencies {
  env: AppBindings;
  db: Db;
  sendEmail: SendEmail;
  /** Runs once after a user row is created (settings, default categories). */
  onUserCreated: (userId: string) => Promise<void>;
}

export const parseOrigins = (value: string | undefined): string[] =>
  (value ?? DEFAULT_FRONTEND_URL)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

/**
 * Better Auth instance. Built per request because the database client is per request
 * on Cloudflare Workers. Mounted at `/api/auth/*`.
 */
export const createAuth = ({ env, db, sendEmail, onUserCreated }: AuthDependencies) => {
  const isProduction = env.ENVIRONMENT === 'production';
  const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

  return betterAuth({
    appName: 'FinTrack AI',
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    trustedOrigins: parseOrigins(env.FRONTEND_URL),
    database: prismaAdapter(db, { provider: 'postgresql' }),

    // Better Auth's "account" model is AuthAccount in our schema; Prisma generates the IDs (UUIDv7).
    account: { modelName: 'authAccount' },
    advanced: { database: { generateId: false } },

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      requireEmailVerification: isProduction,
      sendResetPassword: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: 'Reset your FinTrack AI password',
          text: `Hi ${user.name},\n\nReset your password here: ${url}\n\nIf you didn't ask for this, you can ignore this email.`,
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: 'Verify your email for FinTrack AI',
          text: `Hi ${user.name},\n\nConfirm your email address: ${url}`,
        }),
    },
    socialProviders: googleConfigured
      ? { google: { clientId: env.GOOGLE_CLIENT_ID ?? '', clientSecret: env.GOOGLE_CLIENT_SECRET ?? '' } }
      : {},

    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days
      updateAge: 60 * 60 * 24, // refresh the expiry at most once a day
    },
    // Serverless instances don't share memory, so rate-limit counters live in the database.
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 100 },

    databaseHooks: {
      user: { create: { after: async (user) => onUserCreated(user.id) } },
    },
  });
};

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = Auth['$Infer']['Session']['session'];
export type AuthUser = Auth['$Infer']['Session']['user'];
