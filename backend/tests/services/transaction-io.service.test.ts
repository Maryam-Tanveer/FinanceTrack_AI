import { describe, expect, it } from 'vitest';
import { transactionsToCsv } from '../../src/services/transaction-io.service';
import type { Transaction } from '../../src/types/domain.types';

const transaction = (overrides: Partial<Transaction>): Transaction =>
  ({
    id: 't1',
    type: 'EXPENSE',
    amount: 125050,
    currency: 'PKR',
    accountId: 'a1',
    toAccountId: null,
    categoryId: 'c1',
    personId: null,
    note: 'Lunch, with team',
    tags: ['work', 'office'],
    occurredAt: new Date('2026-12-01T08:30:00.000Z'),
    source: 'WEB',
    ...overrides,
  }) as Transaction;

describe('transactionsToCsv', () => {
  it('writes names, local time and decimal amounts', () => {
    const csv = transactionsToCsv(
      [
        transaction({}),
        transaction({
          type: 'LEND',
          categoryId: null,
          personId: 'p1',
          note: null,
          tags: [],
          source: 'TELEGRAM',
        }),
      ],
      {
        accounts: new Map([['a1', 'Cash']]),
        categories: new Map([['c1', 'Food & Dining']]),
        persons: new Map([['p1', 'Ali']]),
      },
      'Asia/Karachi',
    );
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Date,Time,Type,Amount,Currency,Account,To account,Category,Person,Note,Tags,Source',
      '2026-12-01,13:30,Expense,1250.50,PKR,Cash,,Food & Dining,,"Lunch, with team",work; office,web',
      '2026-12-01,13:30,Lent,1250.50,PKR,Cash,,,Ali,,,telegram',
      '',
    ]);
  });
});
