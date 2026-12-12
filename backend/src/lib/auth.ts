import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { DEFAULT_FRONTEND_URL } from '../config/constants';
import { resetPasswordEmail, verificationEmail } from '../services/email.service';
import type { SendEmail } from './mailer';
import type { AppBindings } from '../types/app.types';
import type { Db } from './prisma';
import { detectRuntime } from '../utils/runtime.util';

export interface AuthDependencies {
  env: AppBindings;
  db: Db;
  sendEmail: SendEmail;
  /** Runs once after a user row is created (settings, default categories). */
  onUserCreated: (userId: string) => Promise<void>;
  /** Runs just before a user deletes their account (hands their groups over to someone else). */
  beforeUserDeleted: (userId: string) => Promise<void>;
}

/**
 * Where the client's IP comes from, for per-client rate limits. Only headers the platform sets
 * itself (replacing anything the client sent): Cloudflare's `cf-connecting-ip`, and on Vercel
 * `x-real-ip`. Without one, every visitor would share a single rate-limit bucket.
 */
const clientIpHeaders = (): string[] => (detectRuntime() === 'node' ? ['x-real-ip'] : ['cf-connecting-ip']);

export const parseOrigins = (value: string | undefined): string[] =>
  (value ?? DEFAULT_FRONTEND_URL)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

/**
 * Better Auth instance. Built per request because the database client is per request
 * on Cloudflare Workers. Mounted at `/api/auth/*`.
 */
export const createAuth = ({ env, db, sendEmail, onUserCreated, beforeUserDeleted }: AuthDependencies) => {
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
    // Someone who signed up with email and later uses "Continue with Google" for the same
    // (Google-verified) address lands in the same account instead of getting a second one.
    account: {
      modelName: 'authAccount',
      accountLinking: { enabled: true, trustedProviders: ['google'] },
    },
    advanced: { database: { generateId: false }, ipAddress: { ipAddressHeaders: clientIpHeaders() } },

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      requireEmailVerification: isProduction,
      resetPasswordTokenExpiresIn: 60 * 60, // matches "the link works for one hour" in the email
      sendResetPassword: ({ user, url }) => sendEmail(resetPasswordEmail(user.email, user.name, url)),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }) => sendEmail(verificationEmail(user.email, user.name, url)),
    },
    // Google sign-in turns on once both credentials are set. The redirect URI to register in
    // Google Cloud is `${BETTER_AUTH_URL}/api/auth/callback/google`.
    socialProviders: googleConfigured
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID ?? '',
            clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
            prompt: 'select_account',
          },
        }
      : {},

    // Deleting the account removes every row the user owns (the database cascades from users).
    // Better Auth asks for the password, or for a sign-in within the last day when there is none.
    // Shared groups outlive them: each one they own is handed to another member first.
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => beforeUserDeleted(user.id),
      },
    },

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
