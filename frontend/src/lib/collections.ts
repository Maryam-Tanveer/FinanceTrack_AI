/** Lookup table by id, for joining API lists (account names on transactions, etc.). */
export const byId = <T extends { id: string }>(items: readonly T[]): Map<string, T> =>
  new Map(items.map((item) => [item.id, item]));
