import { z } from 'zod';
import type { Schemas } from '@/lib/api-types';
import { positiveMoney } from '@/lib/form-fields';
import { formatMoney, toAmountInput } from '@/lib/money';

export type KametiSummary = Schemas['KametiSummary'];
export type Kameti = Schemas['KametiDetail'];
export type KametiMember = Schemas['KametiMember'];
export type KametiRound = Schemas['KametiRound'];
export type KametiPayment = Schemas['KametiPayment'];
export type KametiFrequency = Schemas['KametiFrequency'];
export type KametiInvitePreview = Schemas['KametiInvitePreview']['data'];

export const FREQUENCY_LABELS: Record<KametiFrequency, string> = { WEEKLY: 'Weekly', MONTHLY: 'Monthly' };
const PER_ROUND: Record<KametiFrequency, string> = { WEEKLY: 'a week', MONTHLY: 'a month' };

export const memberLabel = (member: Pick<KametiMember, 'displayName' | 'isYou'> | undefined): string =>
  member ? (member.isYou ? 'You' : member.displayName) : 'Nobody yet';

/** "Rs 10,000 a month · 10 people" */
export const kametiTerms = (
  kameti: Pick<Kameti, 'contributionAmount' | 'currency' | 'frequency'>,
  memberCount: number,
): string =>
  `${formatMoney(kameti.contributionAmount, kameti.currency)} ${PER_ROUND[kameti.frequency]} · ${memberCount} ${
    memberCount === 1 ? 'person' : 'people'
  }`;

/** Running kametis first (by next due date), then finished, then cancelled. */
export const sortKametis = (kametis: readonly KametiSummary[]): KametiSummary[] => {
  const rank = { ACTIVE: 0, COMPLETED: 1, CANCELLED: 2 } as const;
  return [...kametis].sort(
    (a, b) =>
      rank[a.status] - rank[b.status] ||
      (a.nextDueDate ?? '9999').localeCompare(b.nextDueDate ?? '9999') ||
      a.name.localeCompare(b.name),
  );
};

/** One line for the list: where the user stands in this kameti. */
export const summaryLine = (kameti: KametiSummary): string => {
  if (kameti.status === 'CANCELLED') return 'Cancelled';
  if (kameti.status === 'COMPLETED') return 'Finished';
  if (kameti.memberCount < 2) return 'Add people to start';
  const turn = kameti.myPayoutReceived ? 'you took the pot' : `your turn: round ${kameti.myTurn}`;
  return `Round ${kameti.currentRound} of ${kameti.totalRounds} · ${turn}`;
};

export const PAYMENT_STATUS_LABELS = {
  PAID: 'Paid',
  PENDING: 'Waiting for confirmation',
  UNPAID: 'Not paid yet',
} as const;

// ── Rounds ──────────────────────────────────────────────────────────────────

export type MemberRoundStatus = 'paid' | 'pending' | 'unpaid';

/** Each member's payment for one round, in payout order. */
export const roundPayments = (
  kameti: Pick<Kameti, 'members' | 'payments'>,
  round: number,
): { member: KametiMember; payment: KametiPayment | undefined; status: MemberRoundStatus }[] =>
  kameti.members.map((member) => {
    const payment = kameti.payments.find((item) => item.memberId === member.id && item.round === round);
    return { member, payment, status: payment ? (payment.confirmedAt ? 'paid' : 'pending') : 'unpaid' };
  });

export type RoundPhase = 'taken' | 'current' | 'overdue' | 'upcoming';

/** Where a round stands today: its pot handed over, the one in progress (late or not), or ahead. */
export const roundPhase = (round: KametiRound, currentRound: number, today: string): RoundPhase => {
  if (round.payoutReceivedAt) return 'taken';
  if (round.round === currentRound) return round.dueDate < today ? 'overdue' : 'current';
  return 'upcoming';
};

