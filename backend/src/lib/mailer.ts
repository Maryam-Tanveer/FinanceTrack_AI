export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export type SendEmail = (message: EmailMessage) => Promise<void>;

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  /** "Name <address>"; Gmail only allows your own address or a verified alias. */
  from: string;
}

/** Sends through an SMTP server (Gmail by default). Works on Node and on Workers with `nodejs_compat`. */
export const createSmtpSender = (config: SmtpConfig): SendEmail => {
  // Loaded on first use, so requests that send no email don't pay for it.
  let transport: Promise<{ sendMail: (mail: Record<string, unknown>) => Promise<unknown> }> | undefined;

  const getTransport = () =>
    (transport ??= import('nodemailer').then(({ default: nodemailer }) =>
      nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.port === 465, // 465 = TLS from the start; 587 = STARTTLS
        auth: { user: config.user, pass: config.password },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      }),
    ));

  return async ({ to, subject, text, html }) => {
    await (await getTransport()).sendMail({ from: config.from, to, subject, text, html });
  };
};
