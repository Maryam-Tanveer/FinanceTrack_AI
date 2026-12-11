import { TZDate } from '@date-fns/tz';
import { describe, expect, it } from 'vitest';
import {
  advanceDueDate,
  billStatus,
  dayOfDueDate,
  dueDateFromDay,
  monthlyCost,
} from '../../src/utils/bill.util';
import { budgetProgress } from '../../src/utils/budget.util';
import { goalProgress } from '../../src/utils/goal.util';

const KARACHI = 'Asia/Karachi';
const today = new TZDate(2026, 11, 12, 15, 0, KARACHI); // Sat 12 Dec 2026, 15:00

describe('budgetProgress', () => {
  const budget = { amount: 10_000, alertThresholdPct: 80 };

  it('is ok below the alert threshold', () => {
    expect(budgetProgress(budget, 5_000)).toEqual({
      spent: 5_000,
      remaining: 5_000,
      progress: 0.5,
      status: 'ok',
    });
  });

  it('warns from the threshold up to the full amount', () => {
    expect(budgetProgress(budget, 8_000).status).toBe('warning');
    expect(budgetProgress(budget, 10_000).status).toBe('warning');
  });

  it('is over once spending passes the amount', () => {
    expect(budgetProgress(budget, 12_500)).toMatchObject({
      remaining: -2_500,
      progress: 1.25,
      status: 'over',
    });
  });
});

describe('goalProgress', () => {
  it('works out what to save per month to reach the target on time', () => {
    const progress = goalProgress(
      { targetAmount: 120_000, savedAmount: 30_000, targetDate: '2027-06-12' },
      today,
    );
    expect(progress).toMatchObject({ progress: 0.25, remaining: 90_000, daysLeft: 182 });
    expect(progress.monthlyNeeded).toBe(15_000); // 90,000 over 6 months
  });

  it('has no monthly amount without a date, after the date or when done', () => {
    expect(
      goalProgress({ targetAmount: 100, savedAmount: 10, targetDate: null }, today).monthlyNeeded,
    ).toBeNull();
    expect(
      goalProgress({ targetAmount: 100, savedAmount: 10, targetDate: '2026-12-01' }, today),
    ).toMatchObject({
      daysLeft: -11,
      monthlyNeeded: null,
    });
    expect(
      goalProgress({ targetAmount: 100, savedAmount: 150, targetDate: '2027-01-01' }, today),
    ).toMatchObject({
      progress: 1,
      remaining: 0,
      monthlyNeeded: null,
    });
  });
});

describe('bill dates', () => {
  it('stores a due day as the start of that day in the user’s timezone', () => {
    const dueAt = dueDateFromDay('2027-01-05', KARACHI);
    expect(dueAt.toISOString()).toBe('2027-01-04T19:00:00.000Z');
    expect(dayOfDueDate(dueAt, KARACHI)).toBe('2027-01-05');
  });

  it('moves the due date forward by one period', () => {
    const dueAt = dueDateFromDay('2027-01-05', KARACHI);
    expect(dayOfDueDate(advanceDueDate(dueAt, 'WEEKLY', KARACHI), KARACHI)).toBe('2027-01-12');
    expect(dayOfDueDate(advanceDueDate(dueAt, 'MONTHLY', KARACHI), KARACHI)).toBe('2027-02-05');
    expect(dayOfDueDate(advanceDueDate(dueAt, 'YEARLY', KARACHI), KARACHI)).toBe('2028-01-05');
  });

  it('clamps month ends', () => {
    const dueAt = dueDateFromDay('2027-01-31', KARACHI);
    expect(dayOfDueDate(advanceDueDate(dueAt, 'MONTHLY', KARACHI), KARACHI)).toBe('2027-02-28');
  });

  it('reports overdue, due soon and upcoming by calendar day', () => {
    const status = (day: string) =>
      billStatus({ nextDueAt: dueDateFromDay(day, KARACHI), remindDaysBefore: 3 }, today);
    expect(status('2026-12-11')).toEqual({ daysUntilDue: -1, status: 'overdue' });
    expect(status('2026-12-12')).toEqual({ daysUntilDue: 0, status: 'due-soon' });
    expect(status('2026-12-15')).toEqual({ daysUntilDue: 3, status: 'due-soon' });
    expect(status('2026-12-16')).toEqual({ daysUntilDue: 4, status: 'upcoming' });
  });

  it('averages the cost per month', () => {
    expect(monthlyCost({ amount: 1_200, frequency: 'MONTHLY' })).toBe(1_200);
    expect(monthlyCost({ amount: 1_200, frequency: 'YEARLY' })).toBe(100);
    expect(monthlyCost({ amount: 1_200, frequency: 'WEEKLY' })).toBe(5_200);
  });
});
