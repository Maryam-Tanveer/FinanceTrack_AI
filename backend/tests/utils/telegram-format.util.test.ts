import { describe, expect, it } from 'vitest';
import {
  type DraftView,
  escapeHtml,
  formatBalances,
  formatDay,
  formatDraft,
  formatDraftPreview,
  formatRecent,
  formatSummary,
  isSavable,
  type NameLookup,
} from '../../src/utils/telegram-format.util';

const TZ = 'Asia/Karachi';
const NOW = new Date('2026-12-12T10:00:00Z'); // 15:00 in Karachi

const names: NameLookup = {
  accounts: new Map([
    ['acc-cash', 'Cash'],
    ['acc-jazz', 'JazzCash'],
  ]),
  categories: new Map([['cat-food', 'Food']]),
  persons: new Map([['per-ali', 'Ali']]),
};

const draft = (overrides: Partial<DraftView> = {}): DraftView => ({
  type: 'EXPENSE',
  amount: 50000,
  currency: 'PKR',
  originalAmount: null,
  originalCurrency: null,
  accountId: 'acc-cash',
  toAccountId: null,
  categoryId: 'cat-food',
  personId: null,
  personName: null,
  note: 'lunch',
  occurredAt: NOW,
  missing: [],
  ...overrides,
});

describe('escapeHtml', () => {
  it('escapes the characters Telegram HTML mode cares about', () => {
    expect(escapeHtml('<b>Tom & Jerry</b>')).toBe('&lt;b&gt;Tom &amp; Jerry&lt;/b&gt;');
  });
});

describe('formatDay', () => {
  it('uses the user timezone for today and yesterday', () => {
    expect(formatDay(new Date('2026-12-11T20:00:00Z'), TZ, NOW)).toBe('Today'); // 01:00 on the 12th
    expect(formatDay(new Date('2026-12-11T18:00:00Z'), TZ, NOW)).toBe('Yesterday'); // 23:00 on the 11th
    expect(formatDay(new Date('2026-12-01T12:00:00Z'), TZ, NOW)).toBe('1 Dec');
  });
});

describe('isSavable', () => {
  it('accepts complete drafts and drafts that only name a new person', () => {
    expect(isSavable({ missing: [], personName: null })).toBe(true);
    expect(isSavable({ missing: ['personId'], personName: 'Bilal' })).toBe(true);
    expect(isSavable({ missing: ['personId'], personName: null })).toBe(false);
    expect(isSavable({ missing: ['amount'], personName: null })).toBe(false);
  });
});

describe('formatDraft', () => {
  it('shows type, amount, details and note', () => {
    expect(formatDraft(draft(), names, TZ, NOW)).toBe(
      '<b>Expense</b> · Rs 500\nFood · Cash · Today\n<i>lunch</i>',
    );
  });

  it('marks new people and shows transfer direction', () => {
    expect(
      formatDraft(
        draft({ type: 'LEND', categoryId: null, note: null, personName: 'Bilal', missing: ['personId'] }),
        names,
        TZ,
        NOW,
      ),
    ).toBe('<b>Lent</b> · Rs 500\nBilal (new) · Cash · Today');
    expect(
      formatDraft(
        draft({ type: 'TRANSFER', categoryId: null, note: null, toAccountId: 'acc-jazz' }),
        names,
        TZ,
        NOW,
      ),
    ).toBe('<b>Transfer</b> · Rs 500\nCash → JazzCash · Today');
  });

  it('says what is missing and escapes user text', () => {
    const text = formatDraft(draft({ amount: null, note: '<script>', missing: ['amount'] }), names, TZ, NOW);
    expect(text).toContain('amount?');
    expect(text).toContain('&lt;script&gt;');
    expect(text).toContain('Needs the amount.');
  });
});

describe('formatDraftPreview', () => {
  it('asks to save a single complete draft', () => {
    expect(formatDraftPreview([draft()], names, TZ, NOW).startsWith('Save this?')).toBe(true);
  });

  it('explains partial and unsavable sets', () => {
    const partial = formatDraftPreview(
      [draft(), draft({ amount: null, missing: ['amount'] })],
      names,
      TZ,
      NOW,
    );
    expect(partial).toContain('Save will add the 1 complete one.');
    const none = formatDraftPreview([draft({ amount: null, missing: ['amount'] })], names, TZ, NOW);
    expect(none).toContain('Send it again with the missing details');
  });
});

describe('formatBalances, formatSummary and formatRecent', () => {
  it('lists balances with a total', () => {
    expect(formatBalances([{ name: 'Cash', balance: 150000, currency: 'PKR' }], { PKR: 150000 })).toBe(
      'Cash: <b>Rs 1,500</b>\n\nTotal: <b>Rs 1,500</b>',
    );
    expect(formatBalances([], {})).toContain('no accounts');
  });

  it('summarises the month', () => {
    const text = formatSummary(
      {
        currency: 'PKR',
        income: 10000000,
        expense: 2500000,
        net: 7500000,
        topCategories: [{ name: 'Food', amount: 2500000 }],
      },
      'December 2026',
    );
    expect(text).toContain('Income: Rs 100,000');
    expect(text).toContain('Left: <b>Rs 75,000</b>');
    expect(text).toContain('• Food: Rs 25,000');
  });

  it('lists recent transactions or says there are none', () => {
    expect(
      formatRecent(
        [{ type: 'INCOME', amount: 100, currency: 'PKR', label: 'Salary', occurredAt: NOW }],
        TZ,
        NOW,
      ),
    ).toBe('Today · Income <b>Rs 1</b> · Salary');
    expect(formatRecent([], TZ, NOW)).toBe('No transactions yet.');
  });
});
