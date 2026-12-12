import { z } from 'zod';
import { resolveAiRunner } from '../lib/ai';
import { DEFAULT_AI_DAILY_LIMIT, DEFAULT_FRONTEND_URL } from './constants';
import type { AppBindings } from '../types/app.types';

/**
 * Every environment variable the backend reads. On Cloudflare these come from
 * wrangler vars/secrets; on Node/Vercel from `process.env` (locally: `.dev.vars`).
 */
export const envSchema = z.object({
  ENVIRONMENT: z.enum(['development', 'production', 'test']).default('development'),
  DEFAULT_CURRENCY: z.string().default('PKR'),
  USER_TIMEZONE: z.string().default('Asia/Karachi'),
  DATABASE_URL: z.url().optional(),

  // Auth (Better Auth)
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_URL: z.url().optional(),
  /** Comma-separated web app origins allowed to call the API with cookies. */
  FRONTEND_URL: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // Email over SMTP (Gmail by default). Without user and password, emails are only logged.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().regex(/^\d+$/).optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().optional(),

  // Workers AI over REST (only needed when not running on Cloudflare Workers)
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_AI_API_TOKEN: z.string().optional(),
  /** AI requests per user per day; past it, parsing uses the rules parser. */
  AI_DAILY_LIMIT: z.string().regex(/^\d+$/).optional(),

  /**
   * Scheduled jobs (bills, reminders, weekly summaries). Cloudflare runs them by itself; anywhere
   * else something calls `/api/jobs/run` with `Authorization: Bearer <CRON_SECRET>`.
   */
  CRON_SECRET: z.string().min(16).optional(),

  // Telegram (optional channel)
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_BOT_USERNAME: z.string().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
  /** Only for tests: a local fake of the Telegram Bot API. */
  TELEGRAM_API_BASE: z.url().optional(),
});

export type EnvVars = z.infer<typeof envSchema>;

export const parseEnv = (source: Record<string, unknown>): EnvVars => {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
};

/** Builds the same bindings object Cloudflare would inject, for Node/Vercel runtimes. */
export const createNodeBindings = (source: Record<string, unknown>): AppBindings => {
  const vars = parseEnv(source);
  return { ...vars, AI: resolveAiRunner(vars) };
};

/** AI requests per user per day. On Workers the value arrives unparsed, so it is checked here. */
export const aiDailyLimit = (env: Pick<AppBindings, 'AI_DAILY_LIMIT'>): number => {
  const value = Number(env.AI_DAILY_LIMIT);
  return env.AI_DAILY_LIMIT && Number.isInteger(value) && value >= 0 ? value : DEFAULT_AI_DAILY_LIMIT;
};

/** The web app's address for links in emails and messages: the first FRONTEND_URL origin. */
export const webAppUrl = (env: Pick<AppBindings, 'FRONTEND_URL'>): string =>
  (env.FRONTEND_URL?.split(',')[0]?.trim() || DEFAULT_FRONTEND_URL).replace(/\/$/, '');
