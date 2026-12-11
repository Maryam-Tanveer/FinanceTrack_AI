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
