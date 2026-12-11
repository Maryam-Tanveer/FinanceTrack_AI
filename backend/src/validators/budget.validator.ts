import { z } from '@hono/zod-openapi';
import { AmountSchema, DateOnlySchema, DateTimeSchema } from './common.validator';

const ThresholdSchema = z
  .int()
  .min(1)
  .max(100)
  .openapi({ description: 'Warn when spending reaches this percentage of the budget.', example: 80 });

export const BudgetSchema = z
  .object({
    id: z.uuid(),
    categoryId: z.uuid(),
    category: z.object({ id: z.uuid(), name: z.string(), icon: z.string() }),
    amount: z.int().openapi({ description: 'Monthly budget in minor units.' }),
    alertThresholdPct: z.int(),
    spent: z.int().openapi({ description: 'Spent in this category during the month.' }),
    remaining: z.int().openapi({ description: 'Negative when over budget.' }),
    progress: z.number().openapi({ description: 'spent ÷ amount; above 1 when over budget.', example: 0.62 }),
    status: z.enum(['ok', 'warning', 'over']),
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
  })
  .openapi('Budget');

export const BudgetListSchema = z
  .object({
    data: z.array(BudgetSchema).openapi({ description: 'Most used first.' }),
    month: z.object({ from: DateTimeSchema, to: DateTimeSchema, timezone: z.string(), currency: z.string() }),
    totals: z.object({ amount: z.int(), spent: z.int(), remaining: z.int() }),
  })
  .openapi('BudgetList');

export const BudgetResponseSchema = z.object({ data: BudgetSchema }).openapi('BudgetResponse');

export const ListBudgetsQuerySchema = z.object({
  date: DateOnlySchema.optional().openapi({
    description: 'Any day in the month to show. Defaults to this month.',
  }),
});

export const CreateBudgetBodySchema = z
  .object({ categoryId: z.uuid(), amount: AmountSchema, alertThresholdPct: ThresholdSchema.default(80) })
  .openapi('CreateBudget');

export const UpdateBudgetBodySchema = z
  .object({ amount: AmountSchema.optional(), alertThresholdPct: ThresholdSchema.optional() })
  .openapi('UpdateBudget');
