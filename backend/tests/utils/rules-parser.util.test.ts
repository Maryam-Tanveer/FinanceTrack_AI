import { describe, expect, it } from 'vitest';
import { finalizeDraft } from '../../src/utils/draft.util';
import { parseWithRules } from '../../src/utils/rules-parser.util';
import { draftContext, parseContext } from '../fixtures/parse-context';

const parse = (text: string) =>
  parseWithRules(text, parseContext).map((candidate) => finalizeDraft(candidate, draftContext(text)));
const one = (text: string) => {
  const drafts = parse(text);
  expect(drafts).toHaveLength(1);
  return drafts[0];
};

describe('parseWithRules', () => {
  it('reads a simple expense and defaults to the cash account', () => {
    expect(one('500 lunch')).toMatchObject({
      type: 'EXPENSE',
      amount: 50_000,
      currency: 'PKR',
      accountId: 'cash',
      categoryId: 'Food & Dining',
      note: 'Lunch',
      missing: [],
    });
  });

  it('understands Roman Urdu, "k" amounts, accounts and "kal"', () => {
    const draft = one('kal 1.5k ka petrol jazzcash se');
    expect(draft).toMatchObject({ type: 'EXPENSE', amount: 150_000, accountId: 'jazz', categoryId: 'Fuel' });
    expect(draft.occurredAt.toISOString()).toBe('2026-12-11T07:00:00.000Z'); // noon in Karachi
  });

  it('reads income in lakh', () => {
    expect(one('Got salary 2.5 lakh in meezan')).toMatchObject({
      type: 'INCOME',
      amount: 25_000_000,
      accountId: 'meezan',
      categoryId: 'Salary',
    });
  });

  it('links loans to known people, by alias too', () => {
    expect(one('Ali ko 2000 udhaar diye')).toMatchObject({ type: 'LEND', personId: 'ali', missing: [] });
    expect(one('Ali bhai ko 3000 wapas diye')).toMatchObject({ type: 'DEBT_REPAID', personId: 'ali' });
    expect(one('Sara ne 1000 wapas kiye')).toMatchObject({ type: 'DEBT_COLLECTED', personId: 'sara' });
  });

  it('suggests new people and asks for missing ones', () => {
    expect(one('Bilal ko 2000 udhaar diye')).toMatchObject({
      type: 'LEND',
      personId: null,
      personName: 'Bilal',
      missing: ['personId'],
    });
    expect(one('udhaar diye 500')).toMatchObject({ type: 'LEND', missing: ['personId'] });
  });

  it('does not treat a returned purchase as a debt', () => {
    expect(one('returned shoes, got refund 3000')).toMatchObject({ type: 'INCOME', categoryId: 'Refunds' });
  });

  it('reads transfer direction', () => {
    expect(one('transfer 5000 from meezan to jazzcash')).toMatchObject({
      type: 'TRANSFER',
      accountId: 'meezan',
      toAccountId: 'jazz',
      categoryId: null,
    });
    expect(one('moved 3000 to jazz cash')).toMatchObject({
      type: 'TRANSFER',
      accountId: 'cash',
      toAccountId: 'jazz',
    });
  });

  it('splits several transactions and shares the account and date', () => {
    const drafts = parse('lunch 500 and rickshaw 300 from jazzcash yesterday');
    expect(drafts.map(({ amount, categoryId, accountId }) => ({ amount, categoryId, accountId }))).toEqual([
      { amount: 50_000, categoryId: 'Food & Dining', accountId: 'jazz' },
      { amount: 30_000, categoryId: 'Transport', accountId: 'jazz' },
    ]);
    expect(drafts.every((draft) => draft.occurredAt.toISOString() === '2026-12-11T07:00:00.000Z')).toBe(true);
  });

  it('keeps commas inside amounts and reads explicit dates', () => {
    const draft = one('paid 1,250.50 for medicines on 3 Dec');
    expect(draft).toMatchObject({ amount: 125_050, categoryId: 'Health' });
    expect(draft.occurredAt.toISOString()).toBe('2026-12-03T07:00:00.000Z');
  });

  it('reads day-first numeric dates and weekdays', () => {
    expect(one('12/11 1000 rent').occurredAt.toISOString()).toBe('2026-11-12T07:00:00.000Z');
    expect(one('on monday 400 chai').occurredAt.toISOString()).toBe('2026-12-07T07:00:00.000Z');
  });

  it('ignores phone numbers', () => {
    expect(one('sent 700 bill to 0300-1234567')).toMatchObject({ amount: 70_000 });
  });

  it('picks an account in the named currency', () => {
    expect(one('$20 netflix')).toMatchObject({
      amount: 2_000,
      currency: 'USD',
      accountId: 'payoneer',
      categoryId: 'Entertainment',
    });
  });

  it('never converts currencies itself', () => {
    expect(one('$20 netflix from jazzcash')).toMatchObject({
      amount: null,
      currency: 'PKR',
      originalAmount: 2_000,
      originalCurrency: 'USD',
      missing: ['amount'],
    });
  });

  it('never invents an amount', () => {
    const draft = one('spent on groceries');
    expect(draft).toMatchObject({ amount: null, categoryId: 'Groceries', missing: ['amount'] });
    expect(draft.aiConfidence).toBeLessThan(0.5);
  });

  it('never reads a phone number as the amount', () => {
    expect(one('Call 03084045205 for payment')).toMatchObject({ amount: null });
    expect(one('+923001234567 ko 1000 bheje')).toMatchObject({ amount: 100_000 });
  });

  it('only treats real month names as dates', () => {
    const draft = one('Bought items at Imtiaz Super Market 3200');
    expect(draft).toMatchObject({ amount: 320_000, categoryId: 'Groceries' });
    expect(draft.occurredAt.toISOString()).toBe('2026-12-12T10:00:00.000Z'); // now, not "March 32"
    expect(one('decent 5 chai 900').occurredAt.toISOString()).toBe('2026-12-12T10:00:00.000Z'); // not 5 Dec
    expect(one('paid 700 on 5 March').occurredAt.toISOString()).toBe('2026-03-05T07:00:00.000Z');
  });

  it('reads hazar and lac amounts and known merchants', () => {
    expect(one('1.5 hazar groceries')).toMatchObject({ amount: 150_000, categoryId: 'Groceries' });
    expect(one('1 lac rent')).toMatchObject({ amount: 10_000_000, categoryId: 'Rent' });
    expect(one('Paid K-Electric bill 4500')).toMatchObject({
      amount: 450_000,
      categoryId: 'Bills & Utilities',
    });
    expect(one('Rode Careem captain 650')).toMatchObject({ amount: 65_000, categoryId: 'Transport' });
  });

  it('drops leftover joining words from the note', () => {
    expect(one('2 hazaar ka doodh').note).toBe('Doodh');
    const [, second] = parse('Spent 500 on lunch and 300 on rickshaw');
    expect(second).toMatchObject({ amount: 30_000, note: 'Rickshaw', categoryId: 'Transport' });
  });
});
