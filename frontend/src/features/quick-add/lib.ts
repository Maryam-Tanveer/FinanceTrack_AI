import type { Schemas } from '@/lib/api-types';
import { fromDateInput, toDateInput } from '@/lib/dates';
import { parseMoneyInput, toAmountInput } from '@/lib/money';
import type { TransactionType } from '@/features/transactions/lib';

export type Draft = Schemas['TransactionDraft'];
export type ParseResult = Schemas['ParseResult']['data'] & { text?: string };
export type QuickAddSource = 'WEB' | 'VOICE' | 'RECEIPT';

/** Types that need a category, a receiving account, or a person. */
export const CATEGORY_TYPES: readonly TransactionType[] = ['EXPENSE', 'INCOME'];
export const PERSON_TYPES: readonly TransactionType[] = ['LEND', 'BORROW', 'DEBT_COLLECTED', 'DEBT_REPAID'];

/** Every type, in the order people think of them. */
export const DRAFT_TYPE_OPTIONS: readonly { value: TransactionType; label: string }[] = [
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'INCOME', label: 'Income' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'LEND', label: 'Lent to someone' },
  { value: 'BORROW', label: 'Borrowed from someone' },
  { value: 'DEBT_COLLECTED', label: 'Got money back' },
  { value: 'DEBT_REPAID', label: 'Paid someone back' },
];

/** `personId` value meaning "add the person the message named". */
export const NEW_PERSON = 'new';

export const QUICK_ADD_EXAMPLES = [
  'kal 1.5k ka petrol jazzcash se',
  'salary 2 lakh meezan mein aayi',
  'Ali ko 2000 udhaar diye',
  '500 lunch, 300 chai',
];

export const MAX_TEXT_LENGTH = 500;

/** A draft as the user edits it: form-style strings, plus what is needed to save it. */
export interface DraftRow {
  key: string;
  include: boolean;
  type: TransactionType;
  /** As typed, e.g. "1,500" or "1.5k". */
  amount: string;
  accountId: string;
  toAccountId: string;
  categoryId: string;
  /** A person's id, NEW_PERSON, or empty. */
  personId: string;
  /** The name to add when personId is NEW_PERSON. */
  newPersonName: string;
  /** yyyy-MM-dd in the user's timezone. */
  date: string;
  note: string;
  /** The moment the AI read; kept when the date is not changed. */
  occurredAt: string;
  rawInput: string;
  aiConfidence: number;
  /** "USD 20" when the message used another currency; the user enters the converted amount. */
  writtenAs: string | null;
}

export interface RowOptions {
  timezone: string;
  /** Used when the message did not say which account. */
  defaultAccountId: string;
}

export const toRows = (drafts: readonly Draft[], { timezone, defaultAccountId }: RowOptions): DraftRow[] =>
  drafts.map((draft, index) => ({
    key: `${index}-${draft.occurredAt}`,
    include: true,
    type: draft.type,
    amount: draft.amount === null ? '' : toAmountInput(draft.amount),
    accountId: draft.accountId ?? defaultAccountId,
    toAccountId: draft.toAccountId ?? '',
    categoryId: draft.categoryId ?? '',
    personId: draft.personId ?? (draft.personName ? NEW_PERSON : ''),
    newPersonName: draft.personName ?? '',
    date: toDateInput(draft.occurredAt, timezone),
    note: draft.note ?? '',
    occurredAt: draft.occurredAt,
    rawInput: draft.rawInput,
    aiConfidence: draft.aiConfidence,
    writtenAs:
      draft.originalAmount !== null && draft.originalCurrency
        ? `${draft.originalCurrency} ${toAmountInput(draft.originalAmount)}`
        : null,
  }));