/** "3 of 10 paid", with the ones waiting for confirmation when there are any. */
export const collectedText = (round: KametiRound, memberCount: number): string =>
  `${round.paidCount} of ${memberCount} paid${round.pendingCount ? ` · ${round.pendingCount} to confirm` : ''}`;

// ── Payout order ────────────────────────────────────────────────────────────

/** Moves one item up (-1) or down (+1), keeping the rest in place. */
export const moveItem = <T>(items: readonly T[], index: number, step: -1 | 1): T[] => {
  const target = index + step;
  if (target < 0 || target >= items.length) return [...items];
  const next = [...items];
  [next[index], next[target]] = [next[target] as T, next[index] as T];
  return next;
};

/** A fair random number below `max`, from the browser's secure random source. */
const randomBelow = (max: number): number => {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const value = new Uint32Array(1);
  do crypto.getRandomValues(value);
  while ((value[0] ?? 0) >= limit);
  return (value[0] ?? 0) % max;
};

/**
 * Draws lots for the turns still to come: whoever has already taken the pot keeps their turn, and
 * everyone else is shuffled into the remaining ones (Fisher-Yates).
 */
export const drawLots = <T extends Pick<KametiMember, 'payoutReceivedAt'>>(
  members: readonly T[],
  random: (max: number) => number = randomBelow,
): T[] => {
  const open = members.filter((member) => !member.payoutReceivedAt);
  for (let index = open.length - 1; index > 0; index -= 1) {
    const other = random(index + 1);
    [open[index], open[other]] = [open[other] as T, open[index] as T];
  }
  return members.map((member) => (member.payoutReceivedAt ? member : (open.shift() as T)));
};

export const sameOrder = (a: readonly { id: string }[], b: readonly { id: string }[]): boolean =>
  a.length === b.length && a.every((item, index) => item.id === b[index]?.id);

// ── Invites ─────────────────────────────────────────────────────────────────

export const inviteUrl = (code: string, origin: string): string => `${origin}/kametis/join/${code}`;

export const inviteMessage = (kameti: Pick<Kameti, 'name'>, url: string): string =>
  `Join our kameti "${kameti.name}" on FinTrack to see the rounds and your turn: ${url}`;

export const whatsappShareLink = (message: string): string =>
  `https://wa.me/?text=${encodeURIComponent(message)}`;

// ── Forms ───────────────────────────────────────────────────────────────────

export const kametiFormSchema = z.object({
  name: z.string().trim().min(1, 'Give the kameti a name.').max(60, 'Use 60 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(200, 'Use 200 characters or fewer.')
    .transform((value) => value || null),
  contributionAmount: positiveMoney('Enter what each person pays, like 10,000.'),
  frequency: z.enum(['WEEKLY', 'MONTHLY']),
  startDate: z.iso.date('Pick the first due date.'),
});
export type KametiFormInput = z.input<typeof kametiFormSchema>;
export type KametiFormOutput = z.output<typeof kametiFormSchema>;

export const kametiFormDefaults = (kameti: Kameti | undefined, today: string): KametiFormInput => ({
  name: kameti?.name ?? '',
  description: kameti?.description ?? '',
  contributionAmount: kameti ? toAmountInput(kameti.contributionAmount) : '',
  frequency: kameti?.frequency ?? 'MONTHLY',
  startDate: kameti?.startDate ?? today,
});

/** Only what changed; once the kameti has started the amount and dates can't be sent at all. */
export const kametiChanges = (kameti: Kameti, values: KametiFormOutput): Schemas['UpdateKameti'] => ({
  name: values.name,
  description: values.description,
  ...(kameti.started
    ? {}
    : {
        contributionAmount: values.contributionAmount,
        frequency: values.frequency,
        startDate: values.startDate,
      }),
});

export const memberNameSchema = z.object({
  displayName: z.string().trim().min(1, 'Enter a name.').max(40, 'Use 40 characters or fewer.'),
});
export type MemberNameInput = z.input<typeof memberNameSchema>;
