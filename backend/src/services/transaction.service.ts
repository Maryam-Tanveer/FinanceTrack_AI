import { NotFoundError, ValidationError, type FieldIssue } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import { findAccount } from '../models/account.model';
import { findCategory } from '../models/category.model';
import { findPerson } from '../models/person.model';
import {
  createTransaction as insertTransaction,
  findTransaction,
  listTransactions as findTransactions,
  setTransactionDeleted,
  type TransactionData,
  type TransactionFilters,
  updateTransaction as saveTransaction,
} from '../models/transaction.model';
import type { Transaction, TransactionSource, TransactionType } from '../types/domain.types';
import { TRANSACTION_RULES, validateTransactionShape } from '../utils/ledger.util';

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  personId?: string | null;
  note?: string | null;
  tags?: string[];
  occurredAt?: Date;
  source?: TransactionSource;
  rawInput?: string | null;
  aiConfidence?: number | null;
  originalAmount?: number | null;
  originalCurrency?: string | null;
  exchangeRate?: number | null;
  /** Set when the transaction pays a recurring bill. */
  recurringBillId?: string | null;
}

type Draft = Omit<TransactionData, 'currency'>;

const toDraft = (input: TransactionInput): Draft => ({
  type: input.type,
  amount: input.amount,
  accountId: input.accountId,
  toAccountId: input.toAccountId ?? null,
  categoryId: input.categoryId ?? null,
  personId: input.personId ?? null,
  note: input.note?.trim() || null,
  tags: input.tags ?? [],
  occurredAt: input.occurredAt ?? new Date(),
  source: input.source ?? 'WEB',
  rawInput: input.rawInput ?? null,
  aiConfidence: input.aiConfidence ?? null,
  originalAmount: input.originalAmount ?? null,
  originalCurrency: input.originalCurrency ?? null,
  exchangeRate: input.exchangeRate ?? null,
  recurringBillId: input.recurringBillId ?? null,
});

/**
 * Checks shape rules, ownership and consistency of every referenced record.
 * `previous` is the stored version when updating: references that didn't change may be archived.
 * Returns the currency of the source account.
 */
const validateDraft = async (
  db: Db,
  userId: string,
  draft: Draft,
  previous?: Transaction,
): Promise<string> => {
  const shapeIssues = validateTransactionShape(draft);
  if (shapeIssues.length) throw new ValidationError('The transaction is invalid.', shapeIssues);

  const changed = (key: 'accountId' | 'toAccountId' | 'categoryId' | 'personId') =>
    previous?.[key] !== draft[key];
  const [account, toAccount, category, person] = await Promise.all([
    findAccount(db, userId, draft.accountId),
    draft.toAccountId ? findAccount(db, userId, draft.toAccountId) : null,
    draft.categoryId ? findCategory(db, userId, draft.categoryId) : null,
    draft.personId ? findPerson(db, userId, draft.personId) : null,
  ]);
  const expectedCategoryType = TRANSACTION_RULES[draft.type].categoryType;

  const issues: FieldIssue[] = [
    !account ? { path: 'accountId', message: 'Account not found.' } : null,
    account?.archivedAt && changed('accountId')
      ? { path: 'accountId', message: 'This account is archived.' }
      : null,
    draft.toAccountId && !toAccount ? { path: 'toAccountId', message: 'Account not found.' } : null,
    toAccount?.archivedAt && changed('toAccountId')
      ? { path: 'toAccountId', message: 'This account is archived.' }
      : null,
    account && toAccount && account.currency !== toAccount.currency
      ? { path: 'toAccountId', message: 'Transfers between different currencies are not supported yet.' }
      : null,
    draft.categoryId && !category ? { path: 'categoryId', message: 'Category not found.' } : null,
    category && category.type !== expectedCategoryType
      ? { path: 'categoryId', message: `Choose an ${expectedCategoryType?.toLowerCase()} category.` }
      : null,
    category?.archivedAt && changed('categoryId')
      ? { path: 'categoryId', message: 'This category is archived.' }
      : null,
    draft.personId && !person ? { path: 'personId', message: 'Person not found.' } : null,
    person?.archivedAt && changed('personId')
      ? { path: 'personId', message: 'This person is archived.' }
      : null,
  ].filter((issue): issue is FieldIssue => issue !== null);

  if (issues.length || !account) throw new ValidationError('The transaction is invalid.', issues);
  return account.currency;
};

export const getTransaction = async (db: Db, userId: string, id: string): Promise<Transaction> => {
  const transaction = await findTransaction(db, userId, id);
  if (!transaction) throw new NotFoundError('Transaction');
  return transaction;
};

export const listTransactions = (
  db: Db,
  userId: string,
  filters: TransactionFilters,
  page: { limit: number; cursor?: string },
) => findTransactions(db, userId, filters, page);

/** Validates a new transaction and returns the data to store. Use it to write the row together with other changes. */
export const prepareTransaction = async (
  db: Db,
  userId: string,
  input: TransactionInput,
): Promise<TransactionData> => {
  const draft = toDraft(input);
  const currency = await validateDraft(db, userId, draft);
  return { ...draft, currency };
};

export const createTransaction = async (
  db: Db,
  userId: string,
  input: TransactionInput,
): Promise<Transaction> => insertTransaction(db, userId, await prepareTransaction(db, userId, input));

export type TransactionUpdate = Partial<Omit<TransactionInput, 'source'>>;

export const updateTransaction = async (
  db: Db,
  userId: string,
  id: string,
  changes: TransactionUpdate,
): Promise<Transaction> => {
  const current = await getTransaction(db, userId, id);
  const draft = toDraft({ ...current, ...changes });
  const currency = await validateDraft(db, userId, draft, current);
  return saveTransaction(db, id, { ...draft, currency });
};

/** Soft delete, so the web app can offer "Undo". */
export const deleteTransaction = async (db: Db, userId: string, id: string): Promise<Transaction> => {
  await getTransaction(db, userId, id);
  return setTransactionDeleted(db, id, new Date());
};

export const restoreTransaction = async (db: Db, userId: string, id: string): Promise<Transaction> => {
  const transaction = await findTransaction(db, userId, id, { includeDeleted: true });
  if (!transaction) throw new NotFoundError('Transaction');
  return transaction.deletedAt ? setTransactionDeleted(db, id, null) : transaction;
};
