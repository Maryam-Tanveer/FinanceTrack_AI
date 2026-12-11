import { z } from '@hono/zod-openapi';
import {
  AmountSchema,
  BooleanQuerySchema,
  DateOnlySchema,
  DateTimeSchema,
  SignedAmountSchema,
} from './common.validator';

const NameSchema = z.string().trim().min(1).max(60).openapi({ example: 'Emergency fund' });

export const GoalSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    targetAmount: z.int(),
    savedAmount: z.int(),
    targetDate: z.string().nullable().openapi({ example: '2027-06-30' }),
    accountId: z.uuid().nullable(),
    progress: z.number().openapi({ description: 'saved ÷ target, 0–1.', example: 0.4 }),
    remaining: z.int(),
    daysLeft: z
      .int()
      .nullable()
      .openapi({ description: 'Days until the target date; negative once passed.' }),
    monthlyNeeded: z.int().nullable().openapi({ description: 'Per month to reach the target on time.' }),
    achievedAt: DateTimeSchema.nullable(),
    archivedAt: DateTimeSchema.nullable(),
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
  })
  .openapi('SavingsGoal');

export const GoalListSchema = z.object({ data: z.array(GoalSchema) }).openapi('SavingsGoalList');
export const GoalResponseSchema = z.object({ data: GoalSchema }).openapi('SavingsGoalResponse');

export const ListGoalsQuerySchema = z.object({ includeArchived: BooleanQuerySchema });

export const CreateGoalBodySchema = z
  .object({
    name: NameSchema,
    targetAmount: AmountSchema,
    savedAmount: z
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .optional()
      .openapi({ description: 'Already saved.' }),
    targetDate: DateOnlySchema.nullable().optional(),
    accountId: z
      .uuid()
      .nullable()
      .optional()
      .openapi({ description: 'Where the savings are kept (optional).' }),
  })
  .openapi('CreateSavingsGoal');

export const UpdateGoalBodySchema = z
  .object({
    name: NameSchema.optional(),
    targetAmount: AmountSchema.optional(),
    targetDate: DateOnlySchema.nullable().optional(),
    accountId: z.uuid().nullable().optional(),
    archived: z.boolean().optional(),
  })
  .openapi('UpdateSavingsGoal');

export const ContributionBodySchema = z
  .object({
    amount: SignedAmountSchema.refine((value) => value !== 0, 'Enter an amount.').openapi({
      description: 'Minor units to add; negative to withdraw.',
      example: 500000,
    }),
  })
  .openapi('GoalContribution');
