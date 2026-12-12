import { z } from '@hono/zod-openapi';
import { DateTimeSchema } from './common.validator';

export const TelegramLinkSchema = z
  .object({
    available: z.boolean().openapi({ description: 'False until the server has a Telegram bot configured.' }),
    botUsername: z.string().nullable().openapi({ example: 'FinTrackAIBot' }),
    linked: z.boolean(),
    username: z.string().nullable().openapi({ description: 'Telegram @username of the linked account.' }),
    firstName: z.string().nullable(),
    linkedAt: DateTimeSchema.nullable(),
  })
  .openapi('TelegramLink');

export const TelegramLinkResponseSchema = z
  .object({ data: TelegramLinkSchema })
  .openapi('TelegramLinkResponse');

export const TelegramLinkCodeResponseSchema = z
  .object({
    data: z.object({
      url: z.url().openapi({
        description: 'Opens the bot; tapping Start links that Telegram account. One use only.',
        example: 'https://t.me/FinTrackAIBot?start=abc123',
      }),
      expiresAt: DateTimeSchema,
    }),
  })
  .openapi('TelegramLinkCodeResponse');

const TelegramUserSchema = z.looseObject({
  id: z.number().int(),
  username: z.string().optional(),
  first_name: z.string().optional(),
});

const TelegramFileSchema = z.looseObject({
  file_id: z.string(),
  file_size: z.number().int().optional(),
  mime_type: z.string().optional(),
});

/** Only the parts of a Telegram update the bot reads; everything else is ignored. */
export const TelegramUpdateSchema = z.looseObject({
  update_id: z.number().int(),
  message: z
    .looseObject({
      message_id: z.number().int(),
      chat: z.looseObject({ id: z.number().int(), type: z.string() }),
      from: TelegramUserSchema.optional(),
      text: z.string().optional(),
      caption: z.string().optional(),
      voice: TelegramFileSchema.optional(),
      audio: TelegramFileSchema.optional(),
      photo: z.array(TelegramFileSchema).optional(),
    })
    .optional(),
  callback_query: z
    .looseObject({
      id: z.string(),
      from: TelegramUserSchema,
      data: z.string().optional(),
      message: z
        .looseObject({ message_id: z.number().int(), chat: z.looseObject({ id: z.number().int() }) })
        .optional(),
    })
    .optional(),
});
