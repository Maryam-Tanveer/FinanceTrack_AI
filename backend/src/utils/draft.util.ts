import type { Account, Category, TransactionType } from '../types/domain.types';
import { TRANSACTION_RULES } from './ledger.util';

/** What a parser read from a message, before defaults and consistency rules are applied. */
export interface DraftCandidate {
  type: TransactionType;
  /** Minor units, in `currency` when one was named. Null when the message has no amount. */
  amount: number | null;
  /** Currency named in the message, if any. */
  currency: string | null;
  accountId: string | null;
  toAccountId: string | null;
  categoryId: string | null;
  personId: string | null;
  /** A person named in the message who isn't in the user's list yet. */
  personName: string | null;
  note: string | null;
  occurredAt: Date | null;
  confidence: number;
}

export const DRAFT_FIELDS = ['amount', 'accountId', 'toAccountId', 'personId'] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number];

/** A transaction ready for the user to confirm; `missing` lists what must be filled in before saving. */
export interface TransactionDraft {
  type: TransactionType;
  amount: number | null;
  currency: string;
  /** Set when the message named an amount in another currency than the account's. */
  originalAmount: number | null;
  originalCurrency: string | null;
  accountId: string | null;
  toAccountId: string | null;
  categoryId: string | null;
  personId: string | null;
  personName: string | null;
  note: string | null;
  occurredAt: Date;
  rawInput: string;
  aiConfidence: number;
  missing: DraftField[];
}

export interface DraftContext {
  /** Active accounts, in display order. */
  accounts: readonly Account[];
  categories: readonly Category[];
  defaultCurrency: string;
  now: Date;
  rawInput: string;
}

/** The account to use when the message names none: one in the named currency, else cash, else the first. */
export const defaultAccount = (accounts: readonly Account[], currency: string | null): Account | null =>
  (currency ? accounts.find((account) => account.currency === currency) : undefined) ??
  accounts.find((account) => account.type === 'CASH') ??
  accounts[0] ??
  null;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Applies the transaction type's rules and defaults, and lists what is still missing. */
export const finalizeDraft = (candidate: DraftCandidate, context: DraftContext): TransactionDraft => {
  const rule = TRANSACTION_RULES[candidate.type];
  const account =
    context.accounts.find((item) => item.id === candidate.accountId) ??
    defaultAccount(
      context.accounts.filter((item) => item.id !== candidate.toAccountId),
      candidate.currency,
    );

  const toAccountId =
    rule.flow === 'transfer' &&
    candidate.toAccountId !== account?.id &&
    context.accounts.some((item) => item.id === candidate.toAccountId)
      ? candidate.toAccountId
      : null;
  const categoryId =
    rule.categoryType &&
    context.categories.some((item) => item.id === candidate.categoryId && item.type === rule.categoryType)
      ? candidate.categoryId
      : null;
  const personId = rule.requiresPerson ? candidate.personId : null;

  const currency = account?.currency ?? candidate.currency ?? context.defaultCurrency;
  const isForeign =
    candidate.currency !== null && candidate.currency !== currency && candidate.amount !== null;
  const amount = isForeign ? null : candidate.amount;

  const missing: DraftField[] = [
    ...(amount === null ? (['amount'] as const) : []),
    ...(account ? [] : (['accountId'] as const)),
    ...(rule.flow === 'transfer' && !toAccountId ? (['toAccountId'] as const) : []),
    ...(rule.requiresPerson && !personId ? (['personId'] as const) : []),
  ];

  return {
    type: candidate.type,
    amount,
    currency,
    originalAmount: isForeign ? candidate.amount : null,
    originalCurrency: isForeign ? candidate.currency : null,
    accountId: account?.id ?? null,
    toAccountId,
    categoryId,
    personId,
    personName: rule.requiresPerson && !personId ? candidate.personName : null,
    note: candidate.note?.trim() || null,
    occurredAt: candidate.occurredAt ?? context.now,
    rawInput: context.rawInput,
    aiConfidence: clamp01(candidate.confidence),
    missing,
  };
};
