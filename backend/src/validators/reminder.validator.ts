import { z } from '@hono/zod-openapi';
import { BooleanQuerySchema, DateTimeSchema } from './common.validator';

const TextSchema = z.string().trim().min(1).max(200).openapi({ example: 'Pay the committee installment' });

export const ReminderSchema = z
  .object({
    id: z.uuid(),
    text: z.string(),
    dueAt: DateTimeSchema,
    sentAt: DateTimeSchema.nullable().openapi({
      description: 'When the reminder was delivered; null while pending.',
    }),
    createdAt: DateTimeSchema,
  })
  .openapi('Reminder');

export const ReminderListSchema = z.object({ data: z.array(ReminderSchema) }).openapi('ReminderList');
export const ReminderResponseSchema = z.object({ data: ReminderSchema }).openapi('ReminderResponse');

export const ListRemindersQuerySchema = z.object({
  includeSent: BooleanQuerySchema.openapi({ description: 'Include reminders already delivered.' }),
});

export const CreateReminderBodySchema = z
  .object({ text: TextSchema, dueAt: DateTimeSchema })
  .openapi('CreateReminder');

export const UpdateReminderBodySchema = z
  .object({ text: TextSchema.optional(), dueAt: DateTimeSchema.optional() })
  .openapi('UpdateReminder');
