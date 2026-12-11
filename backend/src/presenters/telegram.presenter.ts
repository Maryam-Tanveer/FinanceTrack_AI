import type { TelegramLinkStatus } from '../services/telegram-link.service';
import { isoOrNull } from './common.presenter';

export const presentTelegramLink = (status: TelegramLinkStatus) => ({
  ...status,
  linkedAt: isoOrNull(status.linkedAt),
});

export const presentTelegramLinkCode = ({ url, expiresAt }: { url: string; expiresAt: Date }) => ({
  url,
  expiresAt: expiresAt.toISOString(),
});
