import { z } from '@hono/zod-openapi';
import { TRANSACTION_SOURCES, TRANSACTION_TYPES } from '../types/domain.types';
import { AmountSchema, CurrencySchema, DateTimeSchema } from './common.validator';

const NoteSchema = z.string().trim().max(500).nullable().openapi({ example: 'Lunch with the team' });
const TagsSchema = z
  .array(z.string().trim().min(1).max(30))
  .max(10)
  .openapi({ example: ['work'] });

export const TransactionSchema = z
  .object({
    id: z.uuid(),
    type: z.enum(TRANSACTION_TYPES),
    amount: z.int().openapi({ description: 'Minor units, always positive. Direction comes from `type`.' }),
    currency: z.string(),
    originalAmount: z.int().nullable(),
    originalCurrency: z.string().nullable(),
    exchangeRate: z.number().nullable(),
    accountId: z.uuid(),
    toAccountId: z.uuid().nullable(),
    categoryId: z.uuid().nullable(),
    personId: z.uuid().nullable(),
    recurringBillId: z.uuid().nullable(),
    note: z.string().nullable(),
    tags: z.array(z.string()),
    occurredAt: DateTimeSchema,
    source: z.enum(TRANSACTION_SOURCES),
    rawInput: z.string().nullable(),
    aiConfidence: z.number().nullable(),
    deletedAt: DateTimeSchema.nullable(),
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
  })
  .openapi('Transaction');

export const TransactionResponseSchema = z.object({ data: TransactionSchema }).openapi('TransactionResponse');

export const TransactionPageSchema = z
  .object({
    data: z.array(TransactionSchema),
    nextCursor: z.uuid().nullable().openapi({ description: 'Pass as `cursor` to get the next page.' }),
  })
  .openapi('TransactionPage');

export const ListTransactionsQuerySchema = z.object({
  from: DateTimeSchema.optional().openapi({ description: 'Inclusive start (occurredAt).' }),
  to: DateTimeSchema.optional().openapi({ description: 'Exclusive end (occurredAt).' }),
  type: z.enum(TRANSACTION_TYPES).optional(),
  accountId: z.uuid().optional().openapi({ description: 'Transactions from or to this account.' }),
  categoryId: z.uuid().optional(),
  personId: z.uuid().optional(),
  search: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .openapi({ description: 'Searches the note and original text.' }),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const foreignCurrencyFields = {
  originalAmount: AmountSchema.nullable().optional(),
  originalCurrency: CurrencySchema.nullable().optional(),
  exchangeRate: z.number().positive().max(1_000_000).nullable().optional(),
};

export const CreateTransactionBodySchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    amount: AmountSchema,
    accountId: z.uuid(),
    toAccountId: z.uuid().nullable().optional().openapi({ description: 'Required for TRANSFER.' }),
    categoryId: z.uuid().nullable().optional().openapi({ description: 'EXPENSE and INCOME only.' }),
    personId: z
      .uuid()
      .nullable()
      .optional()
      .openapi({ description: 'Required for LEND, BORROW and DEBT_*.' }),
    note: NoteSchema.optional(),
    tags: TagsSchema.optional(),
    occurredAt: DateTimeSchema.optional().openapi({ description: 'Defaults to now.' }),
    source: z.enum(TRANSACTION_SOURCES).optional(),
    rawInput: z.string().max(1000).nullable().optional(),
    aiConfidence: z.number().min(0).max(1).nullable().optional(),
    ...foreignCurrencyFields,
  })
  .openapi('CreateTransaction');

export const UpdateTransactionBodySchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES).optional(),
    amount: AmountSchema.optional(),
    accountId: z.uuid().optional(),
    toAccountId: z.uuid().nullable().optional(),
    categoryId: z.uuid().nullable().optional(),
    personId: z.uuid().nullable().optional(),
    note: NoteSchema.optional(),
    tags: TagsSchema.optional(),
    occurredAt: DateTimeSchema.optional(),
    ...foreignCurrencyFields,
  })
  .openapi('UpdateTransaction');
