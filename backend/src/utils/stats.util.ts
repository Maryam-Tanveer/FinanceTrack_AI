import type { DateRange } from './date.util';

/** Only real income and spending count in stats: transfers and debts move money, they don't earn or spend it. */
export const CASHFLOW_TYPES = ['INCOME', 'EXPENSE'] as const;
export type CashflowType = (typeof CASHFLOW_TYPES)[number];

export interface CashflowSum {
  type: CashflowType;
  amount: number;
  count: number;
}

export interface CashflowTotals {
  income: number;
  expense: number;
  /** income − expense */
  net: number;
  count: number;
}

export interface CashflowPoint {
  type: CashflowType;
  amount: number;
  occurredAt: Date;
}

export interface CategorySum {
  categoryId: string | null;
  type: CashflowType;
  amount: number;
  count: number;
}

export interface CategoryInfo {
  id: string;
  name: string;
  icon: string;
}

export interface CategoryShare {
  categoryId: string | null;
  name: string;
  icon: string | null;
  amount: number;
  count: number;
  /** Fraction of the type's total, 0–1. */
  share: number;
}

const EMPTY_TOTALS: CashflowTotals = { income: 0, expense: 0, net: 0, count: 0 };

const addSum = (totals: CashflowTotals, sum: CashflowSum): CashflowTotals => {
  const income = totals.income + (sum.type === 'INCOME' ? sum.amount : 0);
  const expense = totals.expense + (sum.type === 'EXPENSE' ? sum.amount : 0);
  return { income, expense, net: income - expense, count: totals.count + sum.count };
};

export const summarizeCashflow = (sums: readonly CashflowSum[]): CashflowTotals =>
  sums.reduce(addSum, EMPTY_TOTALS);

/** Totals per range. Ranges must be sorted and must not overlap; points outside them are ignored. */
export const bucketCashflow = <R extends DateRange>(
  ranges: readonly R[],
  points: readonly CashflowPoint[],
): (R & CashflowTotals)[] => {
  const indexOf = (time: number) =>
    ranges.findIndex((range) => time >= range.from.getTime() && time < range.to.getTime());

  const totals = points.reduce<CashflowTotals[]>(
    (acc, point) => {
      const index = indexOf(point.occurredAt.getTime());
      if (index === -1) return acc;
      const next = [...acc];
      next[index] = addSum(acc[index], { type: point.type, amount: point.amount, count: 1 });
      return next;
    },
    ranges.map(() => EMPTY_TOTALS),
  );

  return ranges.map((range, index) => ({ ...range, ...totals[index] }));
};

/** Relative change from `previous` to `current` (0.25 = +25%); null when there is nothing to compare. */
export const relativeChange = (current: number, previous: number): number | null =>
  previous === 0 ? null : (current - previous) / previous;

/** Share of income kept (net ÷ income); null without income. */
export const savingsRate = ({ income, net }: CashflowTotals): number | null =>
  income === 0 ? null : net / income;

/** Category totals for one type, largest first, with each one's share of the type's total. */
export const categoryShares = (
  sums: readonly CategorySum[],
  type: CashflowType,
  categories: ReadonlyMap<string, CategoryInfo>,
): CategoryShare[] => {
  const rows = sums.filter((sum) => sum.type === type);
  const total = rows.reduce((acc, row) => acc + row.amount, 0);

  return rows
    .map((row) => {
      const category = row.categoryId ? categories.get(row.categoryId) : undefined;
      return {
        categoryId: row.categoryId,
        name: category?.name ?? 'Uncategorized',
        icon: category?.icon ?? null,
        amount: row.amount,
        count: row.count,
        share: total === 0 ? 0 : row.amount / total,
      };
    })
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
};
