import { describe, expect, it } from 'vitest';
import type { Account } from '../../src/types/domain.types';
import {
  computeBalances,
  signedAmount,
  totalsByCurrency,
  type TransactionShape,
  validateTransactionShape,
} from '../../src/utils/ledger.util';

const account = (id: string, openingBalance: number, overrides: Partial<Account> = {}): Account => ({
  id,
  userId: 'user-1',
  name: id,
  type: 'CASH',
  institution: null,
  currency: 'PKR',
  openingBalance,
  numberLast4: null,
  sortOrder: 0,
  archivedAt: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  ...overrides,
});

describe('signedAmount', () => {
  it('adds money for incoming types and subtracts it for outgoing ones', () => {
    expect(signedAmount('INCOME', 500)).toBe(500);
    expect(signedAmount('BORROW', 500)).toBe(500);
    expect(signedAmount('DEBT_COLLECTED', 500)).toBe(500);
    expect(signedAmount('EXPENSE', 500)).toBe(-500);
    expect(signedAmount('LEND', 500)).toBe(-500);
    expect(signedAmount('DEBT_REPAID', 500)).toBe(-500);
    expect(signedAmount('TRANSFER', 500)).toBe(-500);
  });
});

describe('computeBalances', () => {
  it('applies opening balance, income, expenses and transfers on both sides', () => {
    const accounts = [account('cash', 10_000), account('bank', 50_000)];
    const balances = computeBalances(
      accounts,
      [
        { accountId: 'cash', type: 'EXPENSE', amount: 2_500 },
        { accountId: 'bank', type: 'INCOME', amount: 100_000 },
        { accountId: 'bank', type: 'TRANSFER', amount: 20_000 },
      ],
      [{ toAccountId: 'cash', amount: 20_000 }],
    );
    expect(balances.map((a) => [a.id, a.balance])).toEqual([
      ['cash', 27_500],
      ['bank', 130_000],
    ]);
  });

  it('keeps the opening balance for accounts without transactions', () => {
    expect(computeBalances([account('wallet', -3_000)], [], [])[0].balance).toBe(-3_000);
  });
});

describe('totalsByCurrency', () => {
  it('sums per currency and ignores archived accounts', () => {
    const totals = totalsByCurrency([
      { ...account('a', 0), balance: 1_000 },
      { ...account('b', 0), balance: 2_000 },
      { ...account('c', 0, { currency: 'USD' }), balance: 50 },
      { ...account('d', 0, { archivedAt: new Date() }), balance: 9_999 },
    ]);
    expect(totals).toEqual({ PKR: 3_000, USD: 50 });
  });
});

describe('validateTransactionShape', () => {
  const shape = (overrides: Partial<TransactionShape>): TransactionShape => ({
    type: 'EXPENSE',
    accountId: 'cash',
    toAccountId: null,
    categoryId: null,
    personId: null,
    originalAmount: null,
    originalCurrency: null,
    exchangeRate: null,
    ...overrides,
  });
  const paths = (input: Partial<TransactionShape>) =>
    validateTransactionShape(shape(input)).map((i) => i.path);

  it('accepts valid shapes', () => {
    expect(paths({ categoryId: 'food' })).toEqual([]);
    expect(paths({ type: 'TRANSFER', toAccountId: 'bank' })).toEqual([]);
    expect(paths({ type: 'LEND', personId: 'ali' })).toEqual([]);
    expect(paths({ originalAmount: 100, originalCurrency: 'USD', exchangeRate: 280 })).toEqual([]);
  });

  it('requires a different destination account for transfers', () => {
    expect(paths({ type: 'TRANSFER' })).toEqual(['toAccountId']);
    expect(paths({ type: 'TRANSFER', toAccountId: 'cash' })).toEqual(['toAccountId']);
  });

  it('rejects references that do not belong to the type', () => {
    expect(paths({ toAccountId: 'bank' })).toEqual(['toAccountId']);
    expect(paths({ type: 'TRANSFER', toAccountId: 'bank', categoryId: 'food' })).toEqual(['categoryId']);
    expect(paths({ personId: 'ali' })).toEqual(['personId']);
  });

  it('requires a person for debt types', () => {
    for (const type of ['LEND', 'BORROW', 'DEBT_COLLECTED', 'DEBT_REPAID'] as const) {
      expect(paths({ type })).toEqual(['personId']);
    }
  });

  it('requires all foreign-currency fields together', () => {
    expect(paths({ originalAmount: 100 })).toEqual(['originalAmount']);
  });
});
