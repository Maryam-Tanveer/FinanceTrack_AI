import { describe, expect, it } from 'vitest';
import { dayIn, importMoment, importWindow, markDuplicates } from '../../src/utils/import.util';

describe('import helpers', () => {
  it('places a row at noon local time', () => {
    expect(importMoment('2026-12-01', 'Asia/Karachi').toISOString()).toBe('2026-12-01T07:00:00.000Z');
    expect(dayIn(new Date('2026-11-30T20:00:00.000Z'), 'Asia/Karachi')).toBe('2026-12-01');
  });

  it('matches each existing transaction to one row at most', () => {
    const coffee = { type: 'EXPENSE' as const, amount: 50000, date: '2026-12-01' };
    expect(
      markDuplicates(
        [coffee, coffee, { ...coffee, type: 'INCOME' }, { ...coffee, date: '2026-12-02' }],
        [coffee],
      ),
    ).toEqual([true, false, false, false]);
  });

  it('covers all dates with slack', () => {
    const { from, to } = importWindow(['2026-12-05', '2026-12-01'], 'Asia/Karachi');
    expect(from < importMoment('2026-12-01', 'Asia/Karachi')).toBe(true);
    expect(to > importMoment('2026-12-05', 'Asia/Karachi')).toBe(true);
  });
});
