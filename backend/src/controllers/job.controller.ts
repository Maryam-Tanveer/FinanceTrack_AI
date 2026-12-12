import type { Context } from 'hono';
import { webAppUrl } from '../config/env.config';
import { AppError, UnauthorizedError } from '../errors/app.error';
import { createPrismaClient } from '../lib/prisma';
import { createTelegramClient } from '../lib/telegram';
import { resolveEmailSender } from '../services/email.service';
import { type JobReport, runScheduledJobs } from '../services/job.service';
import type { NotificationChannels } from '../services/notification.service';
import type { AppBindings, AppEnv } from '../types/app.types';
import { safeEqual } from '../utils/crypto.util';

const notificationChannels = (env: AppBindings): NotificationChannels => ({
  sendEmail: resolveEmailSender(env),
  telegram: env.TELEGRAM_BOT_TOKEN
    ? createTelegramClient(env.TELEGRAM_BOT_TOKEN, { apiBase: env.TELEGRAM_API_BASE })
    : null,
  appUrl: webAppUrl(env),
  verifiedEmailOnly: env.ENVIRONMENT === 'production',
});

/**
 * `GET|POST /api/jobs/run`: runs the scheduled jobs once. For hosts without Cloudflare's cron
 * (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`), and for running them by hand.
 */
export const runJobsHandler = async (c: Context<AppEnv>) => {
  const secret = c.env.CRON_SECRET;
  if (!secret) throw new AppError('JOBS_NOT_CONFIGURED', 'CRON_SECRET is not set on this server.', 503);
  if (!safeEqual(c.req.header('authorization') ?? '', `Bearer ${secret}`)) {
    throw new UnauthorizedError('Send the job secret as a Bearer token.');
  }
  const report = await runScheduledJobs({
    db: c.get('db'),
    channels: notificationChannels(c.env),
    now: new Date(),
  });
  return c.json({ data: report }, 200);
};

/** Cloudflare's cron trigger: same jobs, with a database client of its own. */
export const runScheduledFromCron = async (env: AppBindings): Promise<JobReport> => {
  const db = createPrismaClient(env.DATABASE_URL);
  try {
    return await runScheduledJobs({ db, channels: notificationChannels(env), now: new Date() });
  } finally {
    await db.$disconnect();
  }
};
