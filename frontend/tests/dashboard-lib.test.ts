import { describe, expect, it } from 'vitest';
import { hasActivity, topCategories, type CategoryShare } from '@/features/dashboard/lib';

const share = (name: string, amount: number, total = 1000): CategoryShare => ({
  categoryId: name,
  name,
  icon: null,
  amount,
  count: 1,
  share: amount / total,
});

describe('topCategories', () => {
  it('keeps small lists as they are, sorted', () => {
    expect(topCategories([share('a', 100), share('b', 300)]).map((row) => row.name)).toEqual(['b', 'a']);
  });

  it('folds the tail into one row so at most five show', () => {
    const rows = topCategories(
      ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name, index) => share(name, 700 - index * 100)),
    );
    expect(rows).toHaveLength(5);
    expect(rows[4]).toMatchObject({ name: 'Everything else', amount: 300 + 200 + 100, count: 3 });
  });
});

describe('hasActivity', () => {
  it('is false for an all-zero trend so the chart shows an empty state', () => {
    expect(hasActivity([{ label: 'Dec', longLabel: 'December', income: 0, expense: 0 }])).toBe(false);
    expect(hasActivity([{ label: 'Dec', longLabel: 'December', income: 0, expense: 5 }])).toBe(true);
  });
});
