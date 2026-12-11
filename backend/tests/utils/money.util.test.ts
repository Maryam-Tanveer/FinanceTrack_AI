import { describe, expect, it } from 'vitest';
import {
  formatMoney,
  fromDbAmount,
  fromDbAmountOrNull,
  sumAmounts,
  toDbAmount,
} from '../../src/utils/money.util';

describe('money.util', () => {
  it('converts between BigInt minor units and numbers', () => {
    expect(fromDbAmount(125050n)).toBe(125050);
    expect(toDbAmount(125050)).toBe(125050n);
    expect(fromDbAmountOrNull(null)).toBeNull();
  });

  it('rejects amounts that are not safe integers', () => {
    expect(() => toDbAmount(10.5)).toThrow(RangeError);
    expect(() => toDbAmount(Number.MAX_SAFE_INTEGER + 2)).toThrow(RangeError);
    expect(() => fromDbAmount(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(RangeError);
  });

  it('sums amounts', () => {
    expect(sumAmounts([100, 250, -50])).toBe(300);
    expect(sumAmounts([])).toBe(0);
  });
});

describe('formatMoney', () => {
  it('formats minor units for display', () => {
    expect(formatMoney(150000, 'PKR')).toBe('Rs 1,500');
    expect(formatMoney(-50050, 'PKR')).toBe('-Rs 500.50');
    expect(formatMoney(1999, 'USD')).toBe('$19.99');
  });
});
