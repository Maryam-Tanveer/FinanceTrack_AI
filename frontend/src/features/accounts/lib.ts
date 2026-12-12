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
