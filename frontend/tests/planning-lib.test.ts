import { describe, expect, it } from 'vitest';
import {
  billFormSchema,
  defaultBillCategoryId,
  dueLabel,
  splitBills,
  upcomingBills,
  type Bill,
} from '@/features/bills/lib';
import {
  barShare,
  budgetableCategories,
  budgetSearchSchema,
  canGoForward,
  monthKey,
  monthLabel,
  shiftMonth,
  sortBudgets,
  type Budget,
} from '@/features/budgets/lib';
import {
  contributionAmount,
  goalFormSchema,
  goalPlan,
  splitGoals,
  toUpdateGoalBody,
  type Goal,
} from '@/features/goals/lib';
import type { Schemas } from '@/lib/api-types';
import { formatCalendarDate, formatCalendarMonth } from '@/lib/dates';

const KARACHI = 'Asia/Karachi';
const now = new Date('2026-12-12T10:00:00.000Z');

describe('months', () => {
  it('uses the user timezone for the current month', () => {
    // 31 Dec 21:00 UTC is already 1 Jan in Karachi.
    expect(monthKey(new Date('2026-12-31T21:00:00.000Z'), KARACHI)).toBe('2027-01');
  });
  it('shifts across years and labels months', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthLabel('2026-12')).toBe('December 2026');
    expect(canGoForward('2026-11', '2026-12')).toBe(true);
    expect(canGoForward('2026-12', '2026-12')).toBe(false);
  });
  it('ignores a bad month in the URL', () => {
    expect(budgetSearchSchema.parse({ month: '2026-13' })).toEqual({ month: undefined });
    expect(budgetSearchSchema.parse({ month: '2026-02' })).toEqual({ month: '2026-02' });
  });
});

