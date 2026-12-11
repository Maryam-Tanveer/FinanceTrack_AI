import { AppError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import { createLinkCode, deleteLinkByUser, findLinkByUser } from '../models/telegram.model';
import { randomToken, sha256Hex } from '../utils/crypto.util';

/** Link codes are one-time and short-lived: long enough to open Telegram, short enough to be useless if leaked. */
const LINK_CODE_TTL_MS = 10 * 60 * 1000;

export interface TelegramConfig {
  botUsername?: string;
  botToken?: string;
  webhookSecret?: string;
}

export const isTelegramConfigured = (config: TelegramConfig): boolean =>
  Boolean(config.botToken && config.botUsername && config.webhookSecret);

export interface TelegramLinkStatus {
  /** False until the server has a bot token, username and webhook secret. */
  available: boolean;
  botUsername: string | null;
  linked: boolean;
  username: string | null;
  firstName: string | null;
  linkedAt: Date | null;
}

export const getTelegramLink = async (
  db: Db,
  userId: string,
  config: TelegramConfig,
): Promise<TelegramLinkStatus> => {
  const link = await findLinkByUser(db, userId);
  return {
    available: isTelegramConfigured(config),
    botUsername: config.botUsername ?? null,
    linked: Boolean(link),
    username: link?.username ?? null,
    firstName: link?.firstName ?? null,
    linkedAt: link?.linkedAt ?? null,
  };
};

/** A one-time deep link that opens the bot and links the Telegram account that taps Start. */
export const createTelegramLinkCode = async (
  db: Db,
  userId: string,
  config: TelegramConfig,
): Promise<{ url: string; expiresAt: Date }> => {
  if (!isTelegramConfigured(config) || !config.botUsername) {
    throw new AppError('TELEGRAM_NOT_CONFIGURED', 'Telegram is not set up on this server yet.', 503);
  }
  const code = randomToken(32);
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);
  await createLinkCode(db, userId, await sha256Hex(code), expiresAt);
  return { url: `https://t.me/${config.botUsername}?start=${code}`, expiresAt };
};

export const unlinkTelegram = async (db: Db, userId: string): Promise<void> => {
  await deleteLinkByUser(db, userId);
};
