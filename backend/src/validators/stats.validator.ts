import { z } from '@hono/zod-openapi';
import { PERIODS } from '../utils/date.util';
import { CurrencySchema, DateTimeSchema } from './common.validator';

const DateQuerySchema = z.iso.date().optional().openapi({
  description: "A date inside the wanted period (YYYY-MM-DD). Defaults to today in the user's timezone.",
  example: '2026-12-12',
});
const CurrencyQuerySchema = CurrencySchema.optional().openapi({
  description: "Only transactions in this currency are counted. Defaults to the user's currency.",
});

const TotalsShape = {
  income: z.int(),
  expense: z.int(),
  net: z.int().openapi({ description: 'income − expense' }),
  count: z.int().openapi({ description: 'Number of transactions.' }),
};
const RangeShape = { from: DateTimeSchema, to: DateTimeSchema.openapi({ description: 'Exclusive end.' }) };

const CategoryShareSchema = z
  .object({
    categoryId: z.uuid().nullable(),
    name: z.string(),
    icon: z.string().nullable(),
    amount: z.int(),
    count: z.int(),
    share: z.number().openapi({ description: "Fraction of the type's total (0–1).", example: 0.32 }),
  })
  .openapi('CategoryShare');

export const SummaryQuerySchema = z.object({
  period: z.enum(PERIODS).default('month'),
  date: DateQuerySchema,
  currency: CurrencyQuerySchema,
});

export const SummaryResponseSchema = z
  .object({
    data: z.object({
      period: z.enum(PERIODS),
      timezone: z.string().openapi({ example: 'Asia/Karachi' }),
      currency: z.string(),
      ...RangeShape,
      ...TotalsShape,
      savingsRate: z.number().nullable().openapi({ description: 'net ÷ income; null without income.' }),
      previous: z.object({ ...RangeShape, ...TotalsShape }),
      change: z
        .object({ income: z.number().nullable(), expense: z.number().nullable() })
        .openapi({ description: 'Change against the previous period (0.25 = +25%).' }),
      categories: z.object({ expense: z.array(CategoryShareSchema), income: z.array(CategoryShareSchema) }),
    }),
  })
  .openapi('CashflowSummary');

/** Upper bound per interval keeps a single request small. */
export const MAX_TREND_BUCKETS = 120;

export const TrendQuerySchema = z.object({
  interval: z.enum(PERIODS).default('month'),
  count: z.coerce.number().int().min(1).max(MAX_TREND_BUCKETS).default(6),
  date: DateQuerySchema,
  currency: CurrencyQuerySchema,
});

export const TrendResponseSchema = z
  .object({
    data: z.object({
      interval: z.enum(PERIODS),
      timezone: z.string(),
      currency: z.string(),
      buckets: z.array(z.object({ ...RangeShape, ...TotalsShape })).openapi({
        description: 'Oldest first; the last bucket contains `date`.',
      }),
    }),
  })
  .openapi('CashflowTrend');
