import { describe, expect, it } from 'vitest';
import {
  formDefaults,
  rangeBounds,
  signedAmount,
  toTransactionBody,
  transactionFormSchema,
  transactionSearchSchema,
  type Transaction,
} from '@/features/transactions/lib';

const KARACHI = 'Asia/Karachi';
const now = new Date('2026-12-12T10:00:00.000Z');
const A = '0193a000-0000-7000-8000-000000000001';
const B = '0193a000-0000-7000-8000-000000000002';

const base = { amount: '1,250', accountId: A, toAccountId: '', categoryId: '', date: '2026-12-12', note: '' };

describe('transaction form', () => {
  it('needs a positive amount', () => {
    expect(transactionFormSchema.safeParse({ ...base, type: 'EXPENSE', amount: '0' }).success).toBe(false);
    expect(transactionFormSchema.parse({ ...base, type: 'EXPENSE' }).amount).toBe(125_000);
  });

  it('needs a different destination for transfers', () => {
    expect(transactionFormSchema.safeParse({ ...base, type: 'TRANSFER' }).success).toBe(false);
    expect(transactionFormSchema.safeParse({ ...base, type: 'TRANSFER', toAccountId: A }).success).toBe(
      false,
    );
    expect(transactionFormSchema.safeParse({ ...base, type: 'TRANSFER', toAccountId: B }).success).toBe(true);
  });

  it('builds the API body: transfers drop the category, others drop the destination', () => {
    const transfer = transactionFormSchema.parse({
      ...base,
      type: 'TRANSFER',
      toAccountId: B,
      categoryId: 'x',
    });
    expect(toTransactionBody(transfer, KARACHI, undefined, now)).toMatchObject({
      type: 'TRANSFER',
      toAccountId: B,
      categoryId: null,
      note: null,
      occurredAt: now.toISOString(),
    });
    const expense = transactionFormSchema.parse({
      ...base,
      type: 'EXPENSE',
      toAccountId: B,
      note: ' Lunch ',
    });
    expect(toTransactionBody(expense, KARACHI, undefined, now)).toMatchObject({
      toAccountId: null,
      note: 'Lunch',
    });
  });

  it('keeps the original time when an edit leaves the date alone', () => {
    const original = { occurredAt: '2026-12-10T15:45:00.000Z' } as Transaction;
    const values = transactionFormSchema.parse({ ...base, type: 'EXPENSE', date: '2026-12-10' });
    expect(toTransactionBody(values, KARACHI, original, now).occurredAt).toBe('2026-12-10T15:45:00.000Z');
  });

  it('prefills a new transfer from an account', () => {
    expect(formDefaults(KARACHI, { type: 'TRANSFER', accountId: A, now })).toMatchObject({
      type: 'TRANSFER',
      accountId: A,
      date: '2026-12-12',
    });
  });
});

describe('transaction list helpers', () => {
  it('signs amounts from the user point of view', () => {
    expect(signedAmount({ type: 'EXPENSE', amount: 500 })).toBe(-500);
    expect(signedAmount({ type: 'INCOME', amount: 500 })).toBe(500);
    expect(signedAmount({ type: 'LEND', amount: 500 })).toBe(-500);
    expect(signedAmount({ type: 'DEBT_COLLECTED', amount: 500 })).toBe(500);
    expect(signedAmount({ type: 'TRANSFER', amount: 500 })).toBe(500);
  });

  it('computes month and year bounds in the user timezone', () => {
    expect(rangeBounds('this-month', KARACHI, now)).toEqual({
      from: '2026-11-30T19:00:00.000Z',
      to: '2026-12-31T19:00:00.000Z',
    });
    expect(rangeBounds('last-3-months', KARACHI, now).from).toBe('2026-09-30T19:00:00.000Z');
    expect(rangeBounds('this-year', KARACHI, now).from).toBe('2025-12-31T19:00:00.000Z');
    expect(rangeBounds('all', KARACHI, now)).toEqual({});
  });

  it('repairs bad URL search params instead of failing', () => {
    expect(transactionSearchSchema.parse({ range: 'forever', type: 'GIFT', accountId: 'nope' })).toEqual({
      range: 'this-month',
    });
  });
});
