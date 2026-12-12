import { z } from 'zod';
import { TRANSACTION_TYPES, type TransactionType } from '../types/domain.types';
import { toMinorUnits } from './amount-text.util';
import { dateFromCalendarDay } from './date-text.util';
import type { DraftCandidate } from './draft.util';
import { TRANSACTION_RULES } from './ledger.util';
import type { ParseContext } from './rules-parser.util';
import { accountPhrases, categoryPhrases, matchName, personPhrases } from './text-match.util';

/**
 * Workers AI model that handles Roman Urdu well. ~50 neurons per message.
 * JSON mode (response_format) is deliberately not used: tested live, its constrained decoding
 * cannot emit null for optional fields and produced junk values and wrong types. The prompt asks
 * for JSON only, and readAiDrafts pulls the object out of the reply and validates it.
 */
export const AI_PARSE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const MAX_DRAFTS = 10;

const formatDay = (context: ParseContext) => {
  const { now } = context;
  const pad = (value: number) => String(value).padStart(2, '0');
  const weekday = now.toLocaleDateString('en-US', { weekday: 'long', timeZone: now.timeZone ?? 'UTC' });
  return `${weekday}, ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const list = (items: readonly string[]) => (items.length ? items.join(', ') : '(none)');

/** System and user messages for the model. The user's text goes only in the user message. */
export const buildParseMessages = (text: string, context: ParseContext, currency: string) => {
  const namesOf = (type: 'EXPENSE' | 'INCOME') =>
    context.categories.filter((category) => category.type === type).map((category) => category.name);

  const system = `You turn a short message about money into transactions for a personal finance app used in Pakistan. Messages may be in English, Roman Urdu (Urdu in Latin letters) or a mix.

Reply with only JSON, no other text: {"transactions": [...]}, one item per transaction in the message (usually one).
Each item has:
- type: EXPENSE (spent, paid, kharcha), INCOME (received, salary, mila), TRANSFER (between the user's own accounts), LEND (the user gave a loan, "udhaar diye"), BORROW (the user took a loan, "udhaar liye"), DEBT_COLLECTED (someone paid the user back), DEBT_REPAID (the user paid someone back).
- amount: the number as written, e.g. 1500.5. Never convert currencies. Use null if there is no amount.
- currency: 3-letter code only if the message names one (Rs or rupees = PKR, $ = USD), else null.
- account: the account the money left or entered, copied exactly from the list below, or null if none is mentioned.
- toAccount: for TRANSFER only, the receiving account from the list, else null.
- category: for EXPENSE and INCOME only, the closest category copied exactly from the list for that type, else null.
- person: for LEND, BORROW and DEBT_* only, the other person's name (prefer the spelling from the list), else null.
- note: a short English description of at most 6 words, without the amount, e.g. "Lunch at office".
- date: YYYY-MM-DD if the message says when ("kal" means yesterday, "parson" two days ago), else null.
- confidence: how sure you are, from 0 to 1.

Example. Message: "kal 1.5k ka petrol jazzcash se, aur Ali ko 2000 udhaar diye"
Reply: {"transactions": [{"type": "EXPENSE", "amount": 1500, "currency": null, "account": "JazzCash", "toAccount": null, "category": "Transport", "person": null, "note": "Petrol", "date": "<yesterday>", "confidence": 0.9}, {"type": "LEND", "amount": 2000, "currency": null, "account": null, "toAccount": null, "category": null, "person": "Ali", "note": "Loan to Ali", "date": null, "confidence": 0.9}]}
(Use only account and category names that exist in the lists below.)

Today is ${formatDay(context)}. The user's main currency is ${currency}.
Accounts: ${list(context.accounts.map((account) => `${account.name} (${account.currency})`))}
Expense categories: ${list(namesOf('EXPENSE'))}
Income categories: ${list(namesOf('INCOME'))}
People: ${list(context.persons.map((person) => (person.aliases.length ? `${person.name} (also: ${person.aliases.join(', ')})` : person.name)))}`;

  return [
    { role: 'system', content: system },
    { role: 'user', content: text },
  ];
};

/** Empty strings and "null" become null; anything else is kept for the schema to check. */
const optionalText = z.preprocess(
  (value) =>
    typeof value === 'string' && value.trim() && value.trim().toLowerCase() !== 'null' ? value.trim() : null,
  z.string().nullable(),
);

const AiTransactionSchema = z.object({
  type: z.preprocess(
    (value) => (typeof value === 'string' ? value.toUpperCase() : value),
    z.enum(TRANSACTION_TYPES),
  ),
  amount: z.preprocess(
    (value) => (typeof value === 'string' ? Number(value.replace(/[^\d.]/g, '')) : value),
    z.number().positive().nullable().catch(null),
  ),
  currency: optionalText
    .pipe(
      z
        .string()
        .regex(/^[A-Za-z]{3}$/)
        .nullable(),
    )
    .catch(null),
  account: optionalText,
  toAccount: optionalText,
  category: optionalText,
  person: optionalText,
  note: optionalText,
  date: optionalText,
  confidence: z.number().min(0).max(1).catch(0.8).default(0.8),
});

const AiResultSchema = z.object({ transactions: z.array(AiTransactionSchema).min(1).max(MAX_DRAFTS) });

/** Workers AI returns `{ response }`, holding either parsed JSON or a JSON string (sometimes wrapped in text). */
const unwrapResponse = (raw: unknown): unknown => {
  const response = typeof raw === 'object' && raw !== null && 'response' in raw ? raw.response : raw;
  if (typeof response !== 'string') return response;
  const start = response.indexOf('{');
  const end = response.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(response.slice(start, end + 1)) as unknown;
  } catch {
    return null;
  }
};

const categoryFor = (name: string | null, type: TransactionType, context: ParseContext): string | null => {
  const categoryType = TRANSACTION_RULES[type].categoryType;
  if (!name || !categoryType) return null;
  const candidates = context.categories
    .filter((category) => category.type === categoryType)
    .map((category) => ({ id: category.id, phrases: categoryPhrases(category) }));
  return matchName(name, candidates);
};

/**
 * Turns the model's reply into draft candidates, matching names to the user's own records.
 * Returns null when the reply is unusable, so the caller can fall back to the rules parser.
 */
export const readAiDrafts = (raw: unknown, context: ParseContext): DraftCandidate[] | null => {
  const parsed = AiResultSchema.safeParse(unwrapResponse(raw));
  if (!parsed.success) return null;

  const accounts = context.accounts.map((account) => ({ id: account.id, phrases: accountPhrases(account) }));
  const persons = context.persons.map((person) => ({ id: person.id, phrases: personPhrases(person) }));
  const match = (name: string | null, items: typeof accounts) => (name ? matchName(name, items) : null);

  return parsed.data.transactions.map((item) => {
    const personId = match(item.person, persons);
    return {
      type: item.type,
      amount: item.amount === null ? null : toMinorUnits(item.amount),
      currency: item.currency?.toUpperCase() ?? null,
      accountId: match(item.account, accounts),
      toAccountId: match(item.toAccount, accounts),
      categoryId: categoryFor(item.category, item.type, context),
      personId,
      personName: personId ? null : item.person,
      note: item.note?.slice(0, 120) ?? null,
      occurredAt: item.date ? dateFromCalendarDay(item.date, context.now) : null,
      confidence: item.confidence,
    };
  });
};
