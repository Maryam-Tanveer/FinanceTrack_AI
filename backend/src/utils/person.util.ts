/** Trims aliases, drops blanks, duplicates and copies of the name (case-insensitive). */
export const normalizeAliases = (name: string, aliases: readonly string[]): string[] => {
  const seen = new Set([name.trim().toLowerCase()]);
  return aliases
    .map((alias) => alias.trim())
    .filter((alias) => {
      const key = alias.toLowerCase();
      if (!alias || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};
