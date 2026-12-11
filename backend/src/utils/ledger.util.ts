import type { Account, AccountWithBalance, CategoryType, TransactionType } from '../types/domain.types';

/** How each transaction type moves money and which references it needs. */
export interface TransactionRule {
  /** `in` adds to `accountId`, `out` subtracts from it, `transfer` moves it to `toAccountId`. */
  flow: 'in' | 'out' | 'transfer';
  /** Category type it may carry, or null if categories don't apply. */
  categoryType: CategoryType | null;
  requiresPerson: boolean;
  /** Effect on a person's balance (positive = they owe the user). */
  personEffect: 1 | -1 | 0;
}

export const TRANSACTION_RULES: Record<TransactionType, TransactionRule> = {
  EXPENSE: { flow: 'out', categoryType: 'EXPENSE', requiresPerson: false, personEffect: 0 },
  INCOME: { flow: 'in', categoryType: 'INCOME', requiresPerson: false, personEffect: 0 },
  TRANSFER: { flow: 'transfer', categoryType: null, requiresPerson: false, personEffect: 0 },
  LEND: { flow: 'out', categoryType: null, requiresPerson: true, personEffect: 1 },
  BORROW: { flow: 'in', categoryType: null, requiresPerson: true, personEffect: -1 },
  DEBT_COLLECTED: { flow: 'in', categoryType: null, requiresPerson: true, personEffect: -1 },
  DEBT_REPAID: { flow: 'out', categoryType: null, requiresPerson: true, personEffect: 1 },
};

/** Total amount per (accountId, type) for transactions where the account is the source. */
export interface AccountFlowSum {
  accountId: string;
  type: TransactionType;
  amount: number;
}

/** Total amount per destination account for transfers. */
export interface TransferInSum {
  toAccountId: string;
  amount: number;
}

/** Signed effect of a transaction type on its `accountId`. */
export const signedAmount = (type: TransactionType, amount: number): number =>
  TRANSACTION_RULES[type].flow === 'in' ? amount : -amount;

/** Balance = opening balance + money in − money out (transfers count on both sides). */
export const computeBalances = (
  accounts: readonly Account[],
  flows: readonly AccountFlowSum[],
  transfersIn: readonly TransferInSum[],
): AccountWithBalance[] => {
  const deltas = new Map<string, number>();
  const add = (accountId: string, value: number) =>
    deltas.set(accountId, (deltas.get(accountId) ?? 0) + value);

  flows.forEach((flow) => add(flow.accountId, signedAmount(flow.type, flow.amount)));
  transfersIn.forEach((transfer) => add(transfer.toAccountId, transfer.amount));

  return accounts.map((account) => ({
    ...account,
    balance: account.openingBalance + (deltas.get(account.id) ?? 0),
  }));
};

/** Sum of balances per currency, ignoring archived accounts. */
export const totalsByCurrency = (accounts: readonly AccountWithBalance[]): Record<string, number> =>
  accounts
    .filter((account) => !account.archivedAt)
    .reduce<Record<string, number>>(
      (totals, account) => ({
        ...totals,
        [account.currency]: (totals[account.currency] ?? 0) + account.balance,
      }),
      {},
    );

export interface TransactionShape {
  type: TransactionType;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  personId: string | null;
  originalAmount: number | null;
  originalCurrency: string | null;
  exchangeRate: number | null;
}

export interface ShapeIssue {
  path: string;
  message: string;
}

/** Checks the references a transaction type needs or must not have. Pure: no database access. */
export const validateTransactionShape = (shape: TransactionShape): ShapeIssue[] => {
  const rule = TRANSACTION_RULES[shape.type];
  const foreign = [shape.originalAmount, shape.originalCurrency, shape.exchangeRate];

  return [
    rule.flow === 'transfer' && !shape.toAccountId
      ? { path: 'toAccountId', message: 'A transfer needs a destination account.' }
      : null,
    rule.flow === 'transfer' && shape.toAccountId === shape.accountId
      ? { path: 'toAccountId', message: 'Choose a different account to transfer to.' }
      : null,
    rule.flow !== 'transfer' && shape.toAccountId
      ? { path: 'toAccountId', message: 'Only transfers have a destination account.' }
      : null,
    !rule.categoryType && shape.categoryId
      ? { path: 'categoryId', message: `${shape.type} transactions don't use categories.` }
      : null,
    rule.requiresPerson && !shape.personId
      ? { path: 'personId', message: 'Choose the person this money is with.' }
      : null,
    !rule.requiresPerson && shape.personId
      ? { path: 'personId', message: `${shape.type} transactions aren't linked to a person.` }
      : null,
    foreign.some((value) => value !== null) && foreign.some((value) => value === null)
      ? {
          path: 'originalAmount',
          message: 'originalAmount, originalCurrency and exchangeRate must be given together.',
        }
      : null,
  ].filter((issue): issue is ShapeIssue => issue !== null);
};
