import type { TZDate } from '@date-fns/tz';
import { CATEGORY_KEYWORDS, TYPE_KEYWORDS } from '../config/parse-keywords';
import type { Account, Category, Person, TransactionType } from '../types/domain.types';
import { findAmounts, pickAmount, toMinorUnits, type AmountMention } from './amount-text.util';
import { findDate } from './date-text.util';
import type { DraftCandidate } from './draft.util';
import { TRANSACTION_RULES } from './ledger.util';
import {
  accountPhrases,
  categoryPhrases,
  findMentions,
  type Mention,
  personPhrases,
  toWords,
} from './text-match.util';

/** The user's own records the parser can refer to. */
export interface ParseContext {
  accounts: readonly Account[];
  categories: readonly Category[];
  persons: readonly Person[];
  /** The current moment in the user's timezone. */
  now: TZDate;
}

/** "lunch 500 and rickshaw 300" is two transactions; a comma only splits when followed by a space. */
const CLAUSE_SEPARATOR = /\s+(?:and|aur|phir|then)\s+|,\s+|;\s*|\n+|\s\+\s/i;

const DESTINATION_WORDS = new Set(['to', 'into', 'in', 'mein', 'me', 'main', 'ko']);
const SOURCE_WORDS = new Set(['from', 'se', 'via', 'through', 'using', 'with']);

/** Capitalized names after "to/from" or before "ko/se/ne": "to Ali", "Ali ko". */
const NAME_PATTERNS = [
  /\b(?:to|from|for|with|by)\s+([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)/,
  /\b([A-Z][a-z]{2,})\s+(?:ko|se|ne|ka|ki|ke)\b/,
];

/** Debt words that are too common to trust without a person in the message. */
const WEAK_DEBT_WORDS = /\breturned\b/i;

const accountItems = (context: ParseContext) =>
  context.accounts.map((account) => ({ id: account.id, phrases: accountPhrases(account) }));

/** A capitalized name that isn't one of the user's accounts or a calendar word. */
const unknownPersonName = (text: string, context: ParseContext): string | null => {
  const names = NAME_PATTERNS.map((pattern) => pattern.exec(text)?.[1]).filter((name): name is string =>
    Boolean(name),
  );
  return (
    names.find(
      (name) =>
        findMentions(name, accountItems(context)).length === 0 &&
        !/^(Rs|Pkr|Cash|Bank|Today|Yesterday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)$/i.test(
          name,
        ),
    ) ?? null
  );
};

const detectType = (text: string, hasPerson: boolean, accountCount: number): TransactionType => {
  const match = TYPE_KEYWORDS.find(({ type, pattern }) => {
    if (!pattern.test(text)) return false;
    // Without a person, a debt type needs a clear debt word ("udhaar diye"), not just "returned".
    if (TRANSACTION_RULES[type].requiresPerson && !hasPerson) {
      return pattern.test(text.replace(WEAK_DEBT_WORDS, ''));
    }
    return type !== 'TRANSFER' || accountCount >= 1;
  });
  return match?.type ?? 'EXPENSE';
};

/**
 * The category a description most likely belongs to: one of the user's category names mentioned
 * in it, else a known keyword ("careem" → Transport). Used by the parser and by CSV import.
 */
export const suggestCategoryId = (
  text: string,
  type: TransactionType,
  categories: readonly Category[],
): string | null => {
  const categoryType = TRANSACTION_RULES[type].categoryType;
  if (!categoryType) return null;
  const candidates = categories.filter((category) => category.type === categoryType && !category.archivedAt);

  const [named] = findMentions(
    text,
    candidates.map((category) => ({ id: category.id, phrases: categoryPhrases(category) })),
  );
  if (named) return named.id;

  const byName = new Map(candidates.map((category) => [category.name.toLowerCase(), category.id]));
  const keyword = CATEGORY_KEYWORDS.find(
    ({ category, pattern }) => byName.has(category.toLowerCase()) && pattern.test(text),
  );
  return keyword ? (byName.get(keyword.category.toLowerCase()) ?? null) : null;
};

/** For transfers: which mentioned account sends and which receives, from "from/se" and "to/mein". */
const transferAccounts = (text: string, mentions: readonly Mention[]) => {
  const words = toWords(text);
  const before = (mention: Mention) => words[mention.wordIndex - 1] ?? '';
  if (mentions.length === 1) {
    const [only] = mentions;
    const after = words[only.wordIndex + 1] ?? '';
    const isDestination = DESTINATION_WORDS.has(before(only)) || DESTINATION_WORDS.has(after);
    return isDestination ? { from: null, to: only.id } : { from: only.id, to: null };
  }
  const [first, second] = mentions;
  const swap = DESTINATION_WORDS.has(before(first)) || SOURCE_WORDS.has(before(second));
  return swap ? { from: second.id, to: first.id } : { from: first.id, to: second.id };
};

/** The message without its amount, as a short note: "500 lunch at office" → "Lunch at office". */
const noteFrom = (text: string, amount: AmountMention | null): string | null => {
  const withoutAmount = amount
    ? text.slice(0, amount.index) + text.slice(amount.index + amount.length)
    : text;
  const cleaned = withoutAmount
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '')
    // Leftover joining words once the amount is gone: "500 for lunch", "2 hazar ka doodh".
    .replace(/^(?:(?:and|aur|phir|then|on|for|ka|ki|ke)\s+)+/i, '')
    .slice(0, 120);
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : null;
};

interface SharedClues {
  accounts: Mention[];
  date: Date | null;
}

const parseClause = (text: string, context: ParseContext, shared: SharedClues): DraftCandidate => {
  const amount = pickAmount(findAmounts(text));
  const ownAccounts = findMentions(text, accountItems(context));
  const accounts = ownAccounts.length ? ownAccounts : shared.accounts;
  const [person] = findMentions(
    text,
    context.persons.map((item) => ({ id: item.id, phrases: personPhrases(item) })),
  );
  const personName = person ? null : unknownPersonName(text, context);

  const type = detectType(text, Boolean(person ?? personName), accounts.length);
  const transfer = type === 'TRANSFER' ? transferAccounts(text, accounts) : null;
  const categoryId = suggestCategoryId(text, type, context.categories);

  const confidence =
    0.55 + (amount?.explicit ? 0.1 : 0) + (ownAccounts.length ? 0.1 : 0) + (categoryId ? 0.1 : 0);

  return {
    type,
    amount: amount ? toMinorUnits(amount.value) : null,
    currency: amount?.currency ?? null,
    accountId: transfer ? transfer.from : (accounts[0]?.id ?? null),
    toAccountId: transfer?.to ?? null,
    categoryId,
    personId: person?.id ?? null,
    personName,
    note: noteFrom(text, amount),
    occurredAt: findDate(text, context.now) ?? shared.date,
    confidence: amount ? confidence : 0.3,
  };
};

/**
 * Reads transactions from a message without AI: amounts, dates, the user's accounts, people and
 * categories, and type keywords in English and Roman Urdu. Used when AI is off or fails.
 */
export const parseWithRules = (text: string, context: ParseContext): DraftCandidate[] => {
  const clauses = text
    .split(CLAUSE_SEPARATOR)
    .map((clause) => clause.trim())
    .filter((clause) => findAmounts(clause).length > 0);
  const parts = clauses.length > 1 ? clauses : [text.trim()];
  const shared: SharedClues = {
    accounts: findMentions(text, accountItems(context)),
    date: findDate(text, context.now),
  };
  return parts.map((part) => parseClause(part, context, shared));
};
