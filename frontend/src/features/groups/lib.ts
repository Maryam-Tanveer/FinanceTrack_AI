import { z } from 'zod';
import type { MoneyTone } from '@/components/Money';
import type { Schemas } from '@/lib/api-types';
import { fromDateInput, toDateInput } from '@/lib/dates';
import { positiveMoney } from '@/lib/form-fields';
import { formatMoney, parseMoneyInput, toAmountInput } from '@/lib/money';

export type GroupSummary = Schemas['GroupSummary'];
export type Group = Schemas['GroupDetail'];
export type GroupMember = Schemas['GroupMember'];
export type GroupRole = Schemas['GroupRole'];
export type GroupTransfer = Schemas['GroupTransfer'];
export type GroupInvite = Schemas['GroupInvite'];
export type GroupExpense = Schemas['GroupExpense'];
export type GroupSettlement = Schemas['GroupSettlement'];
export type ActivityItem = Schemas['GroupActivity']['data'][number];
export type SplitMethod = Schemas['SplitMethod'];
export type InvitePreview = Schemas['InvitePreview']['data'];

// ── Who and where things stand ──────────────────────────────────────────────

export const isManager = (role: GroupRole): boolean => role === 'OWNER' || role === 'ADMIN';

export const ROLE_LABELS: Record<GroupRole, string> = { OWNER: 'Owner', ADMIN: 'Admin', MEMBER: 'Member' };

/** "You" for the viewer, otherwise their name. */
export const memberLabel = (member: Pick<GroupMember, 'displayName' | 'isYou'> | undefined): string =>
  member ? (member.isYou ? 'You' : member.displayName) : 'Someone';

/** Members still in the group, the viewer first, then by name. */
export const activeMembers = (members: readonly GroupMember[]): GroupMember[] =>
  members
    .filter((member) => !member.leftAt)
    .sort((a, b) => Number(b.isYou) - Number(a.isYou) || a.displayName.localeCompare(b.displayName));

/** Positive: they get money back. Negative: they owe. */
export const balanceTone = (balance: number): MoneyTone =>
  balance > 0 ? 'income' : balance < 0 ? 'expense' : 'muted';

/** Short status in the group list: "You get back", "You owe", "Settled up". */
export const myBalanceStatus = (balance: number): string =>
  balance > 0 ? 'You get back' : balance < 0 ? 'You owe' : 'Settled up';

/** The headline on a group's page. */
export const myBalanceSentence = (balance: number, currency: string): string =>
  balance > 0
    ? `You get back ${formatMoney(balance, currency)}`
    : balance < 0
      ? `You owe ${formatMoney(-balance, currency)}`
      : 'You are settled up';

/** "gets back", "owes", "settled up" ("get back", "owe" for the viewer). */
export const balanceVerb = (balance: number, isYou = false): string =>
  balance > 0 ? (isYou ? 'get back' : 'gets back') : balance < 0 ? (isYou ? 'owe' : 'owes') : 'settled up';

/** "gets back Rs 2,000", "owes Rs 500", "settled up": next to a member's name. */
export const memberBalanceText = (balance: number, currency: string, isYou = false): string =>
  balance === 0
    ? balanceVerb(balance, isYou)
    : `${balanceVerb(balance, isYou)} ${formatMoney(Math.abs(balance), currency)}`;

/** "Ali pays You" reads badly, so: "Ali pays you", "You pay Sara". */
export const transferSentence = (
  transfer: GroupTransfer,
  membersById: ReadonlyMap<string, GroupMember>,
  currency: string,
): string => {
  const from = membersById.get(transfer.fromMemberId);
  const to = membersById.get(transfer.toMemberId);
  const amount = formatMoney(transfer.amount, currency);
  if (from?.isYou) return `You pay ${memberLabel(to)} ${amount}`;
  return `${memberLabel(from)} pays ${to?.isYou ? 'you' : memberLabel(to)} ${amount}`;
};

