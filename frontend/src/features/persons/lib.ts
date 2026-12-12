import { z } from 'zod';
import type { MoneyTone } from '@/components/Money';
import type { Schemas } from '@/lib/api-types';
import { fromDateInput, toDateInput } from '@/lib/dates';
import { positiveMoney } from '@/lib/form-fields';
import { formatMoney, toAmountInput } from '@/lib/money';
import { PERSON_TYPES, type PersonType, type Transaction } from '@/features/transactions/lib';

export type Person = Schemas['Person'];

/** What the person owes the user in this currency: positive they owe you, negative you owe them. */
export const balanceIn = (person: Pick<Person, 'balances'>, currency: string): number =>
  person.balances[currency] ?? 0;

/** Balances in currencies other than the main one, for the occasional foreign-currency loan. */
export const otherBalances = (person: Pick<Person, 'balances'>, currency: string) =>
  Object.entries(person.balances)
    .filter(([code, amount]) => code !== currency && amount !== 0)
    .map(([code, amount]) => ({ currency: code, amount }));

export const isSettled = (person: Pick<Person, 'balances'>): boolean =>
  Object.values(person.balances).every((amount) => amount === 0);

export const balanceTone = (balance: number): MoneyTone =>
  balance > 0 ? 'income' : balance < 0 ? 'expense' : 'muted';

/** Short status under a name in the list. */
export const balanceStatus = (balance: number): string =>
  balance > 0 ? 'Owes you' : balance < 0 ? 'You owe' : 'Settled up';

/** The headline on a person's page: "Ali owes you Rs 5,000". */
export const balanceSentence = (name: string, balance: number, currency: string): string =>
  balance > 0
    ? `${name} owes you ${formatMoney(balance, currency)}`
    : balance < 0
      ? `You owe ${name} ${formatMoney(-balance, currency)}`
      : `You and ${name} are settled up`;

/** Open balances first (largest first), then everyone else by name; archived people apart. */
export const splitPersons = (persons: readonly Person[], currency: string) => {
  const sorted = [...persons].sort(
    (a, b) =>
      Math.abs(balanceIn(b, currency)) - Math.abs(balanceIn(a, currency)) || a.name.localeCompare(b.name),
  );
  return {
    active: sorted.filter((person) => !person.archivedAt),
    archived: sorted.filter((person) => person.archivedAt),
  };
};

/** The entry that clears the balance: collect what they owe, or repay what you owe. */
export const settleEntry = (balance: number): { type: PersonType; amount: number } | null =>
  balance > 0
    ? { type: 'DEBT_COLLECTED', amount: balance }
    : balance < 0
      ? { type: 'DEBT_REPAID', amount: -balance }
      : null;

/** One line per type in the person entry form, so the choice is clear. */
export const PERSON_TYPE_HINTS: Record<PersonType, string> = {
  LEND: 'You gave them money. They owe you more.',
  BORROW: 'They gave you money. You owe them more.',
  DEBT_COLLECTED: 'They returned money they owed you.',
  DEBT_REPAID: 'You returned money you owed them.',
};

const PHONE_PATTERN = /^\+?[0-9][0-9 -]{6,19}$/;

export const personFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(60, 'Use 60 characters or fewer.'),
  aliases: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((alias) => alias.trim())
        .filter(Boolean),
    )
    .refine((aliases) => aliases.length <= 10, 'Use up to 10 other names.')
    .refine((aliases) => aliases.every((alias) => alias.length <= 60), 'Keep each name under 60 characters.'),
  phone: z
    .string()
    .trim()
    .refine((value) => value === '' || PHONE_PATTERN.test(value), 'Enter a phone number, like 0300 1234567.')
    .transform((value) => value || null),
  note: z
    .string()
    .trim()
    .max(500, 'Use 500 characters or fewer.')
    .transform((value) => value || null),
});
export type PersonFormInput = z.input<typeof personFormSchema>;
export type PersonFormOutput = z.output<typeof personFormSchema>;

