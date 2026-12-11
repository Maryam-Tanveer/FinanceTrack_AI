import { z } from '@hono/zod-openapi';
import { ACCOUNT_TYPES } from '../types/domain.types';
import { BooleanQuerySchema, CurrencySchema, DateTimeSchema, SignedAmountSchema } from './common.validator';

const NameSchema = z.string().trim().min(1).max(50).openapi({ example: 'JazzCash' });
const InstitutionSchema = z
  .string()
  .regex(/^[a-z0-9-]{2,40}$/, 'Use a provider key like "jazzcash" or "meezan".')
  .nullable()
  .openapi({ example: 'jazzcash' });
const Last4Schema = z
  .string()
  .regex(/^\d{4}$/, 'Only the last 4 digits are stored.')
  .nullable()
  .openapi({ example: '4821' });

export const AccountSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    type: z.enum(ACCOUNT_TYPES),
    institution: z.string().nullable(),
    currency: z.string(),
    openingBalance: z.int(),
    balance: z.int().openapi({ description: 'Current balance in minor units.' }),
    numberLast4: z.string().nullable(),
    sortOrder: z.int(),
    archivedAt: DateTimeSchema.nullable(),
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
  })
  .openapi('Account');

export const AccountListSchema = z
  .object({
    data: z.array(AccountSchema),
    totals: z.record(z.string(), z.int()).openapi({
      description: 'Total balance per currency (archived accounts excluded).',
      example: { PKR: 2500000 },
    }),
  })
  .openapi('AccountList');

export const AccountResponseSchema = z.object({ data: AccountSchema }).openapi('AccountResponse');

export const ListAccountsQuerySchema = z.object({ includeArchived: BooleanQuerySchema });

export const CreateAccountBodySchema = z
  .object({
    name: NameSchema,
    type: z.enum(ACCOUNT_TYPES),
    institution: InstitutionSchema.optional(),
    currency: CurrencySchema.optional().openapi({ description: "Defaults to the user's currency." }),
    openingBalance: SignedAmountSchema.default(0),
    numberLast4: Last4Schema.optional(),
  })
  .openapi('CreateAccount');

export const UpdateAccountBodySchema = z
  .object({
    name: NameSchema.optional(),
    type: z.enum(ACCOUNT_TYPES).optional(),
    institution: InstitutionSchema.optional(),
    openingBalance: SignedAmountSchema.optional(),
    numberLast4: Last4Schema.optional(),
    sortOrder: z.int().min(0).max(10_000).optional(),
    archived: z.boolean().optional(),
  })
  .openapi('UpdateAccount');
