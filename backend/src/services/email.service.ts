import { logger } from '../lib/logger';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export type SendEmail = (message: EmailMessage) => Promise<void>;

/**
 * Development sender: writes the email (including verification/reset links) to the log.
 * A real provider (Cloudflare Email Service or Resend) replaces this before launch.
 */
export const logEmail: SendEmail = async (message) => {
  logger.info('Email (development: not sent)', { ...message });
};
