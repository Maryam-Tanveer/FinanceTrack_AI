/**
 * Registers the bot's webhook and command menu with Telegram. Run once after deploying
 * (and again if the API address or the webhook secret changes):
 *
 *   npm run telegram:webhook
 *
 * Reads TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and BETTER_AUTH_URL (the public API address)
 * from .env. Set TELEGRAM_WEBHOOK_URL to override the webhook address, e.g. for a tunnel.
 */
import { createTelegramClient } from '../src/lib/telegram';

const COMMANDS = [
  { command: 'balance', description: 'Account balances' },
  { command: 'summary', description: "This month's income and spending" },
  { command: 'recent', description: 'Last 5 transactions' },
  { command: 'undo', description: 'Remove the last transaction saved here' },
  { command: 'help', description: 'How to log transactions' },
  { command: 'unlink', description: 'Disconnect this chat from your account' },
];

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set. Fill it in backend/.env (see .env.example).`);
    process.exit(1);
  }
  return value;
};

const token = required('TELEGRAM_BOT_TOKEN');
const secret = required('TELEGRAM_WEBHOOK_SECRET');
const url =
  process.env.TELEGRAM_WEBHOOK_URL ?? `${required('BETTER_AUTH_URL').replace(/\/$/, '')}/api/telegram/webhook`;

if (!url.startsWith('https://')) {
  console.error(`Telegram only delivers to https addresses, got: ${url}`);
  process.exit(1);
}

const telegram = createTelegramClient(token, { apiBase: process.env.TELEGRAM_API_BASE });
await telegram.setWebhook(url, secret);
await telegram.setCommands(COMMANDS);
console.log(`Webhook set to ${url}, and the command menu is updated.`);