describe('budgets', () => {
  const budget = (overrides: Partial<Budget>) =>
    ({ categoryId: 'c', status: 'ok', progress: 0.2, ...overrides }) as Budget;
  it('puts the budgets at risk first', () => {
    const sorted = sortBudgets([
      budget({ id: 'a', status: 'ok', progress: 0.5 }),
      budget({ id: 'b', status: 'over', progress: 1.4 }),
      budget({ id: 'c', status: 'warning', progress: 0.85 }),
      budget({ id: 'd', status: 'ok', progress: 0.7 }),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(['b', 'c', 'd', 'a']);
  });
  it('caps the bar and offers only unbudgeted expense categories', () => {
    expect(barShare(1.6)).toBe(1);
    expect(barShare(-1)).toBe(0);
    const categories = [
      { id: 'food', type: 'EXPENSE', archivedAt: null },
      { id: 'fuel', type: 'EXPENSE', archivedAt: null },
      { id: 'old', type: 'EXPENSE', archivedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'salary', type: 'INCOME', archivedAt: null },
    ] as Schemas['Category'][];
    expect(budgetableCategories(categories, [budget({ categoryId: 'food' })]).map((c) => c.id)).toEqual([
      'fuel',
    ]);
  });
});

const goal = (overrides: Partial<Goal> = {}): Goal => ({
  id: 'g',
  name: 'Hajj',
  targetAmount: 100_000_00,
  savedAmount: 40_000_00,
  targetDate: '2027-06-30',
  accountId: null,
  progress: 0.4,
  remaining: 60_000_00,
  daysLeft: 200,
  monthlyNeeded: 10_000_00,
  achievedAt: null,
  archivedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

describe('goals', () => {
  it('describes the plan', () => {
    expect(goalPlan(goal(), 'PKR', KARACHI, now)).toBe('Save Rs 10,000 a month to reach it by Jun 2027');
    expect(
      goalPlan(goal({ targetDate: null, daysLeft: null, monthlyNeeded: null }), 'PKR', KARACHI, now),
    ).toBe('Rs 60,000 to go');
    expect(goalPlan(goal({ daysLeft: -3, monthlyNeeded: null }), 'PKR', KARACHI, now)).toBe(
      'Rs 60,000 to go. The target date has passed',
    );
    expect(goalPlan(goal({ achievedAt: '2026-12-07T20:00:00.000Z' }), 'PKR', KARACHI, now)).toBe(
      'Reached on 8 Dec',
    );
  });
  it('orders open goals by target date, reached ones last, archived apart', () => {
    const { active, archived } = splitGoals([
      goal({ id: 'done', achievedAt: '2026-12-01T00:00:00.000Z' }),
      goal({ id: 'nodate', targetDate: null }),
      goal({ id: 'late', targetDate: '2028-01-01' }),
      goal({ id: 'soon', targetDate: '2027-01-01' }),
      goal({ id: 'gone', archivedAt: '2026-12-01T00:00:00.000Z' }),
    ]);
    expect(active.map((item) => item.id)).toEqual(['soon', 'late', 'nodate', 'done']);
    expect(archived.map((item) => item.id)).toEqual(['gone']);
  });
  it('validates the form and keeps the saved amount out of updates', () => {
    const values = goalFormSchema.parse({
      name: ' Car ',
      targetAmount: '5 lakh',
      savedAmount: '',
      targetDate: '',
      accountId: '',
    });
    expect(values).toEqual({
      name: 'Car',
      targetAmount: 500_000_00,
      savedAmount: 0,
      targetDate: null,
      accountId: null,
    });
    expect(toUpdateGoalBody(values)).not.toHaveProperty('savedAmount');
    expect(goalFormSchema.safeParse({ ...values, targetAmount: '0', savedAmount: '' }).success).toBe(false);
  });
  it('signs withdrawals', () => {
    expect(contributionAmount({ direction: 'add', amount: 500 })).toBe(500);
    expect(contributionAmount({ direction: 'withdraw', amount: 500 })).toBe(-500);
  });
});

describe('bills', () => {
  it('says when a bill is due', () => {
    expect(dueLabel(0)).toBe('Due today');
    expect(dueLabel(1)).toBe('Due tomorrow');
    expect(dueLabel(5)).toBe('Due in 5 days');
    expect(dueLabel(-1)).toBe('1 day overdue');
    expect(dueLabel(-4)).toBe('4 days overdue');
  });
  it('splits paused bills and picks what is coming up', () => {
    const bills = [
      { id: 'a', isActive: true, daysUntilDue: -2 },
      { id: 'b', isActive: true, daysUntilDue: 10 },
      { id: 'c', isActive: true, daysUntilDue: 30 },
      { id: 'd', isActive: false, daysUntilDue: 1 },
    ] as Bill[];
    expect(splitBills(bills).paused.map((bill) => bill.id)).toEqual(['d']);
    expect(upcomingBills(bills).map((bill) => bill.id)).toEqual(['a', 'b']);
  });
  it('suggests the bills category for new bills', () => {
    const categories = [
      { id: 'food', name: 'Food & Dining', type: 'EXPENSE', archivedAt: null },
      { id: 'bills', name: 'Bills & Utilities', type: 'EXPENSE', archivedAt: null },
    ] as Schemas['Category'][];
    expect(defaultBillCategoryId(categories)).toBe('bills');
    expect(defaultBillCategoryId([])).toBe('');
  });
  it('turns the form into an API body', () => {
    expect(
      billFormSchema.parse({
        name: 'K-Electric',
        amount: '4,500',
        frequency: 'MONTHLY',
        nextDueOn: '2027-01-05',
        remindDaysBefore: '3',
        accountId: '',
        categoryId: '',
        autoLog: false,
      }),
    ).toEqual({
      name: 'K-Electric',
      amount: 450000,
      frequency: 'MONTHLY',
      nextDueOn: '2027-01-05',
      remindDaysBefore: 3,
      accountId: null,
      categoryId: null,
      autoLog: false,
    });
  });
});

describe('calendar dates', () => {
  it('drops the year when it is the current one', () => {
    expect(formatCalendarDate('2026-12-20', KARACHI, now)).toBe('20 Dec');
    expect(formatCalendarDate('2027-01-05', KARACHI, now)).toBe('5 Jan 2027');
    expect(formatCalendarMonth('2027-06-30')).toBe('Jun 2027');
  });
});

describe('billFormSchema automatic logging', () => {
  const values = {
    name: 'Rent',
    amount: '50,000',
    frequency: 'MONTHLY' as const,
    nextDueOn: '2026-12-31',
    remindDaysBefore: '3',
    accountId: '',
    categoryId: '',
    autoLog: true,
  };

  it('needs the account it is paid from', () => {
    const result = billFormSchema.safeParse(values);
    expect(result.error?.issues[0]?.path).toEqual(['accountId']);
  });

  it('is fine with an account, or when switched off', () => {
    expect(billFormSchema.safeParse({ ...values, accountId: 'a1' }).success).toBe(true);
    expect(billFormSchema.safeParse({ ...values, autoLog: false }).success).toBe(true);
  });
});
