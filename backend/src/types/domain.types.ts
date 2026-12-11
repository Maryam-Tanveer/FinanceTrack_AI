/**
 * Domain types used by services, presenters and validators. Models convert database rows
 * (BigInt amounts, Prisma enums) into these. The enum lists mirror prisma/schema.prisma;
 * models fail to compile if the two drift apart.
 */

export const ACCOUNT_TYPES = ['CASH', 'BANK', 'MOBILE_WALLET', 'CARD', 'OTHER'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const CATEGORY_TYPES = ['EXPENSE', 'INCOME'] as const;
export type CategoryType = (typeof CATEGORY_TYPES)[number];

export const TRANSACTION_TYPES = [
  'EXPENSE',
  'INCOME',
  'TRANSFER',
  'LEND',
  'BORROW',
  'DEBT_COLLECTED',
  'DEBT_REPAID',
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_SOURCES = ['WEB', 'TELEGRAM', 'VOICE', 'RECEIPT', 'IMPORT', 'RECURRING'] as const;
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number];

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  institution: string | null;
  currency: string;
  /** Minor units. */
  openingBalance: number;
  numberLast4: string | null;
  sortOrder: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AccountWithBalance extends Account {
  /** Minor units: opening balance plus every non-deleted transaction. */
  balance: number;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: CategoryType;
  icon: string;
  sortOrder: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  /** Minor units, always positive. */
  amount: number;
  currency: string;
  originalAmount: number | null;
  originalCurrency: string | null;
  exchangeRate: number | null;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  personId: string | null;
  recurringBillId: string | null;
  note: string | null;
  tags: string[];
  occurredAt: Date;
  source: TransactionSource;
  rawInput: string | null;
  aiConfidence: number | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Person {
  id: string;
  userId: string;
  name: string;
  /** Other spellings the AI should match ("Ali K", "Ali bhai"). */
  aliases: string[];
  phone: string | null;
  note: string | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Minor units per currency. Positive: they owe the user. Negative: the user owes them. */
export type CurrencyAmounts = Record<string, number>;

export interface PersonWithBalance extends Person {
  balances: CurrencyAmounts;
}
