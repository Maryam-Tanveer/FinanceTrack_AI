import { DEFAULT_CURRENCY } from '../config/constants';
import { ConflictError, NotFoundError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import {
  type AccountInput,
  countAccountReferences,
  createAccount as insertAccount,
  deleteAccount as removeAccount,
  findAccount,
  findAccountByName,
  listAccounts as findAccounts,
  sumAccountFlows,
  sumTransfersIn,
  updateAccount as saveAccount,
} from '../models/account.model';
import { findUserSettings } from '../models/user-settings.model';
import type { Account, AccountType, AccountWithBalance } from '../types/domain.types';
import { computeBalances, totalsByCurrency } from '../utils/ledger.util';

const withBalances = async (db: Db, userId: string, accounts: Account[]): Promise<AccountWithBalance[]> => {
  const ids = accounts.map((account) => account.id);
  const [flows, transfersIn] = await Promise.all([
    sumAccountFlows(db, userId, ids),
    sumTransfersIn(db, userId, ids),
  ]);
  return computeBalances(accounts, flows, transfersIn);
};

export const getOwnedAccount = async (db: Db, userId: string, id: string): Promise<Account> => {
  const account = await findAccount(db, userId, id);
  if (!account) throw new NotFoundError('Account');
  return account;
};

const assertNameAvailable = async (db: Db, userId: string, name: string, exceptId?: string) => {
  const existing = await findAccountByName(db, userId, name);
  if (existing && existing.id !== exceptId)
    throw new ConflictError(`You already have an account named "${name}".`);
};

export const listAccounts = async (db: Db, userId: string, options: { includeArchived: boolean }) => {
  const accounts = await withBalances(db, userId, await findAccounts(db, userId, options));
  return { accounts, totals: totalsByCurrency(accounts) };
};

export const getAccount = async (db: Db, userId: string, id: string): Promise<AccountWithBalance> => {
  const [account] = await withBalances(db, userId, [await getOwnedAccount(db, userId, id)]);
  return account;
};

export interface CreateAccountInput {
  name: string;
  type: AccountType;
  institution?: string | null;
  currency?: string;
  openingBalance?: number;
  numberLast4?: string | null;
}

export const createAccount = async (
  db: Db,
  userId: string,
  input: CreateAccountInput,
): Promise<AccountWithBalance> => {
  await assertNameAvailable(db, userId, input.name);
  const currency = input.currency ?? (await findUserSettings(db, userId))?.currency ?? DEFAULT_CURRENCY;
  const account = await insertAccount(db, userId, { ...input, currency });
  return { ...account, balance: account.openingBalance };
};

export interface UpdateAccountInput extends Partial<Omit<CreateAccountInput, 'currency'>> {
  sortOrder?: number;
  archived?: boolean;
}

export const updateAccount = async (
  db: Db,
  userId: string,
  id: string,
  { archived, ...changes }: UpdateAccountInput,
): Promise<AccountWithBalance> => {
  const account = await getOwnedAccount(db, userId, id);
  if (changes.name && changes.name.toLowerCase() !== account.name.toLowerCase()) {
    await assertNameAvailable(db, userId, changes.name, id);
  }
  const archiveChange: Partial<AccountInput> =
    archived === undefined ? {} : { archivedAt: archived ? (account.archivedAt ?? new Date()) : null };

  await saveAccount(db, id, { ...changes, ...archiveChange });
  return getAccount(db, userId, id);
};

/** Only unused accounts can be deleted; accounts with history should be archived instead. */
export const deleteAccount = async (db: Db, userId: string, id: string): Promise<void> => {
  const account = await getOwnedAccount(db, userId, id);
  const references = await countAccountReferences(db, userId, id);
  if (references > 0) {
    throw new ConflictError(`"${account.name}" has history and can't be deleted. Archive it instead.`);
  }
  await removeAccount(db, id);
};