/** Your part in an expense, Splitwise style: "you lent Rs 2,000", "you borrowed Rs 1,000". */
export const expenseImpact = (
  expense: Pick<GroupExpense, 'paidByMemberId' | 'amount' | 'shares'>,
  myMemberId: string,
): { label: string; amount: number; tone: MoneyTone } => {
  const myShare = expense.shares.find((share) => share.memberId === myMemberId)?.amount ?? 0;
  if (expense.paidByMemberId === myMemberId) {
    const lent = expense.amount - myShare;
    return lent > 0
      ? { label: 'you lent', amount: lent, tone: 'income' }
      : { label: 'just you', amount: 0, tone: 'muted' };
  }
  return myShare > 0
    ? { label: 'you borrowed', amount: myShare, tone: 'expense' }
    : { label: 'not involved', amount: 0, tone: 'muted' };
};

/** Groups with money still to sort out first (largest first), then by most recent activity. */
export const sortGroups = (groups: readonly GroupSummary[]) => {
  const sorted = [...groups].sort(
    (a, b) => Math.abs(b.myBalance) - Math.abs(a.myBalance) || b.updatedAt.localeCompare(a.updatedAt),
  );
  return {
    active: sorted.filter((group) => !group.archivedAt),
    archived: sorted.filter((group) => group.archivedAt),
  };
};

// ── Invites ─────────────────────────────────────────────────────────────────

export const inviteUrl = (code: string, origin: string): string => `${origin}/join/${code}`;

export const inviteMessage = (groupName: string, url: string): string =>
  `Join "${groupName}" on FinTrack to split our expenses: ${url}`;

export const whatsappShareLink = (message: string): string =>
  `https://wa.me/?text=${encodeURIComponent(message)}`;

// ── Splitting ───────────────────────────────────────────────────────────────

/** 100% in hundredths of a percent, as the API counts percentages. */
export const WHOLE_PERCENT = 10_000;

export const SPLIT_METHOD_OPTIONS: readonly { value: SplitMethod; label: string }[] = [
  { value: 'EQUAL', label: 'Equally' },
  { value: 'EXACT', label: 'Amounts' },
  { value: 'PERCENTAGE', label: 'Percent' },
  { value: 'SHARES', label: 'Shares' },
];

/** Same rule as the server: rounded-down parts, leftover paisa to the largest remainders. */
export const splitByWeights = (amount: number, weights: readonly number[]): number[] => {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return weights.map(() => 0);
  const exact = weights.map((weight) => (amount * weight) / total);
  const parts = exact.map(Math.floor);
  let left = amount - parts.reduce((sum, part) => sum + part, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    parts[index] = (parts[index] ?? 0) + 1;
    left -= 1;
  }
  return parts;
};

/** "33.33" → 3333 hundredths of a percent; null when it isn't a percentage. */
export const parsePercentInput = (input: string): number | null => {
  const value = input.trim().replace(/%$/, '').trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value)) return null;
  const hundredths = Math.round(Number(value) * 100);
  return hundredths <= WHOLE_PERCENT ? hundredths : null;
};

export const formatPercent = (hundredths: number): string =>
  `${(hundredths / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 })}%`;

/** "2" → 2 shares; null unless a whole number from 0 to 1000. */
export const parseSharesInput = (input: string): number | null => {
  const value = input.trim();
  if (!/^\d{1,4}$/.test(value)) return null;
  const shares = Number(value);
  return shares <= 1000 ? shares : null;
};

/** How one part's typed value is read for a method; empty counts as zero. */
const readValue = (method: SplitMethod, input: string): number | null => {
  if (!input.trim()) return 0;
  if (method === 'EXACT') return parseMoneyInput(input);
  if (method === 'PERCENTAGE') return parsePercentInput(input);
  if (method === 'SHARES') return parseSharesInput(input);
  return 0;
};

