import { z } from '@hono/zod-openapi';
import { ACCENT_PRESETS, CORNER_PRESETS, THEME_MODES } from '../config/constants';
import { resolveTimezone } from '../utils/date.util';
import { isRaastId, normalizeRaastId } from '../utils/raast.util';
import { CurrencySchema, DateTimeSchema } from './common.validator';

export const UserSettingsSchema = z
  .object({
    currency: z.string(),
    timezone: z.string(),
    locale: z.string(),
    themeMode: z.enum(THEME_MODES),
    accentColor: z.enum(ACCENT_PRESETS),
    cornerStyle: z.enum(CORNER_PRESETS),
    emailDigest: z.boolean().openapi({ description: 'Weekly summary email.' }),
    emailReminders: z.boolean().openapi({ description: 'Bill and personal reminders by email.' }),
    raastId: z.string().nullable(),
    onboardingCompletedAt: DateTimeSchema.nullable(),
  })
  .openapi('UserSettings');

export const MeSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    email: z.email(),
    emailVerified: z.boolean(),
    image: z.string().nullable(),
    createdAt: DateTimeSchema,
    settings: UserSettingsSchema,
  })
  .openapi('Me');

export const MeResponseSchema = z.object({ data: MeSchema }).openapi('MeResponse');
export const UserSettingsResponseSchema = z
  .object({ data: UserSettingsSchema })
  .openapi('UserSettingsResponse');

const TimezoneSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => resolveTimezone(value, '') === value, 'Use an IANA timezone, e.g. Asia/Karachi.')
  .openapi({ example: 'Asia/Karachi' });

const RaastIdSchema = z
  .string()
  .max(40)
  .refine(
    (value) => isRaastId(normalizeRaastId(value)),
    'Use your Raast-linked mobile number (03XX XXXXXXX) or IBAN (PK…).',
  )
  .nullable()
  .openapi({
    example: '0300 1234567',
    description: 'A mobile number or IBAN; spaces and dashes are removed. null clears it.',
  });

export const UpdateSettingsBodySchema = z
  .object({
    currency: CurrencySchema,
    timezone: TimezoneSchema,
    themeMode: z.enum(THEME_MODES),
    accentColor: z.enum(ACCENT_PRESETS),
    cornerStyle: z.enum(CORNER_PRESETS),
    emailDigest: z.boolean(),
    emailReminders: z.boolean(),
    raastId: RaastIdSchema,
    onboardingCompleted: z
      .boolean()
      .openapi({ description: 'true marks onboarding as done (now); false resets it.' }),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Send at least one setting to change.')
  .openapi('UpdateSettingsBody');

export type UpdateSettingsBody = z.infer<typeof UpdateSettingsBodySchema>;
