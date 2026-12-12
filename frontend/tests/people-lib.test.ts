import { describe, expect, it } from 'vitest';
import {
  balanceIn,
  balanceSentence,
  formatRaastId,
  isRaastId,
  normalizeRaastId,
  otherBalances,
  personEntryDefaults,
  personEntrySchema,
  personFormSchema,
  requestMessage,
  settleEntry,
  splitPersons,
  toPersonEntryBody,
  whatsappLink,
  type Person,
} from '@/features/persons/lib';
import { isPersonType, personEntryLabel, transactionTitle } from '@/features/transactions/lib';

const person = (overrides: Partial<Person> = {}): Person => ({
  id: 'p1',
  name: 'Ali',
  aliases: [],
  phone: null,
  note: null,
  balances: {},
  archivedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

describe('balances', () => {
  it('reads the balance in one currency and lists the others', () => {
    const ali = person({ balances: { PKR: 500000, USD: -2000 } });
    expect(balanceIn(ali, 'PKR')).toBe(500000);
    expect(balanceIn(ali, 'EUR')).toBe(0);
    expect(otherBalances(ali, 'PKR')).toEqual([{ currency: 'USD', amount: -2000 }]);
  });

  it('describes who owes whom', () => {
    expect(balanceSentence('Ali', 500000, 'PKR')).toBe('Ali owes you Rs 5,000');
    expect(balanceSentence('Ali', -250000, 'PKR')).toBe('You owe Ali Rs 2,500');
    expect(balanceSentence('Ali', 0, 'PKR')).toBe('You and Ali are settled up');
  });

  it('settles with the opposite entry for the full balance', () => {
    expect(settleEntry(500000)).toEqual({ type: 'DEBT_COLLECTED', amount: 500000 });
    expect(settleEntry(-250000)).toEqual({ type: 'DEBT_REPAID', amount: 250000 });
    expect(settleEntry(0)).toBeNull();
  });

  it('puts the largest open balances first and archived people apart', () => {
    const { active, archived } = splitPersons(
      [
        person({ id: 'a', name: 'Zara' }),
        person({ id: 'b', name: 'Bilal', balances: { PKR: -900000 } }),
        person({ id: 'c', name: 'Ali', balances: { PKR: 100000 } }),
        person({ id: 'd', name: 'Old', archivedAt: '2026-12-02T00:00:00.000Z' }),
      ],
      'PKR',
    );
    expect(active.map((item) => item.id)).toEqual(['b', 'c', 'a']);
    expect(archived.map((item) => item.id)).toEqual(['d']);
  });
});

describe('person form', () => {
  it('splits aliases and empties optional fields', () => {
    expect(
      personFormSchema.parse({ name: ' Ali ', aliases: 'Ali bhai, , Alu ', phone: '', note: '' }),
    ).toEqual({ name: 'Ali', aliases: ['Ali bhai', 'Alu'], phone: null, note: null });
  });

  it('rejects a bad phone number', () => {
    expect(personFormSchema.safeParse({ name: 'Ali', aliases: '', phone: 'call me', note: '' }).success).toBe(
      false,
    );
  });
});

describe('person entries', () => {
  it('starts a settle-up entry with the balance', () => {
    const now = new Date('2026-12-12T10:00:00.000Z');
    expect(
      personEntryDefaults('Asia/Karachi', { type: 'DEBT_COLLECTED', personId: 'p1', amount: 500000, now }),
    ).toMatchObject({ type: 'DEBT_COLLECTED', personId: 'p1', amount: '5000', date: '2026-12-12' });
  });

  it('builds the API body without category or destination', () => {
    const values = personEntrySchema.parse({
      type: 'LEND',
      personId: 'p1',
      amount: '2,000',
      accountId: 'a1',
      date: '2026-12-12',
      note: '',
    });
    expect(
      toPersonEntryBody(values, 'Asia/Karachi', undefined, new Date('2026-12-12T10:00:00.000Z')),
    ).toEqual({
      type: 'LEND',
      amount: 200000,
      accountId: 'a1',
      personId: 'p1',
      toAccountId: null,
      categoryId: null,
      note: null,
      occurredAt: '2026-12-12T10:00:00.000Z',
    });
  });

  it('labels person entries', () => {
    expect(isPersonType('LEND')).toBe(true);
    expect(isPersonType('EXPENSE')).toBe(false);
    expect(personEntryLabel('DEBT_COLLECTED', 'Ali')).toBe('Ali paid you back');
    expect(transactionTitle({ type: 'BORROW' }, { person: 'Ali' })).toBe('Borrowed from Ali');
    expect(transactionTitle({ type: 'BORROW' }, {})).toBe('Borrowed');
    expect(transactionTitle({ type: 'EXPENSE' }, { category: 'Food' })).toBe('Food');
  });
});

describe('payment request', () => {
  it('normalizes and checks Raast IDs', () => {
    expect(normalizeRaastId('+92 300-1234567')).toBe('03001234567');
    expect(isRaastId('03001234567')).toBe(true);
    expect(isRaastId(normalizeRaastId('pk36 scbl 0000 0011 2345 6702'))).toBe(true);
    expect(isRaastId('12345')).toBe(false);
    expect(formatRaastId('03001234567')).toBe('0300 1234567');
    expect(formatRaastId('PK36SCBL0000001123456702')).toBe('PK36 SCBL 0000 0011 2345 6702');
  });

  it('writes the message with or without a Raast ID', () => {
    expect(requestMessage({ name: 'Ali', amount: 500000, currency: 'PKR', raastId: '03001234567' })).toBe(
      'Hi Ali, a reminder that Rs 5,000 is still pending from you. You can send it through Raast to 0300 1234567. Thank you!',
    );
    expect(requestMessage({ name: 'Ali', amount: 500000, currency: 'PKR' })).not.toContain('Raast');
  });

  it('opens the chat directly when the phone is known', () => {
    expect(whatsappLink('Hi', '0300 1234567')).toBe('https://wa.me/923001234567?text=Hi');
    expect(whatsappLink('Hi there', null)).toBe('https://wa.me/?text=Hi%20there');
  });
});
