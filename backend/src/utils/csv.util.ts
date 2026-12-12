/** A cell a spreadsheet would run as a formula ("=HYPERLINK(...)") starts with one of these. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * One CSV cell: quoted when needed, and text that a spreadsheet would treat as a formula is
 * prefixed with an apostrophe (CSV injection). Numbers are written as they are.
 */
export const csvCell = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Byte order mark: tells Excel the file is UTF-8. */
const BOM = String.fromCharCode(0xfeff);

/** Rows to CSV text with CRLF line ends and a UTF-8 BOM, so Excel shows Urdu and symbols right. */
export const toCsv = (rows: readonly (readonly (string | number | null | undefined)[])[]): string =>
  `${BOM}${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;

/** Minor units as a plain decimal for spreadsheets: 125050 → "1250.50". */
export const toDecimalAmount = (minor: number): string => {
  const sign = minor < 0 ? '-' : '';
  const absolute = Math.abs(minor);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
};
