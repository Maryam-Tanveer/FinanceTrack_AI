import { z } from '@hono/zod-openapi';
import { BooleanQuerySchema, DateTimeSchema } from './common.validator';

const NameSchema = z.string().trim().min(1).max(60).openapi({ example: 'Ali Khan' });
const AliasesSchema = z
  .array(z.string().max(60))
  .max(10)
  .openapi({ description: 'Other names the AI should match.', example: ['Ali bhai'] });
const PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 -]{6,19}$/, 'Enter a valid phone number.')
  .nullable()
  .openapi({ example: '+92 300 1234567' });
const NoteSchema = z.string().trim().max(500).nullable();

const CurrencyAmountsSchema = z.record(z.string(), z.int());

export const PersonSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    aliases: z.array(z.string()),
    phone: z.string().nullable(),
    note: z.string().nullable(),
    balances: CurrencyAmountsSchema.openapi({
      description:
        'Balance per currency in minor units. Positive: they owe you. Negative: you owe them. Settled currencies are omitted.',
      example: { PKR: 500000 },
    }),
    archivedAt: DateTimeSchema.nullable(),
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
  })
  .openapi('Person');

export const PersonListSchema = z
  .object({
    data: z.array(PersonSchema),
    totals: z.object({
      owedToYou: CurrencyAmountsSchema.openapi({ example: { PKR: 750000 } }),
      youOwe: CurrencyAmountsSchema.openapi({ example: { PKR: 200000 } }),
    }),
  })
  .openapi('PersonList');

export const PersonResponseSchema = z.object({ data: PersonSchema }).openapi('PersonResponse');

export const ListPersonsQuerySchema = z.object({ includeArchived: BooleanQuerySchema });

export const CreatePersonBodySchema = z
  .object({
    name: NameSchema,
    aliases: AliasesSchema.optional(),
    phone: PhoneSchema.optional(),
    note: NoteSchema.optional(),
  })
  .openapi('CreatePerson');

export const UpdatePersonBodySchema = z
  .object({
    name: NameSchema.optional(),
    aliases: AliasesSchema.optional(),
    phone: PhoneSchema.optional(),
    note: NoteSchema.optional(),
    archived: z.boolean().optional(),
  })
  .openapi('UpdatePerson');
