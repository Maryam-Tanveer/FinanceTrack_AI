import type { SplitMethod } from '../types/domain.types';

export interface SplitPart {
  memberId: string;
  /**
   * EQUAL: ignored. EXACT: the amount in minor units. PERCENTAGE: hundredths of a percent
   * (2500 = 25%), so percentages like 33.33% stay exact. SHARES: a whole number of shares.
   */
  value?: number;
}

export interface Share {
  memberId: string;
  amount: number;
}

export type SplitResult = { ok: true; shares: Share[] } | { ok: false; message: string };

/** 100% in hundredths of a percent. */
export const WHOLE_PERCENT = 10_000;

/**
 * Splits `amount` by weights so the parts add up exactly: each gets its rounded-down part, and
 * the paisa left over go one each to the largest remainders (earlier members first on ties).
 */
export const splitByWeights = (amount: number, weights: readonly number[]): number[] => {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const exact = weights.map((weight) => (amount * weight) / total);
  const parts = exact.map(Math.floor);
  let left = amount - parts.reduce((sum, part) => sum + part, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    parts[index] += 1;
    left -= 1;
  }
  return parts;
};

const fail = (message: string): SplitResult => ({ ok: false, message });

/** Who owes what of one expense. The shares always add up to the amount, to the paisa. */
export const splitExpense = (
  amount: number,
  method: SplitMethod,
  parts: readonly SplitPart[],
): SplitResult => {
  if (parts.length === 0) return fail('Choose who shares this expense.');
  if (new Set(parts.map((part) => part.memberId)).size !== parts.length) {
    return fail('Each person can appear only once in a split.');
  }
  const ids = parts.map((part) => part.memberId);
  const values = parts.map((part) => part.value ?? 0);
  const shares = (amounts: number[]): SplitResult => ({
    ok: true,
    shares: ids.map((memberId, index) => ({ memberId, amount: amounts[index] })),
  });

  switch (method) {
    case 'EQUAL':
      return shares(
        splitByWeights(
          amount,
          ids.map(() => 1),
        ),
      );
    case 'EXACT': {
      if (values.some((value) => !Number.isInteger(value) || value < 0)) {
        return fail('Amounts must be zero or more.');
      }
      const total = values.reduce((sum, value) => sum + value, 0);
      if (total !== amount) {
        return fail(
          total < amount
            ? 'The amounts add up to less than the expense.'
            : 'The amounts add up to more than the expense.',
        );
      }
      return shares(values);
    }
    case 'PERCENTAGE': {
      if (values.some((value) => !Number.isInteger(value) || value < 0)) {
        return fail('Percentages must be zero or more.');
      }
      if (values.reduce((sum, value) => sum + value, 0) !== WHOLE_PERCENT) {
        return fail('The percentages must add up to 100%.');
      }
      return shares(splitByWeights(amount, values));
    }
    case 'SHARES': {
      if (values.some((value) => !Number.isInteger(value) || value < 0)) {
        return fail('Shares must be whole numbers.');
      }
      if (values.every((value) => value === 0)) return fail('Give at least one person a share.');
      return shares(splitByWeights(amount, values));
    }
  }
};

export interface BalanceInputs {
  /** Total each member paid for expenses. */
  paid: ReadonlyMap<string, number>;
  /** Total of each member's shares. */
  owed: ReadonlyMap<string, number>;
  /** Total each member paid to others in settlements. */
  settledOut: ReadonlyMap<string, number>;
  /** Total each member received in settlements. */
  settledIn: ReadonlyMap<string, number>;
}

/**
 * Each member's net position: positive means the group owes them, negative means they owe.
 * Paying an expense or paying someone back raises it; a share or money received lowers it.
 */
export const memberBalances = (memberIds: readonly string[], inputs: BalanceInputs): Map<string, number> =>
  new Map(
    memberIds.map((id) => [
      id,
      (inputs.paid.get(id) ?? 0) -
        (inputs.owed.get(id) ?? 0) +
        (inputs.settledOut.get(id) ?? 0) -
        (inputs.settledIn.get(id) ?? 0),
    ]),
  );

export interface Transfer {
  fromMemberId: string;
  toMemberId: string;
  amount: number;
}

/**
 * The fewest payments that settle everyone ("simplify debts"): the one who owes most pays the
 * one owed most, again and again. At most one payment fewer than the people with a balance.
 */
export const simplifyDebts = (balances: ReadonlyMap<string, number>): Transfer[] => {
  const byAmount = (a: { amount: number; id: string }, b: { amount: number; id: string }) =>
    b.amount - a.amount || a.id.localeCompare(b.id);
  const creditors = [...balances]
    .filter(([, amount]) => amount > 0)
    .map(([id, amount]) => ({ id, amount }))
    .sort(byAmount);
  const debtors = [...balances]
    .filter(([, amount]) => amount < 0)
    .map(([id, amount]) => ({ id, amount: -amount }))
    .sort(byAmount);
  const transfers: Transfer[] = [];
  while (creditors.length && debtors.length) {
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);
    transfers.push({ fromMemberId: debtor.id, toMemberId: creditor.id, amount });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
    creditors.sort(byAmount);
    debtors.sort(byAmount);
  }
  return transfers;
};
