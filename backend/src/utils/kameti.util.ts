import type { KametiFrequency } from '../types/domain.types';

/*
 * A kameti (rotating savings committee): every round each member pays the same amount, and one
 * member takes the whole pot. There is one round per member, so everyone takes it exactly once.
 * Everything here is pure, so the rules can be tested without a database.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const parseDay = (day: string): Date => new Date(`${day}T00:00:00.000Z`);
const formatDay = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * When a round's money is due, YYYY-MM-DD. Monthly rounds keep the first round's day of the month
 * where they can: a kameti starting on 31 January is due on 28 (or 29) February, then 31 March.
 */
export const roundDueDate = (startDate: string, frequency: KametiFrequency, round: number): string => {
  const start = parseDay(startDate);
  if (frequency === 'WEEKLY') return formatDay(new Date(start.getTime() + (round - 1) * 7 * DAY_MS));
  const monthIndex = start.getUTCMonth() + (round - 1);
  const year = start.getUTCFullYear() + Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return formatDay(new Date(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay))));
};

/** The pot one round collects: everyone's contribution, the taker's own included. */
export const potSize = (contributionAmount: number, memberCount: number): number =>
  contributionAmount * memberCount;

interface PayoutPlace {
  id: string;
  payoutRound: number;
  payoutReceivedAt: Date | null;
}

/** The first round whose pot hasn't been handed over; one past the last round once all have. */
export const currentRound = (members: readonly PayoutPlace[]): number => {
  const waiting = members.filter((member) => !member.payoutReceivedAt).map((member) => member.payoutRound);
  return waiting.length ? Math.min(...waiting) : members.length + 1;
};

export type OrderCheck = { ok: true } | { ok: false; message: string };

/**
 * A new payout order must list every member once. Whoever has already taken the pot keeps their
 * round: only the turns still to come can be swapped.
 */
export const checkPayoutOrder = (
  members: readonly PayoutPlace[],
  memberIds: readonly string[],
): OrderCheck => {
  const known = new Set(members.map((member) => member.id));
  if (
    memberIds.length !== members.length ||
    new Set(memberIds).size !== memberIds.length ||
    memberIds.some((id) => !known.has(id))
  ) {
    return { ok: false, message: 'List everyone in the kameti exactly once.' };
  }
  for (const member of members) {
    if (member.payoutReceivedAt && memberIds.indexOf(member.id) + 1 !== member.payoutRound) {
      return { ok: false, message: 'People who have already taken the pot keep their turn.' };
    }
  }
  return { ok: true };
};

/** Turn numbers 1…n in list order, after someone is added or removed or the order changes. */
export const numberTurns = <T extends { id: string }>(members: readonly T[]): Map<string, number> =>
  new Map(members.map((member, index) => [member.id, index + 1]));

interface RoundPayment {
  memberId: string;
  round: number;
  amount: number;
  confirmedAt: Date | null;
}

export interface RoundState {
  round: number;
  dueDate: string;
  recipientMemberId: string | null;
  pot: number;
  /** Confirmed payments only: what the organizer has actually collected. */
  collected: number;
  paidCount: number;
  /** Marked as paid by the member, waiting for the organizer. */
  pendingCount: number;
  payoutReceivedAt: Date | null;
}

/** Every round of the kameti, with who takes the pot and how much has come in. */
export const roundStates = (
  kameti: { startDate: string; frequency: KametiFrequency; contributionAmount: number },
  members: readonly PayoutPlace[],
  payments: readonly RoundPayment[],
): RoundState[] =>
  Array.from({ length: members.length }, (_, index) => {
    const round = index + 1;
    const recipient = members.find((member) => member.payoutRound === round);
    const inRound = payments.filter((payment) => payment.round === round);
    const confirmed = inRound.filter((payment) => payment.confirmedAt);
    return {
      round,
      dueDate: roundDueDate(kameti.startDate, kameti.frequency, round),
      recipientMemberId: recipient?.id ?? null,
      pot: potSize(kameti.contributionAmount, members.length),
      collected: confirmed.reduce((sum, payment) => sum + payment.amount, 0),
      paidCount: confirmed.length,
      pendingCount: inRound.length - confirmed.length,
      payoutReceivedAt: recipient?.payoutReceivedAt ?? null,
    };
  });

/** What a member has paid in (confirmed) and taken out so far; the two match once it ends. */
export const memberPosition = (
  member: PayoutPlace,
  payments: readonly RoundPayment[],
  pot: number,
): { paidIn: number; takenOut: number } => ({
  paidIn: payments
    .filter((payment) => payment.memberId === member.id && payment.confirmedAt)
    .reduce((sum, payment) => sum + payment.amount, 0),
  takenOut: member.payoutReceivedAt ? pot : 0,
});
