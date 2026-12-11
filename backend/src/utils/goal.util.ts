import { TZDate } from '@date-fns/tz';
import { differenceInCalendarDays } from 'date-fns';

export interface GoalProgress {
  /** savedAmount ÷ targetAmount, capped at 1. */
  progress: number;
  remaining: number;
  /** Calendar days until the target date (negative once passed); null without a date. */
  daysLeft: number | null;
  /** What to save per month to reach the target on time; null without a future date or when done. */
  monthlyNeeded: number | null;
}

const DAYS_PER_MONTH = 30.44;

export const goalProgress = (
  goal: { targetAmount: number; savedAmount: number; targetDate: string | null },
  today: TZDate,
): GoalProgress => {
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const progress = goal.targetAmount === 0 ? 1 : Math.min(1, goal.savedAmount / goal.targetAmount);

  if (!goal.targetDate) return { progress, remaining, daysLeft: null, monthlyNeeded: null };

  const [year, month, day] = goal.targetDate.split('-').map(Number);
  const target = new TZDate(year, month - 1, day, today.timeZone ?? 'UTC');
  const daysLeft = differenceInCalendarDays(target, today);
  const monthsLeft = Math.max(1, Math.ceil(daysLeft / DAYS_PER_MONTH));
  const monthlyNeeded = remaining > 0 && daysLeft > 0 ? Math.ceil(remaining / monthsLeft) : null;

  return { progress, remaining, daysLeft, monthlyNeeded };
};