export const personFormDefaults = (person?: Person): PersonFormInput => ({
  name: person?.name ?? '',
  aliases: person?.aliases.join(', ') ?? '',
  phone: person?.phone ?? '',
  note: person?.note ?? '',
});

export const personEntrySchema = z.object({
  type: z.enum(['LEND', 'BORROW', 'DEBT_COLLECTED', 'DEBT_REPAID']),
  personId: z.string().min(1, 'Pick a person.'),
  amount: positiveMoney(),
  accountId: z.string().min(1, 'Pick an account.'),
  date: z.iso.date('Pick a date.'),
  note: z.string().trim().max(500, 'Use 500 characters or fewer.'),
});
export type PersonEntryInput = z.input<typeof personEntrySchema>;
export type PersonEntryOutput = z.output<typeof personEntrySchema>;

export interface PersonEntryStart {
  type?: PersonType;
  personId?: string;
  accountId?: string;
  /** Minor units, e.g. the open balance when settling up. */
  amount?: number;
}

/** Form values for a new person entry, or for editing one. */
export const personEntryDefaults = (
  timezone: string,
  options: PersonEntryStart & { transaction?: Transaction; now?: Date } = {},
): PersonEntryInput => {
  const { transaction, now = new Date() } = options;
  if (transaction) {
    return {
      type: PERSON_TYPES.find((option) => option.value === transaction.type)?.value ?? 'LEND',
      personId: transaction.personId ?? '',
      amount: toAmountInput(transaction.amount),
      accountId: transaction.accountId,
      date: toDateInput(transaction.occurredAt, timezone),
      note: transaction.note ?? '',
    };
  }
  return {
    type: options.type ?? 'LEND',
    personId: options.personId ?? '',
    amount: options.amount ? toAmountInput(options.amount) : '',
    accountId: options.accountId ?? '',
    date: toDateInput(now, timezone),
    note: '',
  };
};

/** The API body for a person entry; editing keeps the original time when the date is unchanged. */
export const toPersonEntryBody = (
  values: PersonEntryOutput,
  timezone: string,
  original?: Transaction,
  now: Date = new Date(),
) => {
  const keepMoment = original && toDateInput(original.occurredAt, timezone) === values.date;
  return {
    type: values.type,
    amount: values.amount,
    accountId: values.accountId,
    personId: values.personId,
    toAccountId: null,
    categoryId: null,
    note: values.note || null,
    occurredAt: keepMoment ? original.occurredAt : fromDateInput(values.date, timezone, now),
  };
};

/** Spaces and dashes out, uppercase, and +92 3XX… turned into 03XX…, like the API stores it. */
export const normalizeRaastId = (value: string): string => {
  const compact = value.replace(/[\s-]/g, '').toUpperCase();
  const international = /^\+?92(3\d{9})$/.exec(compact);
  return international ? `0${international[1]}` : compact;
};

/** A Pakistani mobile number or PK IBAN, the two kinds of Raast ID. */
export const isRaastId = (value: string): boolean =>
  /^03\d{9}$/.test(value) || /^PK\d{2}[A-Z]{4}[0-9A-Z]{16}$/.test(value);

/** Readable grouping: "0300 1234567", or an IBAN in blocks of four. */
export const formatRaastId = (raastId: string): string =>
  raastId.startsWith('PK') ? raastId.replace(/(.{4})(?=.)/g, '$1 ') : raastId.replace(/^(\d{4})/, '$1 ');

/** The text sent to someone who owes the user money. */
export const requestMessage = ({
  name,
  amount,
  currency,
  raastId,
}: {
  name: string;
  amount: number;
  currency: string;
  raastId?: string | null;
}): string =>
  [
    `Hi ${name}, a reminder that ${formatMoney(amount, currency)} is still pending from you.`,
    raastId ? `You can send it through Raast to ${formatRaastId(raastId)}.` : null,
    'Thank you!',
  ]
    .filter(Boolean)
    .join(' ');

/** A WhatsApp share link; with a Pakistani number it opens that chat directly. */
export const whatsappLink = (message: string, phone?: string | null): string => {
  const digits = phone?.replace(/\D/g, '') ?? '';
  const international = digits.startsWith('0') ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
};
