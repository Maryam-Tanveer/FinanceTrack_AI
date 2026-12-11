import { z } from '@hono/zod-openapi';
import { BILL_FREQUENCIES } from '../types/domain.types';
import { AmountSchema, BooleanQuerySchema, DateOnlySchema, DateTimeSchema } from './common.validator';
import { TransactionSchema } from './transaction.validator';

const NameSchema = z.string().trim().min(1).max(60).openapi({ example: 'K-Electric' });
const RemindSchema = z.int().min(0).max(30).openapi({ description: 'Days before the due date to remind.' });

export const BillSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    amount: z.int(),
    frequency: z.enum(BILL_FREQUENCIES),
    nextDueOn: z.string().openapi({ description: "Due day in the user's timezone.", example: '2027-01-05' }),
    daysUntilDue: z.int().openapi({ description: 'Negative when overdue.' }),
    status: z.enum(['overdue', 'due-soon', 'upcoming']),
    monthlyCost: z.int().openapi({ description: 'Average cost per month in minor units.' }),
    remindDaysBefore: z.int(),
    autoLog: z.boolean().openapi({ description: 'Log the payment automatically on the due date.' }),
    accountId: z.uuid().nullable(),
    categoryId: z.uuid().nullable(),
    isActive: z.boolean(),
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
  })
  .openapi('RecurringBill');

export const BillListSchema = z
  .object({
    data: z.array(BillSchema).openapi({ description: 'Soonest due first.' }),
    totals: z.object({ monthlyCost: z.int(), dueSoon: z.int(), overdue: z.int() }),
  })
  .openapi('RecurringBillList');

export const BillResponseSchema = z.object({ data: BillSchema }).openapi('RecurringBillResponse');

export const ListBillsQuerySchema = z.object({ includeInactive: BooleanQuerySchema });

export const CreateBillBodySchema = z
  .object({
    name: NameSchema,
    amount: AmountSchema,
    frequency: z.enum(BILL_FREQUENCIES).default('MONTHLY'),
    nextDueOn: DateOnlySchema,
    remindDaysBefore: RemindSchema.default(3),
    autoLog: z.boolean().default(false),
    accountId: z.uuid().nullable().optional(),
    categoryId: z.uuid().nullable().optional(),
  })
  .openapi('CreateRecurringBill');

export const UpdateBillBodySchema = z
  .object({
    name: NameSchema.optional(),
    amount: AmountSchema.optional(),
    frequency: z.enum(BILL_FREQUENCIES).optional(),
    nextDueOn: DateOnlySchema.optional(),
    remindDaysBefore: RemindSchema.optional(),
    autoLog: z.boolean().optional(),
    accountId: z.uuid().nullable().optional(),
    categoryId: z.uuid().nullable().optional(),
    isActive: z.boolean().optional().openapi({ description: 'false pauses the bill.' }),
  })
  .openapi('UpdateRecurringBill');

export const PayBillBodySchema = z
  .object({
    amount: AmountSchema.optional().openapi({ description: "Defaults to the bill's amount." }),
    accountId: z.uuid().optional().openapi({ description: "Defaults to the bill's account." }),
    occurredAt: DateTimeSchema.optional(),
    note: z.string().trim().max(500).optional(),
  })
  .openapi('PayRecurringBill');

export const PayBillResponseSchema = z
  .object({ data: z.object({ transaction: TransactionSchema, bill: BillSchema }) })
  .openapi('PayRecurringBillResult');