/** Changing the type drops fields that no longer apply (a category of the wrong kind, a person). */
export const withType = (
  row: DraftRow,
  type: TransactionType,
  categories: readonly Schemas['Category'][],
): DraftRow => {
  const category = categories.find((item) => item.id === row.categoryId);
  return {
    ...row,
    type,
    categoryId: category && category.type === type ? row.categoryId : '',
    toAccountId: type === 'TRANSFER' ? row.toAccountId : '',
  };
};

export type RowField = 'amount' | 'accountId' | 'toAccountId' | 'personId' | 'date';

/** What is still wrong with a row, by field. Empty when it can be saved. */
export const rowIssues = (row: DraftRow): Partial<Record<RowField, string>> => {
  const issues: Partial<Record<RowField, string>> = {};
  const amount = parseMoneyInput(row.amount);
  if (amount === null || amount <= 0) issues.amount = 'Enter an amount.';
  if (!row.accountId) issues.accountId = 'Pick an account.';
  if (row.type === 'TRANSFER') {
    if (!row.toAccountId) issues.toAccountId = 'Pick the account the money goes to.';
    else if (row.toAccountId === row.accountId) issues.toAccountId = 'Pick a different account.';
  }
  if (PERSON_TYPES.includes(row.type)) {
    if (!row.personId || (row.personId === NEW_PERSON && !row.newPersonName.trim())) {
      issues.personId = 'Pick a person.';
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) issues.date = 'Pick a date.';
  return issues;
};

export const isRowReady = (row: DraftRow): boolean => Object.keys(rowIssues(row)).length === 0;

/** Names of people to add before saving, once each (ignoring case). */
export const newPeopleIn = (rows: readonly DraftRow[]): string[] => {
  const names = new Map<string, string>();
  for (const row of rows) {
    if (!row.include || !PERSON_TYPES.includes(row.type) || row.personId !== NEW_PERSON) continue;
    const name = row.newPersonName.trim();
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  return [...names.values()];
};

export interface BodyOptions {
  timezone: string;
  source: QuickAddSource;
  /** Ids of people just added, by lower-case name. */
  newPersonIds?: ReadonlyMap<string, string>;
  now?: Date;
}

/** The POST /transactions body for a ready row. */
export const toCreateBody = (
  row: DraftRow,
  { timezone, source, newPersonIds = new Map(), now = new Date() }: BodyOptions,
): Schemas['CreateTransaction'] => {
  const personId =
    row.personId === NEW_PERSON
      ? (newPersonIds.get(row.newPersonName.trim().toLowerCase()) ?? null)
      : row.personId;
  const dateUnchanged = toDateInput(row.occurredAt, timezone) === row.date;
  return {
    type: row.type,
    amount: parseMoneyInput(row.amount) ?? 0,
    accountId: row.accountId,
    toAccountId: row.type === 'TRANSFER' ? row.toAccountId : null,
    categoryId: CATEGORY_TYPES.includes(row.type) && row.categoryId ? row.categoryId : null,
    personId: PERSON_TYPES.includes(row.type) ? personId || null : null,
    note: row.note.trim() || null,
    occurredAt: dateUnchanged ? row.occurredAt : fromDateInput(row.date, timezone, now),
    source,
    rawInput: row.rawInput.slice(0, 1000) || null,
    aiConfidence: row.aiConfidence,
  };
};

/** Size that fits inside `max` × `max` without enlarging. Receipts stay readable at 1600 px. */
export const fitWithin = (width: number, height: number, max = 1600): { width: number; height: number } => {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

/** Recording formats the backend accepts, best first. Safari records MP4, others WebM or Ogg. */
const RECORDING_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

export const pickRecordingType = (isSupported: (type: string) => boolean): string | null =>
  RECORDING_TYPES.find((type) => isSupported(type)) ?? null;

/** File name for an upload, so the server sees a sensible extension. */
export const recordingFileName = (mimeType: string): string => {
  if (mimeType.includes('mp4')) return 'voice-note.m4a';
  if (mimeType.includes('ogg')) return 'voice-note.ogg';
  return 'voice-note.webm';
};

/** "0:07" */
export const formatDuration = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
