import Fuse from 'fuse.js';

/** Something the user can mention by name: an account, category or person. */
export interface Nameable {
  id: string;
  /** Every way it can be written: name, aliases, provider key. */
  phrases: string[];
}

export interface Mention {
  id: string;
  /** Index of the first word of the mention. */
  wordIndex: number;
}

const MAX_PHRASE_WORDS = 4;

export const toWords = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Lowercase with spaces and punctuation removed, so "Jazz Cash" equals "jazzcash". */
const compact = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Index of the first word where the phrase starts (whole words only), or -1. */
export const findPhrase = (words: readonly string[], phrase: string): number => {
  const target = compact(phrase);
  if (target.length < 2) return -1;
  return words.findIndex((_, start) =>
    Array.from({ length: MAX_PHRASE_WORDS }, (__, extra) => words.slice(start, start + extra + 1)).some(
      (slice) => compact(slice.join('')) === target,
    ),
  );
};

/** Items mentioned in the text, in order of appearance. */
export const findMentions = (text: string, items: readonly Nameable[]): Mention[] => {
  const words = toWords(text);
  return items
    .map((item) => {
      const indexes = item.phrases.map((phrase) => findPhrase(words, phrase)).filter((index) => index >= 0);
      return { id: item.id, wordIndex: indexes.length ? Math.min(...indexes) : -1 };
    })
    .filter((mention) => mention.wordIndex >= 0)
    .sort((a, b) => a.wordIndex - b.wordIndex);
};

/** The item a name refers to: an exact match (ignoring case and spaces) first, then a close fuzzy match. */
export const matchName = (name: string, items: readonly Nameable[]): string | null => {
  const target = compact(name);
  if (!target) return null;
  const exact = items.find((item) => item.phrases.some((phrase) => compact(phrase) === target));
  if (exact) return exact.id;
  const [best] = new Fuse(items, { keys: ['phrases'], threshold: 0.3, ignoreLocation: true }).search(name);
  return best?.item.id ?? null;
};

const GENERIC_ACCOUNT_WORDS = /\b(bank|account|acc|wallet|card)\b/gi;

export const accountPhrases = (account: { name: string; institution: string | null }): string[] =>
  [account.name, account.institution, account.name.replace(GENERIC_ACCOUNT_WORDS, '').trim()].filter(
    (phrase): phrase is string => Boolean(phrase),
  );

/** "Food & Dining" can be mentioned as "food & dining", "food" or "dining". */
export const categoryPhrases = (category: { name: string }): string[] => [
  category.name,
  ...category.name.split(/\s*[&/,]\s*|\s+and\s+/i).filter((part) => part.length >= 4),
];

/** "Ali Khan" can be mentioned by full name, alias or first name. */
export const personPhrases = (person: { name: string; aliases: string[] }): string[] => {
  const firstName = person.name.split(/\s+/)[0];
  return [person.name, ...person.aliases, ...(firstName.length >= 3 ? [firstName] : [])];
};
