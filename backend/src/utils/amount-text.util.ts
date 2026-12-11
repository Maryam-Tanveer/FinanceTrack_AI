/** Amount words in free text: "1.5k", "2 lakh", "Rs 1,250.50", "$20", "500 rupay". */

const MULTIPLIERS: readonly [RegExp, number][] = [
  [/^(k|hazaa?r|thousand)$/i, 1_000],
  [/^(lakhs?|lacs?)$/i, 100_000],
  [/^(m|mn|million)$/i, 1_000_000],
  [/^(cr|crores?)$/i, 10_000_000],
];

const CURRENCY_WORDS: readonly [RegExp, string][] = [
  [/^(rs\.?|pkr|rupees?|rupa[iy]e?|rupay|\/-)$/i, 'PKR'],
  [/^(\$|usd|dollars?)$/i, 'USD'],
  [/^(€|eur|euros?)$/i, 'EUR'],
  [/^(£|gbp|pounds?)$/i, 'GBP'],
  [/^(aed|dirhams?)$/i, 'AED'],
  [/^(sar|riyals?)$/i, 'SAR'],
];

const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec';

/** Numbers that are not amounts: dates, times, phone numbers, "3 days ago". */
const NON_AMOUNT_PATTERNS: readonly RegExp[] = [
  /(?:\+92|0092|\b0)3\d{2}[-\s]?\d{7}\b/g,
  /\b\d{4}-\d{2}-\d{2}\b/g,
  /\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g,
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})[a-z]*(?:,?\\s+\\d{4})?`, 'gi'),
  new RegExp(`\\b(?:${MONTHS})[a-z]*\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?`, 'gi'),
  /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi,
  /\b\d{1,2}:\d{2}\b/g,
  /\b\d+\s+(?:days?|din|weeks?|hafte)\s+(?:ago|pehl[ea]y?|pehle)\b/gi,
];

const AMOUNT_PATTERN =
  /(rs\.?|pkr|\$|usd|€|£|aed|sar)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(k|hazaa?r|thousand|lakhs?|lacs?|crores?|cr|million|mn|m)?\b\s*(rs\.?|pkr|rupees?|rupa[iy]e?|rupay|usd|dollars?|eur|euros?|gbp|pounds?|aed|dirhams?|sar|riyals?|\/-)?/gi;

export interface AmountMention {
  /** In major units as written, after multipliers: "1.5k" → 1500. */
  value: number;
  currency: string | null;
  /** True when a currency or multiplier makes it clearly an amount. */
  explicit: boolean;
  index: number;
  length: number;
}

const lookup = <T>(table: readonly [RegExp, T][], word: string | undefined): T | null =>
  word ? (table.find(([pattern]) => pattern.test(word))?.[1] ?? null) : null;

/** Replaces dates, times and phone numbers with spaces of the same length, keeping indexes intact. */
const blankNonAmounts = (text: string): string =>
  NON_AMOUNT_PATTERNS.reduce(
    (acc, pattern) => acc.replace(pattern, (match) => ' '.repeat(match.length)),
    text,
  );

/** Every amount in the text, in order of appearance. */
export const findAmounts = (text: string): AmountMention[] =>
  [...blankNonAmounts(text).matchAll(AMOUNT_PATTERN)].flatMap((match) => {
    const [whole, prefix, digits, multiplierWord, suffix] = match;
    const value = Number(digits.replace(/,/g, '')) * (lookup(MULTIPLIERS, multiplierWord) ?? 1);
    if (!Number.isFinite(value) || value <= 0) return [];
    const currency = lookup(CURRENCY_WORDS, prefix) ?? lookup(CURRENCY_WORDS, suffix);
    return [
      {
        value,
        currency,
        explicit: Boolean(currency ?? multiplierWord),
        index: match.index,
        length: whole.trimEnd().length,
      },
    ];
  });

/** The most likely transaction amount: the first explicit one, otherwise the first number. */
export const pickAmount = (mentions: readonly AmountMention[]): AmountMention | null =>
  mentions.find((mention) => mention.explicit) ?? mentions[0] ?? null;

/** Major units to minor units (paisa), or null if it isn't a usable amount. */
export const toMinorUnits = (value: number): number | null => {
  const minor = Math.round(value * 100);
  return minor > 0 && Number.isSafeInteger(minor) ? minor : null;
};

/** Rewrites "1.5k" and "2 lakh" as plain numbers, so a language model can't misread them. */
export const expandAmountWords = (text: string): string =>
  text.replace(
    /\b(\d+(?:\.\d+)?)\s*(k|hazaa?r|thousand|lakhs?|lacs?|crores?|cr|million|mn)\b/gi,
    (whole, digits: string, word: string) => {
      const multiplier = lookup(MULTIPLIERS, word);
      return multiplier ? String(Math.round(Number(digits) * multiplier * 100) / 100) : whole;
    },
  );
