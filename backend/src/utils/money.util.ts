/**
 * Money is stored as BigInt minor units (paisa) and handled as plain integers everywhere
 * else. Integers up to Number.MAX_SAFE_INTEGER (about 90 trillion rupees) are exact.
 */
export const fromDbAmount = (value: bigint): number => {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError(`Amount ${value} is outside the safe integer range.`);
  }
  return Number(value);
};

export const fromDbAmountOrNull = (value: bigint | null): number | null =>
  value === null ? null : fromDbAmount(value);

export const toDbAmount = (value: number): bigint => {
  if (!Number.isSafeInteger(value))
    throw new RangeError(`Amount ${value} must be a safe integer (minor units).`);
  return BigInt(value);
};

export const sumAmounts = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

/**
 * Money for text channels (Telegram, emails): "Rs 1,500", "Rs 1,250.50", "$20". The web app
 * formats money itself; this is only for messages the backend writes.
 */
export const formatMoney = (minor: number, currency: string): string => {
  const major = minor / 100;
  const formatted = new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
  // en-PK writes "Rs 1,500" for PKR; make sure there's a space after the symbol.
  return formatted.replace(/^(-?)Rs\.?\s?/, '$1Rs ');
};
