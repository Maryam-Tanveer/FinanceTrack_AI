import { describe, expect, it } from 'vitest';
import { buildParseMessages, readAiDrafts } from '../../src/utils/ai-parse.util';
import { parseContext } from '../fixtures/parse-context';

const reply = (transactions: unknown[]) => ({ response: { transactions } });

/** Reads drafts and fails the test if the answer was rejected. */
const read = (raw: unknown) => {
  const drafts = readAiDrafts(raw, parseContext);
  if (!drafts) throw new Error('Expected drafts');
  return drafts;
};

describe('readAiDrafts', () => {
  it('matches names to the user’s records, fuzzily and by alias', () => {
    const [expense, loan] = read(
      reply([
        {
          type: 'EXPENSE',
          amount: 1500,
          account: 'Jazz cash',
          category: 'food',
          note: 'Lunch',
          date: '2026-12-11',
        },
        { type: 'lend', amount: '2,000', account: 'meezan', person: 'ali bhai', confidence: 0.9 },
      ]),
    );
    expect(expense).toMatchObject({
      type: 'EXPENSE',
      amount: 150_000,
      accountId: 'jazz',
      categoryId: 'Food & Dining',
      note: 'Lunch',
    });
    expect(expense.occurredAt?.toISOString()).toBe('2026-12-11T07:00:00.000Z');
    expect(loan).toMatchObject({
      type: 'LEND',
      amount: 200_000,
      accountId: 'meezan',
      personId: 'ali',
      confidence: 0.9,
    });
  });

  it('keeps unknown people as names to suggest', () => {
    const [draft] = read(reply([{ type: 'LEND', amount: 500, person: 'Bilal' }]));
    expect(draft).toMatchObject({ personId: null, personName: 'Bilal' });
  });

  it('reads JSON wrapped in text and cleans up empty values', () => {
    const raw = {
      response:
        'Sure! {"transactions":[{"type":"INCOME","amount":5000,"currency":"","category":"Salary","account":"null"}]}',
    };
    expect(readAiDrafts(raw, parseContext)?.[0]).toMatchObject({
      type: 'INCOME',
      currency: null,
      accountId: null,
      categoryId: 'Salary',
    });
  });

  it('drops values that do not fit: categories on transfers, future dates, bad amounts', () => {
    const [draft] = read(
      reply([{ type: 'TRANSFER', amount: -5, category: 'Food & Dining', date: '2027-01-01' }]),
    );
    expect(draft).toMatchObject({ amount: null, categoryId: null, occurredAt: null });
  });

  it('returns null for unusable answers so the rules parser takes over', () => {
    expect(readAiDrafts(reply([]), parseContext)).toBeNull();
    expect(readAiDrafts({ response: 'I cannot help with that.' }, parseContext)).toBeNull();
    expect(readAiDrafts(reply([{ type: 'SPENDING', amount: 5 }]), parseContext)).toBeNull();
  });
});

describe('buildParseMessages', () => {
  it('gives the model today’s date and the user’s own names, and keeps the text in the user message', () => {
    const [system, user] = buildParseMessages('500 lunch', parseContext, 'PKR');
    expect(system.content).toContain('Today is Saturday, 2026-12-12');
    expect(system.content).toContain('JazzCash (PKR)');
    expect(system.content).toContain('Ali Khan (also: Ali bhai)');
    expect(system.content).not.toContain('500 lunch');
    expect(user).toEqual({ role: 'user', content: '500 lunch' });
  });
});
