import { logger } from '../lib/logger';
import type { SendEmail } from '../lib/mailer';
import type { TelegramClient } from '../lib/telegram';
import type { RecipientRecord } from '../models/user.model';
import { renderEmail } from '../utils/email-template.util';
import type { NotificationMessage } from '../utils/notification-text.util';

export interface NotificationChannels {
  sendEmail: SendEmail;
  /** null when the server has no Telegram bot. */
  telegram: TelegramClient | null;
  /** The web app, for links in messages. */
  appUrl: string;
  /** Only verified addresses get email in production, so nobody can be mailed through someone else's sign-up. */
  verifiedEmailOnly: boolean;
}

/** Reminders go by email (if the user wants them) and to Telegram (if linked); the summary only by email. */
export type NotificationKind = 'reminder' | 'digest';

export interface Delivery {
  email: boolean;
  telegram: boolean;
}

/** Which channels a message of this kind goes to for this user. */
export const deliveryPlan = (
  recipient: Pick<RecipientRecord, 'email' | 'emailVerified' | 'settings' | 'telegramLink'>,
  kind: NotificationKind,
  { hasTelegram, verifiedEmailOnly }: { hasTelegram: boolean; verifiedEmailOnly: boolean },
): Delivery => {
  const wantsEmail = kind === 'digest' ? recipient.settings?.emailDigest : recipient.settings?.emailReminders;
  return {
    email: Boolean(wantsEmail && recipient.email && (recipient.emailVerified || !verifiedEmailOnly)),
    telegram: kind === 'reminder' && hasTelegram && Boolean(recipient.telegramLink),
  };
};

/**
 * Sends one message to one user. A failing channel is logged and doesn't stop the other; the
 * result says what actually went out.
 */
export const deliver = async (
  channels: NotificationChannels,
  recipient: RecipientRecord,
  message: NotificationMessage,
  kind: NotificationKind,
): Promise<Delivery> => {
  const plan = deliveryPlan(recipient, kind, {
    hasTelegram: channels.telegram !== null,
    verifiedEmailOnly: channels.verifiedEmailOnly,
  });
  const sent: Delivery = { email: false, telegram: false };
  if (plan.email) {
    try {
      await channels.sendEmail({
        to: recipient.email,
        subject: message.subject,
        ...renderEmail(message.email),
      });
      sent.email = true;
    } catch (error) {
      logger.error('Notification email failed', error, { userId: recipient.id, kind });
    }
  }
  if (plan.telegram && channels.telegram && recipient.telegramLink) {
    try {
      await channels.telegram.sendMessage(recipient.telegramLink.chatId, message.telegram);
      sent.telegram = true;
    } catch (error) {
      logger.error('Notification Telegram message failed', error, { userId: recipient.id, kind });
    }
  }
  return sent;
};
