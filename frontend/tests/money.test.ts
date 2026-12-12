import { describe, expect, it } from 'vitest';
import { formatMoney, parseMoneyInput, toAmountInput } from '@/lib/money';

describe('formatMoney', () => {
  it('formats paisa as rupees with grouping', () => {
    expect(formatMoney(1_245_050)).toBe('Rs 12,450.50');
    expect(formatMoney(1_245_000)).toBe('Rs 12,450');
    expect(formatMoney(-50_000)).toBe('-Rs 500');
  });

  it('adds a plus sign when asked, and compacts', () => {
    expect(formatMoney(50_000, 'PKR', { signed: true })).toBe('+Rs 500');
    expect(formatMoney(0, 'PKR', { signed: true })).toBe('Rs 0');
    expect(formatMoney(4_500_000, 'PKR', { compact: true })).toBe('Rs 45K');
  });

  it('uses the currency symbol, or the code when there is none', () => {
    expect(formatMoney(1_000, 'USD')).toBe('$ 10');
    expect(formatMoney(1_000, 'JPY')).toBe('JPY 10');
  });
});

describe('parseMoneyInput', () => {
  it.each([
    ['12,450.5', 1_245_050],
    ['500', 50_000],
    ['Rs 1,000', 100_000],
    ['1.5k', 150_000],
    ['2 lakh', 20_000_000],
    ['-250', -25_000],
  ])('reads %s', (input, expected) => {
    expect(parseMoneyInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '1.2.3', '12k5'])('rejects %j', (input) => {
    expect(parseMoneyInput(input)).toBeNull();
  });

  it('round-trips through the input value', () => {
    expect(parseMoneyInput(toAmountInput(1_245_050))).toBe(1_245_050);
  });
});
