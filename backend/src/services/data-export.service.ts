import type { Db } from '../lib/prisma';
import { listAccounts } from '../models/account.model';
import { listBills } from '../models/bill.model';
import { listBudgets } from '../models/budget.model';
import { listCategories } from '../models/category.model';
import { listGoals } from '../models/goal.model';
import { listPersons } from '../models/person.model';
import { listReminders } from '../models/reminder.model';
import { presentSettings } from '../presenters/user.presenter';
import { collectTransactions } from './transaction-io.service';
import { getUserProfile } from './user.service';

/** A full backup has a higher ceiling than a filtered CSV; beyond it the request is refused. */
export const BACKUP_TRANSACTION_LIMIT = 100_000;

export const BACKUP_FORMAT = 'fintrack-backup' as const;
export const BACKUP_VERSION = 1;

/** Drops the owner id from each record: the whole file belongs to one user. */
const withoutOwner = <T extends { userId: string }>(records: readonly T[]) =>
  records.map(({ userId: _userId, ...record }) => record);

/**
 * Everything the user has stored, as one JSON document they can keep or move elsewhere.
 * Amounts are integers in the smallest unit (paisa); dates are ISO 8601 in UTC.
 */
export const buildDataExport = async (db: Db, userId: string, now = new Date()) => {
  const profile = await getUserProfile(db, userId);
  const [accounts, categories, transactions, budgets, goals, bills, reminders, people] = await Promise.all([
    listAccounts(db, userId, { includeArchived: true }),
    listCategories(db, userId, { includeArchived: true }),
    collectTransactions(db, userId, {}, BACKUP_TRANSACTION_LIMIT),
    listBudgets(db, userId),
    listGoals(db, userId, { includeArchived: true }),
    listBills(db, userId, { includeInactive: true }),
    listReminders(db, userId, { includeSent: true }),
    listPersons(db, userId, { includeArchived: true }),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    amountsIn: 'minor units (paisa for PKR)',
    profile: {
      name: profile.name,
      email: profile.email,
      createdAt: profile.createdAt.toISOString(),
    },
    settings: presentSettings(profile.settings),
    accounts: withoutOwner(accounts),
    categories: withoutOwner(categories),
    transactions: withoutOwner(transactions),
    budgets: withoutOwner(budgets),
    goals: withoutOwner(goals),
    bills: withoutOwner(bills),
    reminders: withoutOwner(reminders),
    people: withoutOwner(people),
  };
};

export type DataExport = Awaited<ReturnType<typeof buildDataExport>>;
