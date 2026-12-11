import { TZDate } from '@date-fns/tz';
import { DEFAULT_CATEGORIES } from '../../src/config/constants';
import type { Account, Category, Person } from '../../src/types/domain.types';
import type { ParseContext } from '../../src/utils/rules-parser.util';

const created = new Date(0);

const account = (id: string, name: string, overrides: Partial<Account> = {}): Account => ({
  id,
  userId: 'user-1',
  name,
  type: 'BANK',
  institution: null,
  currency: 'PKR',
  openingBalance: 0,
  numberLast4: null,
  sortOrder: 0,
  archivedAt: null,
  createdAt: created,
  updatedAt: created,
  ...overrides,
});

export const accounts: Account[] = [
  account('cash', 'Cash', { type: 'CASH' }),
  account('jazz', 'JazzCash', { type: 'MOBILE_WALLET', institution: 'jazzcash' }),
  account('meezan', 'Meezan Bank', { institution: 'meezan' }),
  account('payoneer', 'Payoneer', { type: 'OTHER', currency: 'USD' }),
];

export const categories: Category[] = DEFAULT_CATEGORIES.map((category, index) => ({
  id: category.name,
  userId: 'user-1',
  name: category.name,
  type: category.type,
  icon: category.icon,
  sortOrder: index,
  archivedAt: null,
  createdAt: created,
  updatedAt: created,
}));

const person = (id: string, name: string, aliases: string[] = []): Person => ({
  id,
  userId: 'user-1',
  name,
  aliases,
  phone: null,
  note: null,
  archivedAt: null,
  createdAt: created,
  updatedAt: created,
});

export const persons: Person[] = [person('ali', 'Ali Khan', ['Ali bhai']), person('sara', 'Sara')];

/** Saturday 12 December 2026, 15:00 in Karachi. */
export const now = new TZDate(2026, 11, 12, 15, 0, 'Asia/Karachi');

export const parseContext: ParseContext = { accounts, categories, persons, now };

export const draftContext = (rawInput: string) => ({
  accounts,
  categories,
  defaultCurrency: 'PKR',
  now: new Date(now.getTime()),
  rawInput,
});
