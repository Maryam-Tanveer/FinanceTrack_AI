import { TZDate } from '@date-fns/tz';
import { DEFAULT_TIMEZONE } from '../config/constants';
import { AppError, ValidationError, type FieldIssue } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import { findAccount, listAccounts } from '../models/account.model';
import { listCategories } from '../models/category.model';
import { listPersons } from '../models/person.model';
import {
  createTransactions,
  listAccountMovements,
  listTransactions,
  type TransactionData,
  type TransactionFilters,
} from '../models/transaction.model';
import { findUserSettings } from '../models/user-settings.model';
import type { Transaction, TransactionType } from '../types/domain.types';
import { toCsv, toDecimalAmount } from '../utils/csv.util';
import { resolveTimezone } from '../utils/date.util';
import { dayIn, importMoment, importWindow, markDuplicates } from '../utils/import.util';
import { suggestCategoryId } from '../utils/rules-parser.util';

/** Exports stop here; a bigger history is exported a date range at a time. */
export const EXPORT_LIMIT = 20_000;
const EXPORT_PAGE = 500;

const TYPE_NAMES: Record<TransactionType, string> = {
  EXPENSE: 'Expense',
  INCOME: 'Income',
  TRANSFER: 'Transfer',
  LEND: 'Lent',
  BORROW: 'Borrowed',
  DEBT_COLLECTED: 'Debt collected',
  DEBT_REPAID: 'Debt repaid',
};

export const EXPORT_COLUMNS = [
  'Date',
  'Time',
  'Type',
  'Amount',
  'Currency',
  'Account',
  'To account',
  'Category',
  'Person',
  'Note',
  'Tags',
  'Source',
] as const;

const userTimezone = async (db: Db, userId: string) =>
  resolveTimezone((await findUserSettings(db, userId))?.timezone, DEFAULT_TIMEZONE);

