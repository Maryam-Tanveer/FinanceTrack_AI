import { describe, expect, it } from 'vitest';
import {
  buildDrafts,
  detectDateOrder,
  findHeaderRow,
  guessMapping,
  inBatches,
  initialOptions,
  mappingProblem,
  parseCsv,
  parseStatementAmount,
  parseStatementDate,
} from '@/features/csv-import/lib';
import type { Schemas } from '@/lib/api-types';

const category = (id: string, name: string, type: 'EXPENSE' | 'INCOME') =>
  ({ id, name, type, archivedAt: null }) as Schemas['Category'];

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, line breaks, BOM and CRLF', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n"two\nlines",3\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['two\nlines', '3'],
    ]);
  });

  it('detects semicolons and tabs', () => {
    expect(parseCsv('a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('keeps blank rows so row numbers match', () => {
    expect(parseCsv('a\n\nb')).toEqual([['a'], [''], ['b']]);
  });
});

describe('columns', () => {
  it('guesses bank statement headers', () => {
    expect(
      guessMapping(['Txn Date', 'Value Date', 'Narration', 'Withdrawal Amt', 'Deposit Amt', 'Balance']),
    ).toEqual({
      date: 0,
      description: 2,
      amount: null,
      debit: 3,
      credit: 4,
      type: null,
      category: null,
    });
  });

  it('skips account details above the header', () => {
    const rows = parseCsv(
      'Account Statement\nAccount: 0123\n\nDate,Description,Debit,Credit\n01/12/2026,Tea,100,',
    );
    expect(findHeaderRow(rows)).toBe(3);
    expect(initialOptions(rows).amountStyle).toBe('debit-credit');
  });

  it('recognizes our own export', () => {
    const options = initialOptions(
      parseCsv('Date,Time,Type,Amount,Currency,Account,To account,Category,Person,Note'),
    );
    expect(options.amountStyle).toBe('with-type');
    expect(options.mapping).toMatchObject({ date: 0, type: 2, amount: 3, category: 7, description: 9 });
  });

  it('says what is missing', () => {
    const options = initialOptions([['Date', 'Debit']]);
    expect(mappingProblem({ ...options, amountStyle: 'debit-credit' })).toBe(
      'Choose the debit and credit columns.',
    );
    expect(mappingProblem({ ...options, mapping: { ...options.mapping, date: null } })).toBe(
      'Choose the date column.',
    );
  });
});

describe('dates', () => {
  it('reads common formats', () => {
    expect(parseStatementDate('2026-12-31', 'DMY')).toBe('2026-12-31');
    expect(parseStatementDate('31/12/2026 14:05', 'DMY')).toBe('2026-12-31');
    expect(parseStatementDate('03/04/26', 'DMY')).toBe('2026-04-03');
    expect(parseStatementDate('03/04/26', 'MDY')).toBe('2026-03-04');
    expect(parseStatementDate('31-Dec-2026', 'DMY')).toBe('2026-12-31');
    expect(parseStatementDate('31 December 2026', 'DMY')).toBe('2026-12-31');
    expect(parseStatementDate('Dec 31, 2026', 'DMY')).toBe('2026-12-31');
  });

  it('rejects impossible dates and text', () => {
    expect(parseStatementDate('31/02/2026', 'DMY')).toBeNull();
    expect(parseStatementDate('Opening balance', 'DMY')).toBeNull();
  });

  it('chooses month first only when the data needs it', () => {
    expect(detectDateOrder(['01/02/2026', '13/02/2026'])).toBe('DMY');
    expect(detectDateOrder(['02/13/2026'])).toBe('MDY');
    expect(detectDateOrder(['01/02/2026'])).toBe('DMY');
  });
});

describe('amounts', () => {
  it('reads statement styles', () => {
    expect(parseStatementAmount('Rs 1,250.50')).toBe(125050);
    expect(parseStatementAmount('-500')).toBe(-50000);
    expect(parseStatementAmount('(500.00)')).toBe(-50000);
    expect(parseStatementAmount('500 DR')).toBe(-50000);
    expect(parseStatementAmount('500CR')).toBe(50000);
    expect(parseStatementAmount('PKR 2,000-')).toBe(-200000);
    expect(parseStatementAmount('+75')).toBe(7500);
    expect(parseStatementAmount('')).toBeNull();
    expect(parseStatementAmount('n/a')).toBeNull();
  });
});

describe('buildDrafts', () => {
  const categories = [category('c-food', 'Food & Dining', 'EXPENSE'), category('c-pay', 'Salary', 'INCOME')];

  it('turns a debit/credit statement into drafts and lists bad lines', () => {
    const rows = parseCsv(
      [
        'Date,Description,Debit,Credit,Balance',
        '01/12/2026,Careem ride,350,,9650',
        '02/12/2026,Salary Dec,,"150,000",159650',
        'Opening balance,,,,10000',
        '33/12/2026,Bad date,10,,',
        '03/12/2026,Nothing,,,',
      ].join('\n'),
    );
    const { drafts, skipped } = buildDrafts(rows, initialOptions(rows), categories);
    expect(drafts).toEqual([
      { line: 2, date: '2026-12-01', type: 'EXPENSE', amount: 35000, note: 'Careem ride', categoryId: null },
      { line: 3, date: '2026-12-02', type: 'INCOME', amount: 15000000, note: 'Salary Dec', categoryId: null },
    ]);
    expect(skipped).toEqual([
      { line: 5, reason: 'Date not recognised: "33/12/2026"' },
      { line: 6, reason: 'No debit or credit amount' },
    ]);
  });

  it('signs a single amount column, optionally flipped', () => {
    const rows = parseCsv('Date,Details,Amount\n2026-12-01,Lunch,-800\n2026-12-02,Refund,200');
    const options = initialOptions(rows);
    expect(buildDrafts(rows, options, []).drafts.map((draft) => draft.type)).toEqual(['EXPENSE', 'INCOME']);
    expect(
      buildDrafts(rows, { ...options, positiveIsExpense: true }, []).drafts.map((draft) => draft.type),
    ).toEqual(['INCOME', 'EXPENSE']);
  });

  it('re-imports our own export with categories, skipping other types', () => {
    const rows = parseCsv(
      [
        'Date,Time,Type,Amount,Currency,Account,To account,Category,Person,Note',
        "2026-12-01,13:30,Expense,1250.50,PKR,Cash,,Food & Dining,,'-5 discount",
        '2026-12-01,14:00,Transfer,100.00,PKR,Cash,Bank,,,',
        '2026-12-01,15:00,Income,500.00,PKR,Cash,,Salary,,',
      ].join('\n'),
    );
    const { drafts, skipped } = buildDrafts(rows, initialOptions(rows), categories);
    expect(drafts.map(({ type, amount, categoryId, note }) => ({ type, amount, categoryId, note }))).toEqual([
      { type: 'EXPENSE', amount: 125050, categoryId: 'c-food', note: '-5 discount' },
      { type: 'INCOME', amount: 50000, categoryId: 'c-pay', note: null },
    ]);
    expect(skipped).toEqual([{ line: 3, reason: '"Transfer" can\'t be imported, only expenses and income' }]);
  });
});

it('splits into batches', () => {
  expect(inBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
});