export interface SplitRow {
  memberId: string;
  included: boolean;
  /** What was typed: an amount, a percentage or a share count (unused for equal splits). */
  value: string;
}

export interface SplitPreview {
  /** Each included member's share, in order (0 while the split can't be worked out yet). */
  shares: Map<string, number>;
  /** What is still to assign: minor units for amounts, hundredths for percentages; null otherwise. */
  remaining: number | null;
  error: string | null;
  /** The API's `split` field, when the split is valid. */
  parts: { memberId: string; value?: number }[] | null;
}

/** Works out the split as the user types, with what is left to assign and what is wrong. */
export const previewSplit = (
  amount: number | null,
  method: SplitMethod,
  rows: readonly SplitRow[],
): SplitPreview => {
  const included = rows.filter((row) => row.included);
  const fail = (error: string, remaining: number | null = null): SplitPreview => ({
    shares: new Map(),
    remaining,
    error,
    parts: null,
  });
  if (included.length === 0) return fail('Choose at least one person to share it.');
  const values = included.map((row) => readValue(method, row.value));
  const invalid = values.findIndex((value) => value === null || value < 0);
  if (invalid !== -1) {
    const what = { EQUAL: '', EXACT: 'an amount', PERCENTAGE: 'a percentage', SHARES: 'a whole number' }[
      method
    ];
    return fail(`Enter ${what} for each person, or untick them.`);
  }
  const numbers = values as number[];
  const total = numbers.reduce((sum, value) => sum + value, 0);
  if (amount === null || amount <= 0) {
    if (method === 'PERCENTAGE') return fail('Enter the amount first.', WHOLE_PERCENT - total);
    return fail('Enter the amount first.');
  }

  let shares: number[];
  let remaining: number | null = null;
  if (method === 'EQUAL') {
    shares = splitByWeights(
      amount,
      included.map(() => 1),
    );
  } else if (method === 'EXACT') {
    remaining = amount - total;
    if (remaining !== 0)
      return fail(
        remaining > 0 ? 'Some of it is not assigned yet.' : 'That is more than the amount.',
        remaining,
      );
    shares = numbers;
  } else if (method === 'PERCENTAGE') {
    remaining = WHOLE_PERCENT - total;
    if (remaining !== 0) return fail('The percentages must add up to 100%.', remaining);
    shares = splitByWeights(amount, numbers);
  } else {
    if (total === 0) return fail('Give at least one person a share.');
    shares = splitByWeights(amount, numbers);
  }
  return {
    shares: new Map(included.map((row, index) => [row.memberId, shares[index] ?? 0])),
    remaining,
    error: null,
    parts: included.map((row, index) =>
      method === 'EQUAL' ? { memberId: row.memberId } : { memberId: row.memberId, value: numbers[index] },
    ),
  };
};

/** What to show in a part's box when switching methods or editing: the stored value, typed back. */
const valueInput = (method: SplitMethod, value: number | null): string => {
  if (value === null) return '';
  if (method === 'EXACT') return toAmountInput(value);
  if (method === 'PERCENTAGE') return String(value / 100);
  return String(value);
};

// ── Forms ───────────────────────────────────────────────────────────────────

