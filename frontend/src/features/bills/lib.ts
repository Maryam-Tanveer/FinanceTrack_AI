import { z } from 'zod';
import type { Schemas } from '@/lib/api-types';
import { optionalId, positiveMoney } from '@/lib/form-fields';
import { toAmountInput } from '@/lib/money';

export type Bill = Schemas['RecurringBill'];
export type BillFrequency = Bill['frequency'];
export type BillStatus = Bill['status'];

export const FREQUENCY_OPTIONS: readonly { value: BillFrequency; label: string }[] = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'YEARLY', label: 'Yearly' },
];

/** "Rs 4,500 a month" */
export const PER_PERIOD: Record<BillFrequency, string> = {
  WEEKLY: 'a week',
  MONTHLY: 'a month',
  YEARLY: 'a year',
};

/** "Due today", "Due in 3 days", "2 days overdue". */
export const dueLabel = (daysUntilDue: number): string => {
  if (daysUntilDue === 0) return 'Due today';
  if (daysUntilDue === 1) return 'Due tomorrow';
  if (daysUntilDue > 1) return `Due in ${daysUntilDue} days`;
  return daysUntilDue === -1 ? '1 day overdue' : `${-daysUntilDue} days overdue`;
};

/** Active bills (already soonest first from the API) and paused ones. */
export const splitBills = (bills: readonly Bill[]): { active: Bill[]; paused: Bill[] } => ({
  active: bills.filter((bill) => bill.isActive),
  paused: bills.filter((bill) => !bill.isActive),
});

/** Bills due within `days` (or overdue), for the dashboard. */
export const upcomingBills = (bills: readonly Bill[], days = 14, limit = 4): Bill[] =>
  bills.filter((bill) => bill.isActive && bill.daysUntilDue <= days).slice(0, limit);

export const billFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Give the bill a name.').max(60, 'Use 60 characters or fewer.'),
    amount: positiveMoney('Enter the usual amount, like 4,500.'),
    frequency: z.enum(['WEEKLY', 'MONTHLY', 'YEARLY']),
    nextDueOn: z.iso.date('Pick the next due date.'),
    remindDaysBefore: z.string().transform(Number),
    accountId: optionalId,
    categoryId: optionalId,
    autoLog: z.boolean(),
  })
  .refine((values) => !values.autoLog || values.accountId, {
    message: 'Choose the account it is paid from to log it automatically.',
    path: ['accountId'],
  });

export type BillFormInput = z.input<typeof billFormSchema>;
export type BillFormOutput = z.output<typeof billFormSchema>;

export const REMIND_OPTIONS = [0, 1, 2, 3, 5, 7, 14] as const;

export const billFormDefaults = (bill: Bill | undefined, today: string): BillFormInput => ({
  name: bill?.name ?? '',
  amount: bill ? toAmountInput(bill.amount) : '',
  frequency: bill?.frequency ?? 'MONTHLY',
  nextDueOn: bill?.nextDueOn ?? today,
  remindDaysBefore: String(bill?.remindDaysBefore ?? 3),
  accountId: bill?.accountId ?? '',
  categoryId: bill?.categoryId ?? '',
  autoLog: bill?.autoLog ?? false,
});

export const payFormSchema = z.object({
  amount: positiveMoney(),
  accountId: z.string().min(1, 'Pick the account you paid from.'),
  date: z.iso.date('Pick a date.'),
});

export type PayFormInput = z.input<typeof payFormSchema>;
export type PayFormOutput = z.output<typeof payFormSchema>;

/** For a new bill, the "Bills & Utilities" category (or a renamed one like it), if there is one. */
export const defaultBillCategoryId = (categories: readonly Schemas['Category'][]): string =>
  categories.find(
    (category) => category.type === 'EXPENSE' && !category.archivedAt && /bill|utilit/i.test(category.name),
  )?.id ?? '';

export const REMIND_LABELS: Record<(typeof REMIND_OPTIONS)[number], string> = {
  0: 'On the day',
  1: '1 day before',
  2: '2 days before',
  3: '3 days before',
  5: '5 days before',
  7: 'A week before',
  14: 'Two weeks before',
};
