export const isoOrNull = (date: Date | null): string | null => (date ? date.toISOString() : null);
