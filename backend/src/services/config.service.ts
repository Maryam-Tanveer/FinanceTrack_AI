import type { AppBindings } from '../types/app.types';
import { isTelegramConfigured } from './telegram-link.service';

/** What the web app needs to know about this deployment before anyone signs in. No secrets. */
export const getPublicConfig = (env: AppBindings) => {
  const telegram = {
    botToken: env.TELEGRAM_BOT_TOKEN,
    botUsername: env.TELEGRAM_BOT_USERNAME,
    webhookSecret: env.TELEGRAM_WEBHOOK_SECRET,
  };
  return {
    googleSignIn: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    emailVerificationRequired: env.ENVIRONMENT === 'production',
    telegramBot: isTelegramConfigured(telegram) ? (env.TELEGRAM_BOT_USERNAME ?? null) : null,
    ai: Boolean(env.AI),
  };
};
