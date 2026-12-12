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

export const BILL_FREQUENCIES = ['WEEKLY', 'MONTHLY', 'YEARLY'] as const;
export type BillFrequency = (typeof BILL_FREQUENCIES)[number];

export interface Budget {
  id: string;
  userId: string;
  /** One budget per expense category, per month, in the user's currency. */
  categoryId: string;
  /** Minor units per month. */
  amount: number;
  /** Warn when spending reaches this share of the budget (1–100). */
  alertThresholdPct: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  /** Calendar date, YYYY-MM-DD. */
  targetDate: string | null;
  accountId: string | null;
  achievedAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecurringBill {
  id: string;
  userId: string;
  name: string;
  amount: number;
  frequency: BillFrequency;
  /** Start of the due day in the user's timezone. */
  nextDueAt: Date;
  remindDaysBefore: number;
  autoLog: boolean;
  accountId: string | null;
  categoryId: string | null;
  isActive: boolean;
  /** When the reminder for the current due date went out; null until then. */
  reminderSentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Reminder {
  id: string;
  userId: string;
  text: string;
  dueAt: Date;
  sentAt: Date | null;
  createdAt: Date;
}

// ── Groups (shared between users) ───────────────────────────────────────────

export const GROUP_ROLES = ['OWNER', 'ADMIN', 'MEMBER'] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

export const SPLIT_METHODS = ['EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES'] as const;
export type SplitMethod = (typeof SPLIT_METHODS)[number];

export interface Group {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  createdById: string | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** A place in a group: a signed-up user, or just a name until someone claims it with an invite. */
export interface GroupMember {
  id: string;
  groupId: string;
  userId: string | null;
  displayName: string;
  role: GroupRole;
  joinedAt: Date;
  /** Set when they left or were removed; their past expenses keep their name. */
  leftAt: Date | null;
}

export interface GroupExpenseShare {
  memberId: string;
  amount: number;
  /** What was entered: EXACT minor units, PERCENTAGE hundredths of a percent, SHARES a count; null for EQUAL. */
  value: number | null;
}

export interface GroupExpense {
  id: string;
  groupId: string;
  paidByMemberId: string;
  createdById: string | null;
  description: string;
  amount: number;
  splitMethod: SplitMethod;
  occurredAt: Date;
  createdAt: Date;
  updatedAt: Date;
  shares: GroupExpenseShare[];
}

export interface GroupSettlement {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  note: string | null;
  createdById: string | null;
  occurredAt: Date;
  createdAt: Date;
}

export interface GroupInvite {
  id: string;
  groupId: string;
  code: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

// ── Kameti (rotating savings committee, shared between users) ───────────────

export const KAMETI_FREQUENCIES = ['WEEKLY', 'MONTHLY'] as const;
export type KametiFrequency = (typeof KAMETI_FREQUENCIES)[number];

export const KAMETI_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'] as const;
export type KametiStatus = (typeof KAMETI_STATUSES)[number];

export const KAMETI_ROLES = ['ORGANIZER', 'MEMBER'] as const;
export type KametiRole = (typeof KAMETI_ROLES)[number];

export interface Kameti {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  /** What each member pays per round, in minor units. */
  contributionAmount: number;
  frequency: KametiFrequency;
  /** One round per member: everyone takes the pot once. */
  totalRounds: number;
  /** The first round whose pot hasn't been handed over yet. */
  currentRound: number;
  /** The first round's due date, YYYY-MM-DD. */
  startDate: string;
  status: KametiStatus;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** A place in a kameti: a signed-up user, or just a name until someone claims it with an invite. */
export interface KametiMember {
  id: string;
  kametiId: string;
  userId: string | null;
  displayName: string;
  role: KametiRole;
  /** The round in which they take the pot. */
  payoutRound: number;
  payoutReceivedAt: Date | null;
  joinedAt: Date;
}

/** One member's contribution for one round. Unconfirmed until the organizer confirms it. */
export interface KametiPayment {
  id: string;
  kametiId: string;
  memberId: string;
  round: number;
  amount: number;
  paidAt: Date;
  note: string | null;
  recordedById: string | null;
  confirmedAt: Date | null;
  createdAt: Date;
}

export interface KametiInvite {
  id: string;
  kametiId: string;
  code: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}
