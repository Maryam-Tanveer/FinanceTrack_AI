import { describe, expect, it } from 'vitest';
import { computePersonBalances, debtTotals } from '../../src/utils/ledger.util';
import { normalizeAliases } from '../../src/utils/person.util';

describe('computePersonBalances', () => {
  it('is positive when they owe the user and negative when the user owes them', () => {
    const balances = computePersonBalances([
      { personId: 'ali', type: 'LEND', currency: 'PKR', amount: 5000 },
      { personId: 'ali', type: 'DEBT_COLLECTED', currency: 'PKR', amount: 2000 },
      { personId: 'sara', type: 'BORROW', currency: 'PKR', amount: 1000 },
      { personId: 'sara', type: 'DEBT_REPAID', currency: 'PKR', amount: 400 },
    ]);
    expect(balances.get('ali')).toEqual({ PKR: 3000 });
    expect(balances.get('sara')).toEqual({ PKR: -600 });
  });

  it('leaves out settled currencies', () => {
    const balances = computePersonBalances([
      { personId: 'ali', type: 'LEND', currency: 'PKR', amount: 5000 },
      { personId: 'ali', type: 'DEBT_COLLECTED', currency: 'PKR', amount: 5000 },
      { personId: 'ali', type: 'LEND', currency: 'USD', amount: 10 },
    ]);
    expect(balances.get('ali')).toEqual({ USD: 10 });
  });
});

describe('debtTotals', () => {
  it('splits balances into owed to you and you owe', () => {
    expect(debtTotals([{ PKR: 3000 }, { PKR: -600, USD: 10 }, {}])).toEqual({
      owedToYou: { PKR: 3000, USD: 10 },
      youOwe: { PKR: 600 },
    });
  });
});

describe('normalizeAliases', () => {
  it('trims and drops blanks, duplicates and copies of the name', () => {
    expect(normalizeAliases('Ali Khan', [' Ali bhai ', 'ali BHAI', '', 'ali khan', 'AK'])).toEqual([
      'Ali bhai',
      'AK',
    ]);
  });
});
