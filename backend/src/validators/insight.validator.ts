import { z } from '@hono/zod-openapi';
import { DateOnlySchema } from './common.validator';

const Totals = { income: z.int(), expense: z.int() };

const HealthPartSchema = z
  .object({
    key: z.enum(['savings', 'emergency', 'budgets', 'bills', 'debt']),
    label: z.string(),
    score: z.int().min(0).max(100),
    weight: z.int(),
    detail: z.string(),
    tip: z.string().nullable(),
  })
  .openapi('HealthPart');

export const InsightsSchema = z
  .object({
    data: z.object({
      currency: z.string(),
      today: DateOnlySchema,
      balance: z.int().openapi({ description: "Everything in the user's accounts, in their currency." }),
      thisMonth: z.object(Totals),
      averages: z
        .object({ ...Totals, months: z.int() })
        .openapi({ description: 'Average month over the last three complete months with activity.' }),
      runwayMonths: z
        .number()
        .nullable()
        .openapi({ description: 'How long the balance would last at the usual spending.' }),
      health: z.object({
        score: z.int().min(0).max(100).nullable(),
        label: z.string(),
        parts: z.array(HealthPartSchema),
      }),
      forecast: z.object({
        points: z.array(z.object({ date: DateOnlySchema, balance: z.int() })),
        bills: z.array(z.object({ date: DateOnlySchema, name: z.string(), amount: z.int() })),
        lowest: z.object({ date: DateOnlySchema, balance: z.int() }),
        end: z.int(),
        dailySpending: z.int(),
        dailyIncome: z.int(),
      }),
    }),
  })
  .openapi('Insights');

export const AskBodySchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .openapi({ example: 'Where did most of my money go this month?' }),
    history: z
      .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) }))
      .max(12)
      .optional()
      .openapi({ description: 'Earlier questions and answers in this conversation, oldest first.' }),
  })
  .openapi('AskInsight');

export const AskResponseSchema = z
  .object({ data: z.object({ answer: z.string() }) })
  .openapi('AskInsightAnswer');
