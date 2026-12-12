import { describe, expect, it } from 'vitest';
import {
  FORECAST_DAYS,
  forecastBalance,
  healthScore,
  monthlyAverages,
  nextDueDay,
  runwayMonths,
} from '../../src/utils/insight.util';

const RS = 100; // minor units per rupee

describe('monthlyAverages', () => {
  it('averages only months with activity', () => {
    expect(
      monthlyAverages([
        { income: 0, expense: 0 },
        { income: 100_000 * RS, expense: 60_000 * RS },
        { income: 100_000 * RS, expense: 80_000 * RS },
      ]),
    ).toEqual({ income: 100_000 * RS, expense: 70_000 * RS, months: 2 });
    expect(monthlyAverages([{ income: 0, expense: 0 }]).months).toBe(0);
  });
});

describe('runwayMonths', () => {
  it('divides the balance by the monthly spending', () => {
    expect(runwayMonths(300_000, 100_000)).toBe(3);
    expect(runwayMonths(-5, 100_000)).toBe(0);
    expect(runwayMonths(300_000, 0)).toBeNull();
  });
});

describe('healthScore', () => {
  const averages = { income: 100_000 * RS, expense: 80_000 * RS, months: 3 };

  it('waits for some data before scoring', () => {
    const result = healthScore({
      averages: { income: 0, expense: 0, months: 0 },
      balance: 0,
      budgets: [],
      bills: { overdue: 0, active: 0 },
      youOwe: 0,
    });
    expect(result).toEqual({ score: null, label: 'Not enough data yet', parts: [] });
  });

  it('gives full marks to a saver with a full cushion and nothing overdue', () => {
    const result = healthScore({
      averages: { income: 100_000 * RS, expense: 50_000 * RS, months: 3 },
      balance: 400_000 * RS,
      budgets: [{ amount: 10, spent: 5 }],
      bills: { overdue: 0, active: 2 },
      youOwe: 0,
    });
    expect(result.score).toBe(100);
    expect(result.label).toBe('Strong');
    expect(result.parts.every((part) => part.tip === null)).toBe(true);
  });

  it('scores each part and weighs them', () => {
    const result = healthScore({
      averages,
      balance: 240_000 * RS, // 3 months of spending: half the cushion
      budgets: [
        { amount: 10, spent: 5 },
        { amount: 10, spent: 15 },
      ],
      bills: { overdue: 1, active: 3 },
      youOwe: 150_000 * RS, // 1.5 months of income
    });
    const byKey = Object.fromEntries(result.parts.map((part) => [part.key, part.score]));
    expect(byKey).toEqual({ savings: 100, emergency: 50, budgets: 50, bills: 50, debt: 50 });
    // (100×30 + 50×25 + 50×15 + 50×15 + 50×15) / 100
    expect(result.score).toBe(65);
    expect(result.label).toBe('Good');
  });

  it('leaves out what the user does not use', () => {
    const result = healthScore({
      averages: { income: 0, expense: 50_000, months: 1 },
      balance: 0,
      budgets: [],
      bills: { overdue: 0, active: 0 },
      youOwe: 0,
    });
    expect(result.parts.map((part) => part.key)).toEqual(['emergency']);
    expect(result.score).toBe(0);
    expect(result.label).toBe('Needs attention');
  });

  it('describes spending more than comes in', () => {
    const result = healthScore({
      averages: { income: 100, expense: 150, months: 1 },
      balance: 0,
      budgets: [],
      bills: { overdue: 0, active: 0 },
      youOwe: 0,
    });
    expect(result.parts[0]?.detail).toBe('You spend 50% more than comes in.');
  });
});

describe('nextDueDay', () => {
  it('steps weekly, monthly and yearly, keeping the day of the month', () => {
    expect(nextDueDay('2027-01-31', 'WEEKLY')).toBe('2027-02-07');
    expect(nextDueDay('2027-01-31', 'MONTHLY')).toBe('2027-02-28');
    expect(nextDueDay('2028-02-29', 'YEARLY')).toBe('2029-02-28');
  });
});

describe('forecastBalance', () => {
  it('spreads income and spending evenly and takes bills out on their day', () => {
    const forecast = forecastBalance({
      today: '2027-03-01',
      balance: 100_000 * RS,
      averages: { income: 0, expense: 30_440 * RS + 20_000 * RS },
      bills: [{ name: 'Rent', amount: 20_000 * RS, dueDate: '2027-03-05', frequency: 'MONTHLY' }],
    });
    expect(forecast.points).toHaveLength(FORECAST_DAYS + 1);
    // Rent is part of the usual spending, so day-to-day spending is the rest: Rs 1,000 a day.
    expect(forecast.dailySpending).toBe(1_000 * RS);
    expect(forecast.points[4]).toEqual({ date: '2027-03-05', balance: (100_000 - 4_000 - 20_000) * RS });
    expect(forecast.bills).toEqual([{ date: '2027-03-05', name: 'Rent', amount: 20_000 * RS }]);
    expect(forecast.lowest.date).toBe('2027-03-31');
    expect(forecast.end).toBe((100_000 - 30_000 - 20_000) * RS);
  });

  it('counts an overdue bill today and repeats weekly ones', () => {
    const forecast = forecastBalance({
      today: '2027-03-01',
      balance: 0,
      averages: { income: 0, expense: 0 },
      bills: [{ name: 'Maid', amount: 500, dueDate: '2027-02-20', frequency: 'WEEKLY' }],
    });
    expect(forecast.bills.map((bill) => bill.date)).toEqual([
      '2027-03-01',
      '2027-03-08',
      '2027-03-15',
      '2027-03-22',
      '2027-03-29',
    ]);
    expect(forecast.lowest).toEqual({ date: '2027-03-29', balance: -2_500 });
  });
});
