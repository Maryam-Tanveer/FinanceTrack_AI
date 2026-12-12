import { z } from 'zod';
import { parseMoneyInput } from '@/lib/money';
import type { AccountType } from '@/features/accounts/lib';

export const CURRENCIES = [
  { value: 'PKR', label: 'PKR · Pakistani rupee' },
  { value: 'USD', label: 'USD · US dollar' },
  { value: 'AED', label: 'AED · UAE dirham' },
  { value: 'SAR', label: 'SAR · Saudi riyal' },
  { value: 'GBP', label: 'GBP · British pound' },
  { value: 'EUR', label: 'EUR · Euro' },
] as const;

export const DEFAULT_TIMEZONE = 'Asia/Karachi';

/** Every timezone the browser knows, with the given ones guaranteed to be included. */
export const timezoneOptions = (...required: string[]): string[] => {
  const known = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return [...new Set([...required, ...known])].sort();
};

export const browserTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
};

/** An amount field: empty means zero, anything else must be a valid amount. Output is paisa. */
const amountField = (message: string) =>
  z.string().transform((value, context) => {
    if (value.trim() === '') return 0;
    const minor = parseMoneyInput(value);
    if (minor === null) {
      context.addIssue({ code: 'custom', message });
      return z.NEVER;
    }
    return minor;
  });

export const accountDraftSchema = z.object({
  isSelected: z.boolean(),
  name: z.string().trim().max(50, 'Use 50 characters or fewer.'),
  type: z.custom<AccountType>(),
  institution: z.string().nullable(),
  openingBalance: amountField('Enter an amount like 25,000.'),
});

export const accountsStepSchema = z
  .object({ accounts: z.array(accountDraftSchema) })
  .refine((values) => values.accounts.some((account) => account.isSelected && account.name), {
    message: 'Pick at least one account.',
    path: ['accounts'],
  });

export type AccountsStepInput = z.input<typeof accountsStepSchema>;
export type AccountsStepOutput = z.output<typeof accountsStepSchema>;

/** The selected, named accounts, ready for POST /accounts. */
export const selectedAccounts = (values: AccountsStepOutput, currency: string) =>
  values.accounts
    .filter((account) => account.isSelected && account.name)
    .map(({ name, type, institution, openingBalance }) => ({
      name,
      type,
      institution,
      openingBalance,
      currency,
    }));

export const goalStepSchema = z.object({
  name: z.string().trim().min(1, 'Name your goal.').max(60, 'Use 60 characters or fewer.'),
  targetAmount: amountField('Enter an amount like 1,00,000.').refine(
    (minor) => minor > 0,
    'Enter the amount you want to save.',
  ),
});

export type GoalStepInput = z.input<typeof goalStepSchema>;
export type GoalStepOutput = z.output<typeof goalStepSchema>;
