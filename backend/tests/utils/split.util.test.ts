import { describe, expect, it } from 'vitest';
import { memberBalances, simplifyDebts, splitByWeights, splitExpense } from '../../src/utils/split.util';

const amounts = (result: ReturnType<typeof splitExpense>) =>
  result.ok ? result.shares.map((share) => share.amount) : result.message;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe('splitByWeights', () => {
  it('hands the leftover paisa to the largest remainders, earlier people first on ties', () => {
    expect(splitByWeights(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(splitByWeights(101, [1, 1, 1])).toEqual([34, 34, 33]);
  });

  it('always adds up exactly', () => {
    for (const amount of [1, 7, 999, 123457, 10_000_001]) {
      expect(sum(splitByWeights(amount, [3, 3, 1, 7]))).toBe(amount);
    }
  });
});

describe('splitExpense', () => {
  const people = (...values: (number | undefined)[]) =>
    values.map((value, index) => ({ memberId: `m${index + 1}`, value }));

  it('splits equally, to the paisa', () => {
    expect(amounts(splitExpense(1000_00, 'EQUAL', people(undefined, undefined, undefined)))).toEqual([
      33334, 33333, 33333,
    ]);
  });

  it('takes exact amounts only when they add up to the expense', () => {
    expect(amounts(splitExpense(5000, 'EXACT', people(2000, 3000)))).toEqual([2000, 3000]);
    expect(amounts(splitExpense(5000, 'EXACT', people(2000, 2000)))).toBe(
      'The amounts add up to less than the expense.',
    );
    expect(amounts(splitExpense(5000, 'EXACT', people(4000, 2000)))).toBe(
      'The amounts add up to more than the expense.',
    );
  });

  it('splits by percentages in hundredths, which must make 100%', () => {
    expect(amounts(splitExpense(10000, 'PERCENTAGE', people(5000, 2500, 2500)))).toEqual([5000, 2500, 2500]);
    expect(amounts(splitExpense(100, 'PERCENTAGE', people(3333, 3333, 3334)))).toEqual([33, 33, 34]);
    expect(amounts(splitExpense(100, 'PERCENTAGE', people(5000, 4000)))).toBe(
      'The percentages must add up to 100%.',
    );
  });

  it('splits by shares, someone with 2 shares paying twice as much', () => {
    expect(amounts(splitExpense(9000, 'SHARES', people(2, 1)))).toEqual([6000, 3000]);
    expect(amounts(splitExpense(9000, 'SHARES', people(0, 0)))).toBe('Give at least one person a share.');
    expect(amounts(splitExpense(9000, 'SHARES', people(1.5, 1)))).toBe('Shares must be whole numbers.');
  });

  it('refuses an empty split or the same person twice', () => {
    expect(amounts(splitExpense(100, 'EQUAL', []))).toBe('Choose who shares this expense.');
    expect(amounts(splitExpense(100, 'EQUAL', [{ memberId: 'a' }, { memberId: 'a' }]))).toBe(
      'Each person can appear only once in a split.',
    );
  });
});

describe('memberBalances', () => {
  it('nets what each paid against their shares and the payments between them', () => {
    // Ali paid Rs 3,000 for dinner split three ways; Sara then paid Ali back Rs 1,000.
    const balances = memberBalances(['ali', 'sara', 'usman'], {
      paid: new Map([['ali', 3000]]),
      owed: new Map([
        ['ali', 1000],
        ['sara', 1000],
        ['usman', 1000],
      ]),
      settledOut: new Map([['sara', 1000]]),
      settledIn: new Map([['ali', 1000]]),
    });
    expect(Object.fromEntries(balances)).toEqual({ ali: 1000, sara: 0, usman: -1000 });
    expect(sum([...balances.values()])).toBe(0);
  });
});

describe('simplifyDebts', () => {
  it('settles everyone in the fewest payments', () => {
    const transfers = simplifyDebts(
      new Map([
        ['a', 5000],
        ['b', -3000],
        ['c', -2000],
        ['d', 0],
      ]),
    );
    expect(transfers).toEqual([
      { fromMemberId: 'b', toMemberId: 'a', amount: 3000 },
      { fromMemberId: 'c', toMemberId: 'a', amount: 2000 },
    ]);
  });

  it('chains through people instead of everyone paying everyone', () => {
    // a owes b 10, b owes c 10: one payment, a to c.
    expect(
      simplifyDebts(
        new Map([
          ['a', -10],
          ['b', 0],
          ['c', 10],
        ]),
      ),
    ).toEqual([{ fromMemberId: 'a', toMemberId: 'c', amount: 10 }]);
  });

  it('needs no payments when everyone is even', () => {
    expect(simplifyDebts(new Map([['a', 0]]))).toEqual([]);
  });
});
