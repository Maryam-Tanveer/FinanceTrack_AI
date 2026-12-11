import type { RouteHandler } from '@hono/zod-openapi';
import type { Context } from 'hono';
import { aiDailyLimit } from '../config/env.config';
import { createTelegramClient } from '../lib/telegram';
import { logger } from '../lib/logger';
import { presentTelegramLink, presentTelegramLinkCode } from '../presenters/telegram.presenter';
import type {
  createTelegramLinkRoute,
  deleteTelegramLinkRoute,
  getTelegramLinkRoute,
} from '../routes/telegram.routes';
import { handleTelegramUpdate } from '../services/telegram-bot.service';
import {
  createTelegramLinkCode,
  getTelegramLink,
  isTelegramConfigured,
  type TelegramConfig,
  unlinkTelegram,
} from '../services/telegram-link.service';
import type { AppBindings, AppEnv, AuthedEnv } from '../types/app.types';
import { safeEqual } from '../utils/crypto.util';
import { TelegramUpdateSchema } from '../validators/telegram.validator';

const telegramConfig = (env: AppBindings): TelegramConfig => ({
  botToken: env.TELEGRAM_BOT_TOKEN,
  botUsername: env.TELEGRAM_BOT_USERNAME?.replace(/^@/, ''),
  webhookSecret: env.TELEGRAM_WEBHOOK_SECRET,
});

/** The web app address shown in bot messages: the first FRONTEND_URL origin, else the API's own. */
const appUrl = (env: AppBindings) =>
  env.FRONTEND_URL?.split(',')[0]?.trim() || env.BETTER_AUTH_URL || 'the FinTrack AI web app';

export const getTelegramLinkHandler: RouteHandler<typeof getTelegramLinkRoute, AuthedEnv> = async (c) => {
  const status = await getTelegramLink(c.get('db'), c.get('user').id, telegramConfig(c.env));
  return c.json({ data: presentTelegramLink(status) }, 200);
};

export const createTelegramLinkHandler: RouteHandler<typeof createTelegramLinkRoute, AuthedEnv> = async (
  c,
) => {
  const code = await createTelegramLinkCode(c.get('db'), c.get('user').id, telegramConfig(c.env));
  return c.json({ data: presentTelegramLinkCode(code) }, 201);
};

export const deleteTelegramLinkHandler: RouteHandler<typeof deleteTelegramLinkRoute, AuthedEnv> = async (
  c,
) => {
  await unlinkTelegram(c.get('db'), c.get('user').id);
  return c.body(null, 204);
};

/**
 * Receives updates from Telegram. Only calls carrying the webhook secret are accepted. Errors are
 * logged and still answered with 200: otherwise Telegram retries the same update again and again.
 */
export const telegramWebhookHandler = async (c: Context<AppEnv>) => {
  const config = telegramConfig(c.env);
  if (!isTelegramConfigured(config) || !config.botToken || !config.webhookSecret) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  }
  const secret = c.req.header('X-Telegram-Bot-Api-Secret-Token') ?? '';
  if (!safeEqual(secret, config.webhookSecret)) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'Invalid webhook secret' } }, 401);
  }

  const parsed = TelegramUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ ok: true }, 200);

  const telegram = createTelegramClient(config.botToken, { apiBase: c.env.TELEGRAM_API_BASE });
  try {
    await handleTelegramUpdate(
      {
        db: c.get('db'),
        telegram,
        ai: { ai: c.env.AI, dailyLimit: aiDailyLimit(c.env) },
        appUrl: appUrl(c.env),
      },
      parsed.data,
    );
  } catch (error) {
    logger.error('Telegram update failed', error, { updateId: parsed.data.update_id });
  }
  return c.json({ ok: true }, 200);
};