export const groupFormSchema = z.object({
  name: z.string().trim().min(1, 'Give the group a name.').max(60, 'Use 60 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(200, 'Use 200 characters or fewer.')
    .transform((value) => value || null),
});
export type GroupFormInput = z.input<typeof groupFormSchema>;
export type GroupFormOutput = z.output<typeof groupFormSchema>;

export const memberNameSchema = z.object({
  displayName: z.string().trim().min(1, 'Enter a name.').max(40, 'Use 40 characters or fewer.'),
});
export type MemberNameInput = z.input<typeof memberNameSchema>;

export const expenseFormSchema = z.object({
  description: z.string().trim().min(1, 'Say what it was for.').max(100, 'Use 100 characters or fewer.'),
  amount: positiveMoney(),
  paidByMemberId: z.string().min(1, 'Choose who paid.'),
  date: z.iso.date('Pick a date.'),
  splitMethod: z.enum(['EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES']),
  rows: z.array(z.object({ memberId: z.string(), included: z.boolean(), value: z.string() })),
});
export type ExpenseFormInput = z.input<typeof expenseFormSchema>;
export type ExpenseFormOutput = z.output<typeof expenseFormSchema>;

/** A new expense paid by the viewer and shared equally by everyone; or an existing one, as entered. */
export const expenseFormDefaults = (
  group: Pick<Group, 'members' | 'myMemberId'>,
  expense: GroupExpense | undefined,
  timezone: string,
  now: Date = new Date(),
): ExpenseFormInput => {
  const members = activeMembers(group.members);
  const method = expense?.splitMethod ?? 'EQUAL';
  const shares = new Map(expense?.shares.map((share) => [share.memberId, share]) ?? []);
  // Someone who has left still shows on an old expense they were part of.
  const ids = [
    ...members.map((member) => member.id),
    ...[...shares.keys()].filter((id) => !members.some((member) => member.id === id)),
  ];
  return {
    description: expense?.description ?? '',
    amount: expense ? toAmountInput(expense.amount) : '',
    paidByMemberId: expense?.paidByMemberId ?? group.myMemberId,
    date: toDateInput(expense?.occurredAt ?? now, timezone),
    splitMethod: method,
    rows: ids.map((memberId) => ({
      memberId,
      included: expense ? shares.has(memberId) : true,
      value: valueInput(method, shares.get(memberId)?.value ?? null),
    })),
  };
};

/** The API body, once the split checks out; otherwise the message to show. */
export const toExpenseBody = (
  values: ExpenseFormOutput,
  timezone: string,
  keepTime?: string,
): { body: Schemas['GroupExpenseInput'] } | { error: string } => {
  const split = previewSplit(values.amount, values.splitMethod, values.rows);
  if (!split.parts) return { error: split.error ?? 'Check the split.' };
  return {
    body: {
      description: values.description,
      amount: values.amount,
      paidByMemberId: values.paidByMemberId,
      // Editing without changing the day keeps the original time.
      occurredAt:
        keepTime && toDateInput(keepTime, timezone) === values.date
          ? keepTime
          : fromDateInput(values.date, timezone),
      splitMethod: values.splitMethod,
      split: split.parts,
    },
  };
};

export const settlementFormSchema = z
  .object({
    fromMemberId: z.string().min(1, 'Choose who paid.'),
    toMemberId: z.string().min(1, 'Choose who got the money.'),
    amount: positiveMoney(),
    date: z.iso.date('Pick a date.'),
    note: z
      .string()
      .trim()
      .max(200, 'Use 200 characters or fewer.')
      .transform((value) => value || null),
  })
  .refine((values) => values.fromMemberId !== values.toMemberId, {
    message: 'Choose two different people.',
    path: ['toMemberId'],
  });
export type SettlementFormInput = z.input<typeof settlementFormSchema>;
export type SettlementFormOutput = z.output<typeof settlementFormSchema>;

/** Starts from a suggested payment, or from the viewer paying the first person they owe. */
export const settlementFormDefaults = (
  group: Pick<Group, 'members' | 'myMemberId' | 'transfers'>,
  transfer: GroupTransfer | undefined,
  timezone: string,
  now: Date = new Date(),
): SettlementFormInput => {
  const start =
    transfer ??
    group.transfers.find(
      (item) => item.fromMemberId === group.myMemberId || item.toMemberId === group.myMemberId,
    );
  const other = activeMembers(group.members).find((member) => !member.isYou);
  return {
    fromMemberId: start?.fromMemberId ?? group.myMemberId,
    toMemberId: start?.toMemberId ?? other?.id ?? '',
    amount: start ? toAmountInput(start.amount) : '',
    date: toDateInput(now, timezone),
    note: '',
  };
};
