import { TZDate } from '@date-fns/tz';
import { differenceInCalendarDays } from 'date-fns';
import type { TransactionType } from '../types/domain.types';
import type { DraftField } from './draft.util';
import { formatMoney } from './money.util';

/** Telegram HTML mode only needs &, < and > escaped. */
export const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const TYPE_LABELS: Record<TransactionType, string> = {
  EXPENSE: 'Expense',
  INCOME: 'Income',
  TRANSFER: 'Transfer',
  LEND: 'Lent',
  BORROW: 'Borrowed',
  DEBT_COLLECTED: 'Got back',
  DEBT_REPAID: 'Paid back',
};

const MISSING_LABELS: Record<DraftField, string> = {
  amount: 'the amount',
  accountId: 'which account',
  toAccountId: 'which account it went to',
  personId: 'who it was with',
};

/** "Today", "Yesterday" or "11 Dec" in the user's timezone. */
export const formatDay = (date: Date, timezone: string, now: Date = new Date()): string => {
  const local = new TZDate(date.getTime(), timezone);
  const days = differenceInCalendarDays(new TZDate(now.getTime(), timezone), local);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return local.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: timezone });
};

/** Names for the IDs in a draft or transaction. */
export interface NameLookup {
  accounts: ReadonlyMap<string, string>;
  categories: ReadonlyMap<string, string>;
  persons: ReadonlyMap<string, string>;
}

export interface DraftView {
  type: TransactionType;
  amount: number | null;
  currency: string;
  originalAmount: number | null;
  originalCurrency: string | null;
  accountId: string | null;
  toAccountId: string | null;
  categoryId: string | null;
  personId: string | null;
  personName: string | null;
  note: string | null;
  occurredAt: Date;
  missing: DraftField[];
}

/** Drafts the bot can save: everything known, or only a new person to add. */
export const isSavable = (draft: Pick<DraftView, 'missing' | 'personName'>): boolean =>
  draft.missing.every((field) => field === 'personId' && Boolean(draft.personName));

const amountText = (draft: DraftView) =>
  draft.amount !== null
    ? formatMoney(draft.amount, draft.currency)
    : draft.originalAmount !== null && draft.originalCurrency
      ? `${formatMoney(draft.originalAmount, draft.originalCurrency)} (enter it in ${draft.currency} in the app)`
      : 'amount?';

/** One draft as two or three short lines. */
export const formatDraft = (draft: DraftView, names: NameLookup, timezone: string, now?: Date): string => {
  const name = (map: ReadonlyMap<string, string>, id: string | null) => (id ? (map.get(id) ?? '') : '');
  const person = name(names.persons, draft.personId) || draft.personName;
  const where =
    draft.type === 'TRANSFER'
      ? [name(names.accounts, draft.accountId), name(names.accounts, draft.toAccountId)]
          .filter(Boolean)
          .join(' → ')
      : name(names.accounts, draft.accountId);
  const details = [
    name(names.categories, draft.categoryId),
    person ? (draft.personId ? person : `${person} (new)`) : '',
    where,
    formatDay(draft.occurredAt, timezone, now),
  ].filter(Boolean);

  const lines = [
    `<b>${TYPE_LABELS[draft.type]}</b> · ${escapeHtml(amountText(draft))}`,
    escapeHtml(details.join(' · ')),
    ...(draft.note ? [`<i>${escapeHtml(draft.note)}</i>`] : []),
  ];
  const blocking = draft.missing.filter((field) => !(field === 'personId' && draft.personName));
  return blocking.length
    ? [...lines, `Needs ${blocking.map((field) => MISSING_LABELS[field]).join(' and ')}.`].join('\n')
    : lines.join('\n');
};

export const formatDraftPreview = (
  drafts: DraftView[],
  names: NameLookup,
  timezone: string,
  now?: Date,
): string => {
  const savable = drafts.filter(isSavable).length;
  const header =
    drafts.length === 1
      ? 'Save this?'
      : savable === drafts.length
        ? `Save these ${drafts.length}?`
        : 'Here is what I read:';
  const body = drafts.map((draft) => formatDraft(draft, names, timezone, now)).join('\n\n');
  const footer =
    savable === 0
      ? '\n\nSend it again with the missing details, or add it in the app.'
      : savable < drafts.length
        ? `\n\nSave will add the ${savable} complete one${savable === 1 ? '' : 's'}.`
        : '';
  return `${header}\n\n${body}${footer}`;
};

export interface BalanceLine {
  name: string;
  balance: number;
  currency: string;
}

export const formatBalances = (accounts: BalanceLine[], totals: Record<string, number>): string => {
  if (accounts.length === 0) return 'You have no accounts yet. Add one in the app.';
  const lines = accounts.map(
    (account) =>
      `${escapeHtml(account.name)}: <b>${escapeHtml(formatMoney(account.balance, account.currency))}</b>`,
  );
  const total = Object.entries(totals).map(([currency, amount]) => escapeHtml(formatMoney(amount, currency)));
  return [...lines, '', `Total: <b>${total.join(' + ')}</b>`].join('\n');
};

export interface SummaryView {
  currency: string;
  income: number;
  expense: number;
  net: number;
  topCategories: { name: string; amount: number }[];
}

export const formatSummary = (summary: SummaryView, monthLabel: string): string => {
  const money = (amount: number) => escapeHtml(formatMoney(amount, summary.currency));
  const top = summary.topCategories.length
    ? [
        '',
        'Top spending:',
        ...summary.topCategories.map((item) => `• ${escapeHtml(item.name)}: ${money(item.amount)}`),
      ]
    : [];
  return [
    `<b>${escapeHtml(monthLabel)}</b>`,
    `Income: ${money(summary.income)}`,
    `Spent: ${money(summary.expense)}`,
    `Left: <b>${money(summary.net)}</b>`,
    ...top,
  ].join('\n');
};

export interface RecentLine {
  type: TransactionType;
  amount: number;
  currency: string;
  label: string;
  occurredAt: Date;
}

export const formatRecent = (items: RecentLine[], timezone: string, now?: Date): string =>
  items.length
    ? items
        .map(
          (item) =>
            `${formatDay(item.occurredAt, timezone, now)} · ${TYPE_LABELS[item.type]} <b>${escapeHtml(formatMoney(item.amount, item.currency))}</b>${item.label ? ` · ${escapeHtml(item.label)}` : ''}`,
        )
        .join('\n')
    : 'No transactions yet.';

export const HELP_TEXT = [
  '<b>Log money by just typing it</b>, in English or Roman Urdu:',
  '• <code>500 lunch</code>',
  '• <code>kal 1.5k ka petrol jazzcash se</code>',
  '• <code>salary 2 lakh meezan</code>',
  '• <code>Ali ko 2000 udhaar diye</code>',
  '',
  'Or send a <b>voice note</b> or a <b>photo of a receipt</b>.',
  '',
  'I show what I understood, and nothing is saved until you tap Save.',
  '',
  '/balance: account balances',
  '/summary: this month so far',
  '/recent: last 5 transactions',
  '/undo: remove the last one saved here',
  '/unlink: disconnect this Telegram account',
].join('\n');
