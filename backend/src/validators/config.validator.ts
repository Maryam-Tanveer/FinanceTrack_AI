import { z } from '@hono/zod-openapi';

export const PublicConfigSchema = z
  .object({
    googleSignIn: z.boolean().openapi({ description: 'Whether "Continue with Google" is available.' }),
    emailVerificationRequired: z
      .boolean()
      .openapi({ description: 'Whether new accounts must verify their email before signing in.' }),
    telegramBot: z
      .string()
      .nullable()
      .openapi({ description: 'The Telegram bot username, or null when the bot is not set up.' }),
  })
  .openapi('PublicConfig');
