import { describe, expect, it } from 'vitest';
import { withoutExisting } from '@/features/accounts/lib';
import {
  accountsStepSchema,
  goalStepSchema,
  selectedAccounts,
  timezoneOptions,
} from '@/features/onboarding/lib';

const row = (name: string, isSelected: boolean, openingBalance = '') => ({
  isSelected,
  name,
  type: 'CASH' as const,
  institution: null,
  openingBalance,
});

describe('onboarding accounts', () => {
  it('needs at least one selected, named account', () => {
    expect(accountsStepSchema.safeParse({ accounts: [row('Cash', false)] }).success).toBe(false);
    expect(accountsStepSchema.safeParse({ accounts: [row('', true)] }).success).toBe(false);
  });

  it('turns selected rows into account bodies in paisa', () => {
    const values = accountsStepSchema.parse({
      accounts: [row('Cash', true, '2,500'), row('JazzCash', false, '100'), row('Bank', true)],
    });
    expect(selectedAccounts(values, 'PKR')).toEqual([
      { name: 'Cash', type: 'CASH', institution: null, openingBalance: 250_000, currency: 'PKR' },
      { name: 'Bank', type: 'CASH', institution: null, openingBalance: 0, currency: 'PKR' },
    ]);
  });

  it('rejects an unreadable balance', () => {
    expect(accountsStepSchema.safeParse({ accounts: [row('Cash', true, 'lots')] }).success).toBe(false);
  });

  it('skips accounts that already exist (case-insensitive)', () => {
    expect(withoutExisting([{ name: 'Cash' }, { name: 'Meezan' }], [{ name: ' cash' }])).toEqual([
      { name: 'Meezan' },
    ]);
  });
});

describe('onboarding goal and preferences', () => {
  it('requires a positive target', () => {
    expect(goalStepSchema.safeParse({ name: 'Car', targetAmount: '' }).success).toBe(false);
    expect(goalStepSchema.parse({ name: 'Car', targetAmount: '5 lakh' }).targetAmount).toBe(50_000_000);
  });

  it('always offers the saved and detected timezones', () => {
    const options = timezoneOptions('Asia/Karachi', 'Mars/Olympus');
    expect(options).toContain('Asia/Karachi');
    expect(options).toContain('Mars/Olympus');
  });
});
