import { z } from '@hono/zod-openapi';
import { TRANSACTION_TYPES } from '../types/domain.types';
import { DRAFT_FIELDS } from '../utils/draft.util';
import { DateTimeSchema } from './common.validator';

export const ParseBodySchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .openapi({ example: 'kal 1.5k ka petrol jazzcash se, aur Ali ko 2000 udhaar diye' }),
  })
  .openapi('ParseRequest');

const DraftSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    amount: z
      .int()
      .nullable()
      .openapi({ description: "Minor units in the account's currency; null if unknown." }),
    currency: z.string(),
    originalAmount: z.int().nullable().openapi({
      description: 'Amount as written when it is in another currency than the account. Not converted.',
    }),
    originalCurrency: z.string().nullable(),
    accountId: z.uuid().nullable(),
    toAccountId: z.uuid().nullable(),
    categoryId: z.uuid().nullable(),
    personId: z.uuid().nullable(),
    personName: z
      .string()
      .nullable()
      .openapi({ description: "A person named in the message who isn't saved yet; offer to add them." }),
    note: z.string().nullable(),
    occurredAt: DateTimeSchema,
    rawInput: z.string(),
    aiConfidence: z.number().min(0).max(1),
    missing: z
      .array(z.enum(DRAFT_FIELDS))
      .openapi({ description: 'Fields the user must fill in before the draft can be saved.' }),
  })
  .openapi('TransactionDraft');

export const ParseResponseSchema = z
  .object({
    data: z.object({
      source: z
        .enum(['ai', 'rules'])
        .openapi({ description: 'Whether Workers AI or the rules parser read it.' }),
      aiLimitReached: z.boolean().openapi({
        description: "True when today's AI allowance is used up and the rules parser answered instead.",
      }),
      drafts: z.array(DraftSchema),
    }),
  })
  .openapi('ParseResult');
