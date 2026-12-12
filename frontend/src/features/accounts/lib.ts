import { z } from 'zod';
import { parseMoneyInput, toAmountInput } from '@/lib/money';
import type { Schemas } from '@/lib/api-types';

export type AccountType = Schemas['Account']['type'];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  CASH: 'Cash',
  BANK: 'Bank account',
  MOBILE_WALLET: 'Mobile wallet',
  CARD: 'Card',
  OTHER: 'Other',
};

export const ACCOUNT_TYPES = Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[];

/** Accounts most people in Pakistan start with. `institution` keys match the backend's provider keys. */
export const ACCOUNT_SUGGESTIONS: readonly { name: string; type: AccountType; institution: string | null }[] =
  [
    { name: 'Cash', type: 'CASH', institution: null },
    { name: 'JazzCash', type: 'MOBILE_WALLET', institution: 'jazzcash' },
    { name: 'Easypaisa', type: 'MOBILE_WALLET', institution: 'easypaisa' },
    { name: 'Bank account', type: 'BANK', institution: null },
  ];

const normalizeName = (name: string): string => name.trim().toLowerCase();

/** Drafts whose name is not taken yet, so retrying a half-finished save creates no duplicates. */
export const withoutExisting = <T extends { name: string }>(
  drafts: T[],
  existing: { name: string }[],
): T[] => {
  const taken = new Set(existing.map((account) => normalizeName(account.name)));
  return drafts.filter((draft) => !taken.has(normalizeName(draft.name)));
};

export const accountFormSchema = z.object({
  name: z.string().trim().min(1, 'Name the account.').max(50, 'Use 50 characters or fewer.'),
  type: z.enum(['CASH', 'BANK', 'MOBILE_WALLET', 'CARD', 'OTHER']),
  openingBalance: z.string().transform((value, context) => {
    if (value.trim() === '') return 0;
    const minor = parseMoneyInput(value);
    if (minor === null) {
      context.addIssue({
        code: 'custom',
        message: 'Enter an amount like 25,000 (negative for a card you owe on).',
      });
      return z.NEVER;
    }
    return minor;
  }),
});

export type AccountFormInput = z.input<typeof accountFormSchema>;
export type AccountFormOutput = z.output<typeof accountFormSchema>;

export type Account = Schemas['Account'];

export const accountFormDefaults = (account?: Account): AccountFormInput => ({
  name: account?.name ?? '',
  type: account?.type ?? 'BANK',
  openingBalance: account ? toAmountInput(account.openingBalance) : '',
});

/** Active accounts first (in their order), archived ones after. */
export const splitArchived = (accounts: Account[]) => ({
  active: accounts.filter((account) => !account.archivedAt),
  archived: accounts.filter((account) => account.archivedAt),
});