/** Every matching transaction, newest first, read a page at a time. Past `limit` it refuses. */
export const collectTransactions = async (
  db: Db,
  userId: string,
  filters: TransactionFilters,
  limit = EXPORT_LIMIT,
) => {
  const items: Transaction[] = [];
  let cursor: string | undefined;
  do {
    const page = await listTransactions(db, userId, filters, { limit: EXPORT_PAGE, cursor });
    items.push(...page.items);
    if (items.length > limit) {
      throw new AppError(
        'EXPORT_TOO_LARGE',
        `More than ${limit.toLocaleString('en')} transactions match. Export a shorter date range.`,
        422,
      );
    }
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items;
};

const pad = (value: number) => String(value).padStart(2, '0');

/** One CSV row per transaction, with names instead of ids and times in the user's timezone. */
export const transactionsToCsv = (
  transactions: readonly Transaction[],
  names: {
    accounts: Map<string, string>;
    categories: Map<string, string>;
    persons: Map<string, string>;
  },
  timezone: string,
): string =>
  toCsv([
    EXPORT_COLUMNS,
    ...transactions.map((transaction) => {
      const local = new TZDate(transaction.occurredAt.getTime(), timezone);
      const lookup = (map: Map<string, string>, id: string | null) => (id ? (map.get(id) ?? '') : '');
      return [
        dayIn(transaction.occurredAt, timezone),
        `${pad(local.getHours())}:${pad(local.getMinutes())}`,
        TYPE_NAMES[transaction.type],
        toDecimalAmount(transaction.amount),
        transaction.currency,
        lookup(names.accounts, transaction.accountId),
        lookup(names.accounts, transaction.toAccountId),
        lookup(names.categories, transaction.categoryId),
        lookup(names.persons, transaction.personId),
        transaction.note,
        transaction.tags.join('; '),
        transaction.source.toLowerCase(),
      ];
    }),
  ]);

export const exportTransactionsCsv = async (
  db: Db,
  userId: string,
  filters: TransactionFilters,
): Promise<{ csv: string; count: number }> => {
  const [transactions, accounts, categories, persons, timezone] = await Promise.all([
    collectTransactions(db, userId, filters),
    listAccounts(db, userId, { includeArchived: true }),
    listCategories(db, userId, { includeArchived: true }),
    listPersons(db, userId, { includeArchived: true }),
    userTimezone(db, userId),
  ]);
  const byId = (items: readonly { id: string; name: string }[]) =>
    new Map(items.map((item) => [item.id, item.name]));
  const csv = transactionsToCsv(
    transactions,
    { accounts: byId(accounts), categories: byId(categories), persons: byId(persons) },
    timezone,
  );
  return { csv, count: transactions.length };
};

export interface ImportRow {
  /** YYYY-MM-DD, in the user's timezone. */
  date: string;
  type: 'EXPENSE' | 'INCOME';
  amount: number;
  note?: string | null;
  categoryId?: string | null;
}

export interface ImportResult {
  /** Per row, in order: the category it gets (chosen or suggested) and whether it looks already recorded. */
  rows: { categoryId: string | null; duplicate: boolean }[];
  /** How many were saved; 0 on a dry run. */
  created: number;
}

/**
 * Imports statement rows into one account. A dry run only reports suggested categories and likely
 * duplicates, so the user can review; the real run saves every row it is given in one statement.
 */
export const importTransactions = async (
  db: Db,
  userId: string,
  { accountId, rows, dryRun }: { accountId: string; rows: readonly ImportRow[]; dryRun: boolean },
): Promise<ImportResult> => {
  const [account, categories, timezone] = await Promise.all([
    findAccount(db, userId, accountId),
    listCategories(db, userId, { includeArchived: false }),
    userTimezone(db, userId),
  ]);
  if (!account)
    throw new ValidationError('The import is invalid.', [
      { path: 'accountId', message: 'Account not found.' },
    ]);
  if (account.archivedAt) {
    throw new ValidationError('The import is invalid.', [
      { path: 'accountId', message: 'This account is archived.' },
    ]);
  }

  const categoriesById = new Map(categories.map((category) => [category.id, category]));
  const issues: FieldIssue[] = rows.flatMap((row, index) => {
    if (!row.categoryId) return [];
    const category = categoriesById.get(row.categoryId);
    if (!category) return [{ path: `rows.${index}.categoryId`, message: 'Category not found.' }];
    return category.type === row.type
      ? []
      : [{ path: `rows.${index}.categoryId`, message: `Choose an ${row.type.toLowerCase()} category.` }];
  });
  if (issues.length) throw new ValidationError('The import is invalid.', issues);

  const resolved = rows.map((row) => ({
    ...row,
    note: row.note?.trim() || null,
    categoryId: row.categoryId ?? suggestCategoryId(row.note ?? '', row.type, categories),
  }));

  if (dryRun) {
    const existing = await listAccountMovements(
      db,
      userId,
      accountId,
      importWindow(
        rows.map((row) => row.date),
        timezone,
      ),
    );
    const duplicates = markDuplicates(
      rows,
      existing.map((item) => ({ ...item, date: dayIn(item.occurredAt, timezone) })),
    );
    return {
      rows: resolved.map((row, index) => ({
        categoryId: row.categoryId,
        duplicate: duplicates[index] ?? false,
      })),
      created: 0,
    };
  }

  const data: TransactionData[] = resolved.map((row) => ({
    type: row.type,
    amount: row.amount,
    currency: account.currency,
    accountId,
    toAccountId: null,
    categoryId: row.categoryId,
    personId: null,
    note: row.note,
    tags: [],
    occurredAt: importMoment(row.date, timezone),
    source: 'IMPORT',
    rawInput: null,
    aiConfidence: null,
    originalAmount: null,
    originalCurrency: null,
    exchangeRate: null,
    recurringBillId: null,
  }));
  const created = await createTransactions(db, userId, data);
  return { rows: resolved.map((row) => ({ categoryId: row.categoryId, duplicate: false })), created };
};
