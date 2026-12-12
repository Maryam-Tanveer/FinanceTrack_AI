import { describe, expect, it } from 'vitest';
import {
  checkPayoutOrder,
  currentRound,
  memberPosition,
  numberTurns,
  potSize,
  roundDueDate,
  roundStates,
} from '../../src/utils/kameti.util';

const place = (id: string, payoutRound: number, received = false) => ({
  id,
  payoutRound,
  payoutReceivedAt: received ? new Date('2027-01-05T10:00:00Z') : null,
});

describe('roundDueDate', () => {
  it('steps monthly rounds a month at a time', () => {
    expect(roundDueDate('2027-01-05', 'MONTHLY', 1)).toBe('2027-01-05');
    expect(roundDueDate('2027-01-05', 'MONTHLY', 2)).toBe('2027-02-05');
    expect(roundDueDate('2027-01-05', 'MONTHLY', 13)).toBe('2028-01-05');
  });

  it('keeps the day of the month after a short month', () => {
    expect(roundDueDate('2027-01-31', 'MONTHLY', 2)).toBe('2027-02-28');
    expect(roundDueDate('2027-01-31', 'MONTHLY', 3)).toBe('2027-03-31');
    expect(roundDueDate('2028-01-31', 'MONTHLY', 2)).toBe('2028-02-29');
  });

  it('steps weekly rounds seven days at a time', () => {
    expect(roundDueDate('2027-12-27', 'WEEKLY', 2)).toBe('2028-01-03');
  });
});

describe('potSize', () => {
  it("is everyone's contribution, the taker's included", () => {
    expect(potSize(1_000_000, 10)).toBe(10_000_000);
  });
});

describe('currentRound', () => {
  it('is the first round whose pot has not been handed over', () => {
    expect(currentRound([place('a', 1, true), place('b', 2), place('c', 3)])).toBe(2);
    expect(currentRound([place('a', 1), place('b', 2, true), place('c', 3)])).toBe(1);
  });

  it('goes past the last round once everyone has taken the pot', () => {
    expect(currentRound([place('a', 1, true), place('b', 2, true)])).toBe(3);
  });
});

describe('checkPayoutOrder', () => {
  const members = [place('a', 1, true), place('b', 2), place('c', 3)];

  it('accepts swapping turns still to come', () => {
    expect(checkPayoutOrder(members, ['a', 'c', 'b'])).toEqual({ ok: true });
  });

  it('keeps people who already took the pot in their turn', () => {
    expect(checkPayoutOrder(members, ['b', 'a', 'c']).ok).toBe(false);
  });

  it('needs everyone exactly once', () => {
    expect(checkPayoutOrder(members, ['a', 'b']).ok).toBe(false);
    expect(checkPayoutOrder(members, ['a', 'b', 'b']).ok).toBe(false);
    expect(checkPayoutOrder(members, ['a', 'b', 'x']).ok).toBe(false);
  });
});

describe('numberTurns', () => {
  it('numbers turns from 1 in list order', () => {
    expect([...numberTurns([{ id: 'x' }, { id: 'y' }])]).toEqual([
      ['x', 1],
      ['y', 2],
    ]);
  });
});

describe('roundStates', () => {
  const kameti = { startDate: '2027-01-05', frequency: 'MONTHLY' as const, contributionAmount: 500_000 };
  const members = [place('a', 1, true), place('b', 2), place('c', 3)];
  const paid = (memberId: string, round: number, confirmed = true) => ({
    memberId,
    round,
    amount: 500_000,
    confirmedAt: confirmed ? new Date() : null,
  });

  it('counts confirmed money as collected and the rest as waiting', () => {
    const rounds = roundStates(kameti, members, [
      paid('a', 1),
      paid('b', 1),
      paid('c', 1),
      paid('a', 2, false),
    ]);
    expect(rounds).toHaveLength(3);
    expect(rounds[0]).toMatchObject({
      round: 1,
      recipientMemberId: 'a',
      pot: 1_500_000,
      collected: 1_500_000,
      paidCount: 3,
      pendingCount: 0,
    });
    expect(rounds[0]?.payoutReceivedAt).not.toBeNull();
    expect(rounds[1]).toMatchObject({
      round: 2,
      dueDate: '2027-02-05',
      recipientMemberId: 'b',
      collected: 0,
      paidCount: 0,
      pendingCount: 1,
      payoutReceivedAt: null,
    });
  });
});

describe('memberPosition', () => {
  it('adds up confirmed payments and the pot once taken', () => {
    const payments = [
      { memberId: 'a', round: 1, amount: 100, confirmedAt: new Date() },
      { memberId: 'a', round: 2, amount: 100, confirmedAt: null },
      { memberId: 'b', round: 1, amount: 100, confirmedAt: new Date() },
    ];
    expect(memberPosition(place('a', 1, true), payments, 300)).toEqual({ paidIn: 100, takenOut: 300 });
    expect(memberPosition(place('b', 2), payments, 300)).toEqual({ paidIn: 100, takenOut: 0 });
  });
});
