import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { z } from 'zod';
import type { Schemas } from '@/lib/api-types';
import { positiveMoney } from '@/lib/form-fields';
import { toAmountInput } from '@/lib/money';

export type Budget = Schemas['Budget'];
export type BudgetStatus = Budget['status'];

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The month a date falls in for the user, as "2026-12". */
export const monthKey = (now: Date, timezone: string): string =>
  format(new TZDate(now.getTime(), timezone), 'yyyy-MM');

/** "2026-12" moved by `delta` months: shiftMonth("2026-12", 1) is "2027-01". */
export const shiftMonth = (month: string, delta: number): string => {
  const [year = 1970, monthNumber = 1] = month.split('-').map(Number);
  return format(new Date(year, monthNumber - 1 + delta, 1), 'yyyy-MM');
};

/** "December 2026" */
export const monthLabel = (month: string): string => {
  const [year = 1970, monthNumber = 1] = month.split('-').map(Number);
  return format(new Date(year, monthNumber - 1, 1), 'MMMM yyyy');
};

/** The API's `date` parameter for a month: its first day. */
export const monthParam = (month: string): string => `${month}-01`;

/** Search params of the budgets screen; a bad month falls back to the current one. */
export const budgetSearchSchema = z.object({
  month: z.string().regex(MONTH_PATTERN).optional().catch(undefined),
});

/** Budgets repeat every month, so there is nothing to show after the current one. */
export const canGoForward = (month: string, currentMonth: string): boolean => month < currentMonth;

export const STATUS_LABELS: Record<BudgetStatus, string> = {
  ok: 'On track',
  warning: 'Close to the limit',
  over: 'Over budget',
};

/** The bar fills to 100% at most; overspending is told in words. */
export const barShare = (progress: number): number => Math.min(1, Math.max(0, progress));

/** Expense categories that can still get a budget (plus the one being edited). */
export const budgetableCategories = (
  categories: readonly Schemas['Category'][],
  budgets: readonly Budget[],
): Schemas['Category'][] => {
  const taken = new Set(budgets.map((budget) => budget.categoryId));
  return categories.filter(
    (category) => category.type === 'EXPENSE' && !category.archivedAt && !taken.has(category.id),
  );
};

/** Budgets most at risk first: over, then close to the limit, then by how much is used. */
export const sortBudgets = (budgets: readonly Budget[]): Budget[] => {
  const rank: Record<BudgetStatus, number> = { over: 0, warning: 1, ok: 2 };
  return [...budgets].sort((a, b) => rank[a.status] - rank[b.status] || b.progress - a.progress);
};

export const ALERT_OPTIONS = [50, 60, 70, 75, 80, 90, 100] as const;

export const budgetFormSchema = z.object({
  categoryId: z.string().min(1, 'Pick a category.'),
  amount: positiveMoney('Enter a monthly limit, like 15,000.'),
  alertThresholdPct: z.string().transform(Number),
});

export type BudgetFormInput = z.input<typeof budgetFormSchema>;
export type BudgetFormOutput = z.output<typeof budgetFormSchema>;

export const budgetFormDefaults = (budget?: Budget, categoryId = ''): BudgetFormInput => ({
  categoryId: budget?.categoryId ?? categoryId,
  amount: budget ? toAmountInput(budget.amount) : '',
  alertThresholdPct: String(budget?.alertThresholdPct ?? 80),
});
