import { describe, expect, it } from 'vitest';
import {
  drawLots,
  inviteUrl,
  kametiChanges,
  kametiFormDefaults,
  kametiFormSchema,
  moveItem,
  roundPayments,
  roundPhase,
  sameOrder,
  sortKametis,
  summaryLine,
  type Kameti,
  type KametiMember,
  type KametiRound,
  type KametiSummary,
} from '@/features/kameti/lib';

const member = (id: string, payoutRound: number, overrides: Partial<KametiMember> = {}): KametiMember => ({
  id,
  displayName: id.charAt(0).toUpperCase() + id.slice(1),
  role: 'MEMBER',
  isYou: false,
  hasAccount: true,
  payoutRound,
  payoutReceivedAt: null,
  paidIn: 0,
  takenOut: 0,
  joinedAt: '2027-01-01T00:00:00.000Z',
  ...overrides,
});

const round = (overrides: Partial<KametiRound> = {}): KametiRound => ({
  round: 2,
  dueDate: '2027-02-05',
  recipientMemberId: 'b',
  pot: 3_000_000,
  collected: 0,
  paidCount: 0,
  pendingCount: 0,
  payoutReceivedAt: null,
  ...overrides,
});

const summary = (overrides: Partial<KametiSummary>): KametiSummary => ({
  id: 'k',
  name: 'Office',
  description: null,
  currency: 'PKR',
  contributionAmount: 1_000_000,
  frequency: 'MONTHLY',
  totalRounds: 3,
  currentRound: 2,
  startDate: '2027-01-05',
  status: 'ACTIVE',
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
  myRole: 'MEMBER',
  memberCount: 3,
  pot: 3_000_000,
  myTurn: 3,
  myTurnDate: '2027-03-05',
  myPayoutReceived: false,
  nextDueDate: '2027-02-05',
  myPaymentStatus: 'UNPAID',
  ...overrides,
});

describe('summaryLine', () => {
  it('says which round is running and when the viewer takes the pot', () => {
    expect(summaryLine(summary({}))).toBe('Round 2 of 3 · your turn: round 3');
    expect(summaryLine(summary({ myPayoutReceived: true }))).toBe('Round 2 of 3 · you took the pot');
  });

  it('covers kametis that are not running', () => {
    expect(summaryLine(summary({ memberCount: 1 }))).toBe('Add people to start');
    expect(summaryLine(summary({ status: 'COMPLETED' }))).toBe('Finished');
    expect(summaryLine(summary({ status: 'CANCELLED' }))).toBe('Cancelled');
  });
});

describe('sortKametis', () => {
  it('puts running ones first, soonest due first', () => {
    const sorted = sortKametis([
      summary({ id: 'done', status: 'COMPLETED', nextDueDate: null }),
      summary({ id: 'later', nextDueDate: '2027-03-01' }),
      summary({ id: 'soon', nextDueDate: '2027-02-01' }),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(['soon', 'later', 'done']);
  });
});

describe('roundPayments', () => {
  it("gives every member's payment status for the round", () => {
    const kameti = {
      members: [member('a', 1), member('b', 2), member('c', 3)],
      payments: [
        {
          id: 'p1',
          memberId: 'a',
          round: 2,
          amount: 1,
          paidAt: '',
          note: null,
          confirmedAt: 'x',
          canUndo: true,
        },
        {
          id: 'p2',
          memberId: 'b',
          round: 2,
          amount: 1,
          paidAt: '',
          note: null,
          confirmedAt: null,
          canUndo: true,
        },
        {
          id: 'p3',
          memberId: 'c',
          round: 1,
          amount: 1,
          paidAt: '',
          note: null,
          confirmedAt: 'x',
          canUndo: true,
        },
      ],
    };
    expect(roundPayments(kameti, 2).map((row) => row.status)).toEqual(['paid', 'pending', 'unpaid']);
  });
});

describe('roundPhase', () => {
  it('tells taken, running, late and upcoming rounds apart', () => {
    expect(roundPhase(round({ payoutReceivedAt: '2027-02-06T00:00:00Z' }), 3, '2027-02-10')).toBe('taken');
    expect(roundPhase(round(), 2, '2027-02-05')).toBe('current');
    expect(roundPhase(round(), 2, '2027-02-06')).toBe('overdue');
    expect(roundPhase(round({ round: 3 }), 2, '2027-02-06')).toBe('upcoming');
  });
});

describe('payout order', () => {
  it('moves one person up or down and stops at the ends', () => {
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
  });

  it('draws lots only for turns still to come', () => {
    const members = [
      member('a', 1, { payoutReceivedAt: '2027-01-05T00:00:00Z' }),
      member('b', 2),
      member('c', 3),
      member('d', 4),
    ];
    // A "random" source that always picks the first: reverses the open turns' order step by step.
    const drawn = drawLots(members, () => 0);
    expect(drawn[0]?.id).toBe('a');
    expect(drawn.map((item) => item.id).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(sameOrder(drawn, members)).toBe(false);
  });

  it('compares orders by id', () => {
    expect(sameOrder([{ id: 'a' }, { id: 'b' }], [{ id: 'a' }, { id: 'b' }])).toBe(true);
    expect(sameOrder([{ id: 'b' }, { id: 'a' }], [{ id: 'a' }, { id: 'b' }])).toBe(false);
  });
});

describe('kameti form', () => {
  it('reads amounts like 10k and needs a first due date', () => {
    const parsed = kametiFormSchema.safeParse({
      ...kametiFormDefaults(undefined, '2027-01-05'),
      name: 'Office',
      contributionAmount: '10k',
    });
    expect(parsed.success && parsed.data).toMatchObject({
      contributionAmount: 1_000_000,
      frequency: 'MONTHLY',
      startDate: '2027-01-05',
      description: null,
    });
    expect(kametiFormSchema.safeParse({ ...kametiFormDefaults(undefined, ''), name: 'x' }).success).toBe(
      false,
    );
  });

  it('leaves out the amount and dates once the kameti has started', () => {
    const values = {
      name: 'Office',
      description: null,
      contributionAmount: 5,
      frequency: 'WEEKLY' as const,
      startDate: '2027-02-01',
    };
    expect(kametiChanges({ started: true } as Kameti, values)).toEqual({ name: 'Office', description: null });
    expect(kametiChanges({ started: false } as Kameti, values)).toMatchObject({ contributionAmount: 5 });
  });
});

describe('inviteUrl', () => {
  it('points at the kameti join page', () => {
    expect(inviteUrl('abc123abc123', 'https://fintrack.pk')).toBe(
      'https://fintrack.pk/kametis/join/abc123abc123',
    );
  });
});
