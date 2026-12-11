import { describe, expect, it } from 'vitest';
import {
  bucketCashflow,
  categoryShares,
  relativeChange,
  savingsRate,
  summarizeCashflow,
} from '../../src/utils/stats.util';

describe('summarizeCashflow', () => {
  it('adds income and expense and computes net', () => {
    expect(
      summarizeCashflow([
        { type: 'INCOME', amount: 10_000, count: 1 },
        { type: 'EXPENSE', amount: 2_500, count: 4 },
      ]),
    ).toEqual({ income: 10_000, expense: 2_500, net: 7_500, count: 5 });
  });

  it('returns zeros for no data', () => {
    expect(summarizeCashflow([])).toEqual({ income: 0, expense: 0, net: 0, count: 0 });
  });
});

describe('bucketCashflow', () => {
  const day = (n: number) => new Date(Date.UTC(2026, 0, n));
  const ranges = [
    { from: day(1), to: day(2) },
    { from: day(2), to: day(3) },
  ];

  it('places points in their range; the end of a range belongs to the next one', () => {
    const buckets = bucketCashflow(ranges, [
      { type: 'EXPENSE', amount: 100, occurredAt: day(1) },
      { type: 'INCOME', amount: 500, occurredAt: day(2) },
      { type: 'EXPENSE', amount: 50, occurredAt: new Date(day(3).getTime() - 1) },
      { type: 'EXPENSE', amount: 999, occurredAt: day(3) },
    ]);
    expect(buckets.map(({ income, expense, net, count }) => ({ income, expense, net, count }))).toEqual([
      { income: 0, expense: 100, net: -100, count: 1 },
      { income: 500, expense: 50, net: 450, count: 2 },
    ]);
  });

  it('keeps empty ranges so charts have a continuous axis', () => {
    expect(bucketCashflow(ranges, [])).toHaveLength(2);
  });
});

describe('relativeChange and savingsRate', () => {
  it('compares with the previous value', () => {
    expect(relativeChange(150, 100)).toBe(0.5);
    expect(relativeChange(50, 100)).toBe(-0.5);
    expect(relativeChange(50, 0)).toBeNull();
  });

  it('is the share of income kept', () => {
    expect(savingsRate({ income: 1000, expense: 750, net: 250, count: 2 })).toBe(0.25);
    expect(savingsRate({ income: 0, expense: 750, net: -750, count: 1 })).toBeNull();
  });
});

describe('categoryShares', () => {
  const categories = new Map([
    ['food', { id: 'food', name: 'Food', icon: 'utensils' }],
    ['fuel', { id: 'fuel', name: 'Fuel', icon: 'fuel' }],
  ]);

  it('sorts by amount and computes shares within the type', () => {
    const shares = categoryShares(
      [
        { categoryId: 'fuel', type: 'EXPENSE', amount: 300, count: 1 },
        { categoryId: 'food', type: 'EXPENSE', amount: 600, count: 3 },
        { categoryId: null, type: 'EXPENSE', amount: 100, count: 1 },
        { categoryId: 'salary', type: 'INCOME', amount: 5000, count: 1 },
      ],
      'EXPENSE',
      categories,
    );
    expect(shares.map(({ name, share }) => [name, share])).toEqual([
      ['Food', 0.6],
      ['Fuel', 0.3],
      ['Uncategorized', 0.1],
    ]);
  });
});
