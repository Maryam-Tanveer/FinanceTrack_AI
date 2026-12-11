import { logger } from '../lib/logger';
import { createSmtpSender, type EmailMessage, type SendEmail } from '../lib/mailer';
import { type EmailContent, renderEmail } from '../utils/email-template.util';

/** Development sender: writes the email (with its links) to the log instead of sending it. */
export const logEmail: SendEmail = async ({ to, subject, text }) => {
  logger.info('Email (not sent: SMTP is not configured)', { to, subject, text });
};

const message = (to: string, subject: string, content: EmailContent): EmailMessage => ({
  to,
  subject,
  ...renderEmail(content),
});

export const verificationEmail = (to: string, name: string, url: string): EmailMessage =>
  message(to, 'Confirm your email for FinTrack AI', {
    preview: 'One click to finish setting up your account.',
    heading: 'Confirm your email',
    paragraphs: [`Hi ${name},`, 'Confirm this address to finish setting up your FinTrack AI account.'],
    action: { label: 'Confirm email', url },
    footnote: "If you didn't create an account, you can ignore this email.",
  });

export const resetPasswordEmail = (to: string, name: string, url: string): EmailMessage =>
  message(to, 'Reset your FinTrack AI password', {
    preview: 'Choose a new password for your account.',
    heading: 'Reset your password',
    paragraphs: [
      `Hi ${name},`,
      'Someone asked to reset the password for your account. The link works for one hour.',
    ],
    action: { label: 'Choose a new password', url },
    footnote: "If you didn't ask for this, you can ignore this email. Your password stays the same.",
  });

export interface EmailEnv {
  ENVIRONMENT?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  EMAIL_FROM?: string;
}

const DEFAULT_SMTP_HOST = 'smtp.gmail.com';
const DEFAULT_SMTP_PORT = 465;

let warnedMissingSmtp = false;

/** SMTP when configured; otherwise emails are only logged (fine locally, warned about in production). */
export const resolveEmailSender = (env: EmailEnv): SendEmail => {
  if (!env.SMTP_USER || !env.SMTP_PASSWORD) {
    if (env.ENVIRONMENT === 'production' && !warnedMissingSmtp) {
      warnedMissingSmtp = true;
      logger.warn('SMTP_USER / SMTP_PASSWORD are not set: emails are logged, not sent');
    }
    return logEmail;
  }
  return createSmtpSender({
    host: env.SMTP_HOST || DEFAULT_SMTP_HOST,
    port: Number(env.SMTP_PORT) || DEFAULT_SMTP_PORT,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    from: env.EMAIL_FROM || `FinTrack AI <${env.SMTP_USER}>`,
  });
};
