import { TZDate } from '@date-fns/tz';
import { z } from 'zod';
import type { Schemas } from '@/lib/api-types';
import { fromDateInput, toDateInput, toUtcIso } from '@/lib/dates';
import { parseMoneyInput, toAmountInput } from '@/lib/money';
import type { MoneyTone } from '@/components/Money';

export type Transaction = Schemas['Transaction'];
export type TransactionType = Transaction['type'];

/** Types the main transaction form creates; lending and debts use the person entry form. */
export const FORM_TYPES = [
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'INCOME', label: 'Income' },
  { value: 'TRANSFER', label: 'Transfer' },
] as const;
export type FormType = (typeof FORM_TYPES)[number]['value'];

/** Money moving between the user and a person. */
export const PERSON_TYPES = [
  { value: 'LEND', label: 'Lent' },
  { value: 'BORROW', label: 'Borrowed' },
  { value: 'DEBT_COLLECTED', label: 'Got back' },
  { value: 'DEBT_REPAID', label: 'Paid back' },
] as const;
export type PersonType = (typeof PERSON_TYPES)[number]['value'];

export const isPersonType = (type: TransactionType): type is PersonType =>
  PERSON_TYPES.some((option) => option.value === type);

/** "Lent to Ali", "Ali paid you back": a person entry described in a few words. */
export const personEntryLabel = (type: PersonType, name: string): string => {
  switch (type) {
    case 'LEND':
      return `Lent to ${name}`;
    case 'BORROW':
      return `Borrowed from ${name}`;
    case 'DEBT_COLLECTED':
      return `${name} paid you back`;
    case 'DEBT_REPAID':
      return `Paid ${name} back`;
  }
};

/** What a row calls a transaction when it has no note: category, transfer, or the person entry. */
export const transactionTitle = (
  transaction: Pick<Transaction, 'type'>,
  names: { category?: string; person?: string },
): string => {
  if (transaction.type === 'TRANSFER') return 'Transfer';
  if (isPersonType(transaction.type) && names.person) return personEntryLabel(transaction.type, names.person);
  return names.category ?? TYPE_LABELS[transaction.type];
};

export const TYPE_LABELS: Record<TransactionType, string> = {
  EXPENSE: 'Expense',
  INCOME: 'Income',
  TRANSFER: 'Transfer',
  LEND: 'Lent',
  BORROW: 'Borrowed',
  DEBT_COLLECTED: 'Debt collected',
  DEBT_REPAID: 'Debt repaid',
};

/** Money coming in to the user's accounts: shown in the income color with a plus. */
const INFLOWS: readonly TransactionType[] = ['INCOME', 'BORROW', 'DEBT_COLLECTED'];

export const amountTone = (type: TransactionType): MoneyTone =>
  type === 'TRANSFER' ? 'transfer' : INFLOWS.includes(type) ? 'income' : 'expense';

/** Signed amount from the user's point of view (+ in, − out, transfers unsigned). */
export const signedAmount = ({ type, amount }: Pick<Transaction, 'type' | 'amount'>): number =>
  type === 'TRANSFER' ? amount : INFLOWS.includes(type) ? amount : -amount;

export const isFormType = (type: TransactionType): type is FormType =>
  FORM_TYPES.some((option) => option.value === type);

export const transactionFormSchema = z
  .object({
    type: z.enum(['EXPENSE', 'INCOME', 'TRANSFER']),
    amount: z.string().transform((value, context) => {
      const minor = parseMoneyInput(value);
      if (minor === null || minor <= 0) {
        context.addIssue({ code: 'custom', message: 'Enter an amount, like 1,250.' });
        return z.NEVER;
      }
      return minor;
    }),
    accountId: z.string().min(1, 'Pick an account.'),
    toAccountId: z.string(),
    categoryId: z.string(),
    date: z.iso.date('Pick a date.'),
    note: z.string().trim().max(500, 'Use 500 characters or fewer.'),
  })
  .superRefine((values, context) => {
    if (values.type !== 'TRANSFER') return;
    if (!values.toAccountId) {
      context.addIssue({
        code: 'custom',
        path: ['toAccountId'],
        message: 'Pick the account the money goes to.',
      });
    } else if (values.toAccountId === values.accountId) {
      context.addIssue({ code: 'custom', path: ['toAccountId'], message: 'Pick a different account.' });
    }
  });

