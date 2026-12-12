/**
 * Money is an integer number of minor units (paisa) everywhere. These helpers are the only
 * place it is converted to and from rupees. Components render money through <Money>.
 */

const MINOR_UNITS = 100;

const SYMBOLS: Record<string, string> = { PKR: 'Rs', USD: '$', EUR: '€', GBP: '£', AED: 'AED', SAR: 'SAR' };

export const currencySymbol = (currency: string): string => SYMBOLS[currency] ?? currency;

export interface FormatMoneyOptions {
  /** "Rs 45k" style for chart axes and tight spaces. */
  compact?: boolean;
  /** Show "+" for positive amounts (income). */
  signed?: boolean;
  /** Hide ".00" when the amount is whole rupees (default true). */
  trimZeros?: boolean;
}

/** 1245050 paisa → "Rs 12,450.50". */
export const formatMoney = (minor: number, currency = 'PKR', options: FormatMoneyOptions = {}): string => {
  const { compact = false, signed = false, trimZeros = true } = options;
  const major = Math.abs(minor) / MINOR_UNITS;
  const isWhole = Number.isInteger(major);
  const number = new Intl.NumberFormat('en-PK', {
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 2,
    minimumFractionDigits: compact || (trimZeros && isWhole) ? 0 : 2,
  }).format(major);
  const sign = minor < 0 ? '-' : signed && minor > 0 ? '+' : '';
  return `${sign}${currencySymbol(currency)} ${number}`;
};

/**
 * Reads what the user typed in an amount field ("12,450.5", "1.5k") as paisa.
 * Returns null when it is not a valid amount.
 */
export const parseMoneyInput = (input: string): number | null => {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/^rs\.?\s*/, '');
  const match = /^(-?\d+(?:\.\d+)?)\s*(k|lac|lakh)?$/.exec(cleaned);
  if (!match?.[1]) return null;
  const multiplier = match[2] === 'k' ? 1_000 : match[2] ? 100_000 : 1;
  const minor = Math.round(Number(match[1]) * multiplier * MINOR_UNITS);
  return Number.isSafeInteger(minor) ? minor : null;
};

/** Paisa → the plain number shown in an amount input ("12450.5"). */
export const toAmountInput = (minor: number): string => String(minor / MINOR_UNITS);
