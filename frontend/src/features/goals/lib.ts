import { z } from 'zod';
import type { Schemas } from '@/lib/api-types';
import { formatCalendarDate, formatCalendarMonth, toDateInput } from '@/lib/dates';
import { optionalDate, optionalId, optionalMoney, positiveMoney } from '@/lib/form-fields';
import { formatMoney, toAmountInput } from '@/lib/money';

export type Goal = Schemas['SavingsGoal'];

/** Open goals first, soonest target date first (no date last), then reached goals; archived apart. */
export const splitGoals = (goals: readonly Goal[]): { active: Goal[]; archived: Goal[] } => {
  const byPlan = (a: Goal, b: Goal) => {
    if (Boolean(a.achievedAt) !== Boolean(b.achievedAt)) return a.achievedAt ? 1 : -1;
    if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
    if (a.targetDate || b.targetDate) return a.targetDate ? -1 : 1;
    return a.createdAt.localeCompare(b.createdAt);
  };
  return {
    active: goals.filter((goal) => !goal.archivedAt).sort(byPlan),
    archived: goals.filter((goal) => goal.archivedAt),
  };
};

/** One line on where the goal stands and what it takes to reach it. */
export const goalPlan = (goal: Goal, currency: string, timezone: string, now: Date = new Date()): string => {
  if (goal.achievedAt)
    return `Reached on ${formatCalendarDate(toDateInput(goal.achievedAt, timezone), timezone, now)}`;
  const toGo = `${formatMoney(goal.remaining, currency)} to go`;
  if (!goal.targetDate || goal.daysLeft === null) return toGo;
  if (goal.daysLeft < 0) return `${toGo}. The target date has passed`;
  if (goal.monthlyNeeded) {
    // Whole rupees, rounded up so following the plan never falls short.
    const monthly = Math.ceil(goal.monthlyNeeded / 100) * 100;
    return `Save ${formatMoney(monthly, currency)} a month to reach it by ${formatCalendarMonth(goal.targetDate)}`;
  }
  return `${toGo} by ${formatCalendarDate(goal.targetDate, timezone, now)}`;
};

export const goalFormSchema = z.object({
  name: z.string().trim().min(1, 'Give the goal a name.').max(60, 'Use 60 characters or fewer.'),
  targetAmount: positiveMoney('Enter the amount to save, like 2 lakh.'),
  savedAmount: optionalMoney(),
  targetDate: optionalDate,
  accountId: optionalId,
});

export type GoalFormInput = z.input<typeof goalFormSchema>;
export type GoalFormOutput = z.output<typeof goalFormSchema>;

export const goalFormDefaults = (goal?: Goal): GoalFormInput => ({
  name: goal?.name ?? '',
  targetAmount: goal ? toAmountInput(goal.targetAmount) : '',
  savedAmount: '',
  targetDate: goal?.targetDate ?? '',
  accountId: goal?.accountId ?? '',
});

/** Create and update bodies. The saved amount is only set when creating; later it moves by contributions. */
export const toCreateGoalBody = ({
  savedAmount,
  ...values
}: GoalFormOutput): Schemas['CreateSavingsGoal'] => ({
  ...values,
  savedAmount,
});
export const toUpdateGoalBody = (values: GoalFormOutput): Schemas['UpdateSavingsGoal'] => {
  const { name, targetAmount, targetDate, accountId } = values;
  return { name, targetAmount, targetDate, accountId };
};

export const CONTRIBUTION_DIRECTIONS = [
  { value: 'add', label: 'Add money' },
  { value: 'withdraw', label: 'Take out' },
] as const;

export const contributionSchema = z.object({
  direction: z.enum(['add', 'withdraw']),
  amount: positiveMoney(),
});

export type ContributionInput = z.input<typeof contributionSchema>;
export type ContributionOutput = z.output<typeof contributionSchema>;

/** The signed amount the API expects: negative to take money out. */
export const contributionAmount = ({ direction, amount }: ContributionOutput): number =>
  direction === 'withdraw' ? -amount : amount;