export type TransactionFormInput = z.input<typeof transactionFormSchema>;
export type TransactionFormOutput = z.output<typeof transactionFormSchema>;

/** Form values for a new transaction, or for editing an existing one. */
export const formDefaults = (
  timezone: string,
  options: { transaction?: Transaction; type?: FormType; accountId?: string; now?: Date } = {},
): TransactionFormInput => {
  const { transaction, type = 'EXPENSE', accountId = '', now = new Date() } = options;
  if (!transaction) {
    return {
      type,
      amount: '',
      accountId,
      toAccountId: '',
      categoryId: '',
      date: toDateInput(now, timezone),
      note: '',
    };
  }
  return {
    type: isFormType(transaction.type) ? transaction.type : 'EXPENSE',
    amount: toAmountInput(transaction.amount),
    accountId: transaction.accountId,
    toAccountId: transaction.toAccountId ?? '',
    categoryId: transaction.categoryId ?? '',
    date: toDateInput(transaction.occurredAt, timezone),
    note: transaction.note ?? '',
  };
};

/**
 * The API body for the form. Editing keeps the original moment when the date did not change,
 * so the time of day is not lost.
 */
export const toTransactionBody = (
  values: TransactionFormOutput,
  timezone: string,
  original?: Transaction,
  now: Date = new Date(),
) => {
  const keepMoment = original && toDateInput(original.occurredAt, timezone) === values.date;
  const isTransfer = values.type === 'TRANSFER';
  return {
    type: values.type,
    amount: values.amount,
    accountId: values.accountId,
    toAccountId: isTransfer ? values.toAccountId : null,
    categoryId: isTransfer || !values.categoryId ? null : values.categoryId,
    note: values.note || null,
    occurredAt: keepMoment ? original.occurredAt : fromDateInput(values.date, timezone, now),
  };
};

export const RANGE_OPTIONS = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'last-3-months', label: 'Last 3 months' },
  { value: 'this-year', label: 'This year' },
  { value: 'all', label: 'All time' },
] as const;
export type DateRange = (typeof RANGE_OPTIONS)[number]['value'];

/** The [from, to) bounds of a date range in the user's timezone, as ISO strings. */
export const rangeBounds = (
  range: DateRange,
  timezone: string,
  now: Date = new Date(),
): { from?: string; to?: string } => {
  const today = new TZDate(now.getTime(), timezone);
  const monthStart = (offset: number) =>
    new TZDate(today.getFullYear(), today.getMonth() + offset, 1, timezone);
  switch (range) {
    case 'this-month':
      return { from: toUtcIso(monthStart(0)), to: toUtcIso(monthStart(1)) };
    case 'last-month':
      return { from: toUtcIso(monthStart(-1)), to: toUtcIso(monthStart(0)) };
    case 'last-3-months':
      return { from: toUtcIso(monthStart(-2)), to: toUtcIso(monthStart(1)) };
    case 'this-year':
      return {
        from: toUtcIso(new TZDate(today.getFullYear(), 0, 1, timezone)),
        to: toUtcIso(new TZDate(today.getFullYear() + 1, 0, 1, timezone)),
      };
    case 'all':
      return {};
  }
};

/** Search params of the transactions screen; validated so a hand-edited URL can't break it. */
export const transactionSearchSchema = z.object({
  range: z
    .enum(['this-month', 'last-month', 'last-3-months', 'this-year', 'all'])
    .catch('this-month')
    .default('this-month'),
  type: z
    .enum(['EXPENSE', 'INCOME', 'TRANSFER', 'LEND', 'BORROW', 'DEBT_COLLECTED', 'DEBT_REPAID'])
    .optional()
    .catch(undefined),
  accountId: z.uuid().optional().catch(undefined),
  categoryId: z.uuid().optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
});
export type TransactionSearch = z.infer<typeof transactionSearchSchema>;

export const hasFilters = (search: TransactionSearch): boolean =>
  Boolean(search.type || search.accountId || search.categoryId || search.q);
