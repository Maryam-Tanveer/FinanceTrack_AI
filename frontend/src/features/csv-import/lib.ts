import type { Schemas } from '@/lib/api-types';

/** Bigger files are split by date range first; this keeps the review list usable. */
export const MAX_IMPORT_ROWS = 5000;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** Rows per API request (the backend's limit). */
export const IMPORT_BATCH_SIZE = 1000;

/** Byte order mark some programs put at the start of UTF-8 files. */
const BOM = String.fromCharCode(0xfeff);

const DELIMITERS = [',', ';', '\t'] as const;

/** The delimiter used most in the first lines: comma, semicolon (European Excel) or tab. */
export const detectDelimiter = (text: string): string => {
  const sample = text.split(/\r?\n/).slice(0, 10).join('\n');
  return DELIMITERS.map((delimiter) => ({ delimiter, count: sample.split(delimiter).length - 1 })).reduce(
    (best, item) => (item.count > best.count ? item : best),
  ).delimiter;
};

/**
 * Parses CSV text into rows of trimmed cells (RFC 4180: quoted cells may hold delimiters,
 * quotes as "" and line breaks). A leading byte order mark is ignored. Blank rows are kept
 * so row numbers match the file.
 */
export const parseCsv = (input: string): string[][] => {
  const text = input.startsWith(BOM) ? input.slice(1) : input;
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (isQuoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        isQuoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell.trim() === '') {
      isQuoted = true;
      cell = '';
    } else if (char === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length) rows.push([...row, cell.trim()]);
  return rows;
};

export type AmountStyle = 'signed' | 'debit-credit' | 'with-type';

export const AMOUNT_STYLES: readonly { value: AmountStyle; label: string }[] = [
  { value: 'signed', label: 'One amount' },
  { value: 'debit-credit', label: 'Debit and credit' },
  { value: 'with-type', label: 'Amount and type' },
];

/** Which column (by index) holds each field; null when the file has none. */
export interface ColumnMapping {
  date: number | null;
  description: number | null;
  amount: number | null;
  debit: number | null;
  credit: number | null;
  type: number | null;
  category: number | null;
}

const normalizeHeader = (header: string) =>
  header
    .toLowerCase()
    .replace(/[^a-z/ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const HEADER_RULES: Record<keyof ColumnMapping, (header: string) => boolean> = {
  date: (header) => /\bdate\b/.test(header),
  description: (header) =>
    /\b(description|narration|details?|particulars|remarks?|note|memo|merchant|payee)\b/.test(header),
  amount: (header) => /\bamount\b/.test(header) && !/\bbalance\b/.test(header),
  debit: (header) => /\b(debit|withdrawals?|paid out|money out)\b/.test(header) || header === 'dr',
  credit: (header) => /\b(credit|deposits?|paid in|money in)\b/.test(header) || header === 'cr',
  type: (header) => /^(transaction )?type$|^dr\/cr$/.test(header),
  category: (header) => /\bcategory\b/.test(header),
};

/** Guesses the column of each field from header names; the first matching column wins. */
export const guessMapping = (headers: readonly string[]): ColumnMapping => {
  const normalized = headers.map(normalizeHeader);
  const find = (field: keyof ColumnMapping) => {
    const index = normalized.findIndex(HEADER_RULES[field]);
    return index === -1 ? null : index;
  };
  return {
    date: find('date'),
    description: find('description'),
    amount: find('amount'),
    debit: find('debit'),
    credit: find('credit'),
    type: find('type'),
    category: find('category'),
  };
};

export const guessAmountStyle = (mapping: ColumnMapping): AmountStyle =>
  mapping.debit !== null && mapping.credit !== null
    ? 'debit-credit'
    : mapping.amount !== null && mapping.type !== null
      ? 'with-type'
      : 'signed';

/**
 * Bank statements often start with a few lines about the account. The header is the first of
 * the top rows that names a date and an amount (or debit/credit) column; otherwise the first row.
 */
export const findHeaderRow = (rows: readonly string[][]): number => {
  const index = rows.slice(0, 20).findIndex((row) => {
    const mapping = guessMapping(row);
    return (
      mapping.date !== null && (mapping.amount !== null || mapping.debit !== null || mapping.credit !== null)
    );
  });
  return index === -1 ? rows.findIndex((row) => row.some(Boolean)) : index;
};

/** Order of day and month in dates like 03/04/2026. Pakistan writes the day first. */
export type DateOrder = 'DMY' | 'MDY';

export const DATE_ORDERS: readonly { value: DateOrder; label: string }[] = [
  { value: 'DMY', label: 'Day first (31/12/2026)' },
  { value: 'MDY', label: 'Month first (12/31/2026)' },
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const monthNumber = (name: string): number | null => {
  const index = MONTHS.indexOf(name.slice(0, 3).toLowerCase());
  return index === -1 ? null : index + 1;
};

const toIsoDate = (year: number, month: number, day: number): string | null => {
  const fullYear = year < 100 ? 2000 + year : year;
  const date = new Date(Date.UTC(fullYear, month - 1, day));
  const isReal =
    date.getUTCFullYear() === fullYear && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (!isReal || fullYear < 1990 || fullYear > 2100) return null;
  return `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/**
 * Reads the date at the start of a cell (a time after it is ignored): 2026-12-31, 31/12/2026,
 * 31-12-26, 31 Dec 2026, 31-Dec-2026 or Dec 31, 2026. Returns YYYY-MM-DD or null.
 */
export const parseStatementDate = (value: string, order: DateOrder): string | null => {
  const text = value.trim();
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
  if (iso) return toIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dayName = /^(\d{1,2})[-/ .]([A-Za-z]{3,9})[-/ .,]+(\d{2,4})/.exec(text);
  if (dayName) {
    const month = monthNumber(dayName[2] ?? '');
    return month ? toIsoDate(Number(dayName[3]), month, Number(dayName[1])) : null;
  }
  const nameDay = /^([A-Za-z]{3,9})[-/ .](\d{1,2}),?[-/ .]+(\d{2,4})/.exec(text);
  if (nameDay) {
    const month = monthNumber(nameDay[1] ?? '');
    return month ? toIsoDate(Number(nameDay[3]), month, Number(nameDay[2])) : null;
  }
  const numeric = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(text);
  if (numeric) {
    const [first, second, year] = [Number(numeric[1]), Number(numeric[2]), Number(numeric[3])];
    return order === 'DMY' ? toIsoDate(year, second, first) : toIsoDate(year, first, second);
  }
  return null;
};

/** Month first only when some date can't be day first (12/31/2026); otherwise day first. */
export const detectDateOrder = (values: readonly string[]): DateOrder => {
  const pairs = values
    .map((value) => /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(value.trim()))
    .filter((match) => match !== null)
    .map((match) => [Number(match[1]), Number(match[2])] as const);
  const dayFirstFails = pairs.some(([, second]) => second > 12);
  const monthFirstFails = pairs.some(([first]) => first > 12);
  return dayFirstFails && !monthFirstFails ? 'MDY' : 'DMY';
};

/**
 * A statement amount in minor units, keeping its sign: "Rs 1,250.50", "-500", "(500)" and
 * "500 DR" are read; "500 CR" and "+500" are positive. Returns null when it isn't a number.
 */
export const parseStatementAmount = (value: string): number | null => {
  let text = value.trim();
  if (!text) return null;
  let isNegative = false;
  if (/^\(.*\)$/.test(text)) {
    isNegative = true;
    text = text.slice(1, -1);
  }
  if (/\s*dr\.?$/i.test(text)) {
    isNegative = !isNegative;
    text = text.replace(/\s*dr\.?$/i, '');
  }
  text = text.replace(/\s*cr\.?$/i, '').replace(/(rs\.?|pkr|usd|\$|,|\s)/gi, '');
  if (text.endsWith('-')) {
    isNegative = !isNegative;
    text = text.slice(0, -1);
  }
  if (text.startsWith('-')) {
    isNegative = !isNegative;
    text = text.slice(1);
  } else if (text.startsWith('+')) {
    text = text.slice(1);
  }
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const minor = Math.round(Number(text) * 100);
  return isNegative ? -minor : minor;
};

const TYPE_WORDS: Record<'EXPENSE' | 'INCOME', RegExp> = {
  EXPENSE: /^(expense|debit|dr|withdrawal|out|spent|payment)$/i,
  INCOME: /^(income|credit|cr|deposit|in|received)$/i,
};

export interface ImportOptions {
  headerRow: number;
  mapping: ColumnMapping;
  amountStyle: AmountStyle;
  dateOrder: DateOrder;
  /** For one signed amount column: true when positive numbers are spending (credit card statements). */
  positiveIsExpense: boolean;
}

export interface ImportDraft {
  /** Row number in the file, counting from 1. */
  line: number;
  date: string;
  type: 'EXPENSE' | 'INCOME';
  /** Minor units, positive. */
  amount: number;
  note: string | null;
  /** Matched from a category column; null lets the server suggest one. */
  categoryId: string | null;
}

export interface SkippedLine {
  line: number;
  reason: string;
}

const cellAt = (row: readonly string[], index: number | null) => (index === null ? '' : (row[index] ?? ''));

/** Our own export defuses formulas with a leading apostrophe; take it off again. */
const cleanNote = (value: string): string | null =>
  value
    .replace(/^'(?=[=+\-@])/, '')
    .slice(0, 500)
    .trim() || null;

const typedAmount = (
  row: readonly string[],
  options: ImportOptions,
): { type: 'EXPENSE' | 'INCOME'; amount: number } | string => {
  const { mapping, amountStyle, positiveIsExpense } = options;
  if (amountStyle === 'debit-credit') {
    const debit = parseStatementAmount(cellAt(row, mapping.debit)) ?? 0;
    const credit = parseStatementAmount(cellAt(row, mapping.credit)) ?? 0;
    if (debit !== 0) return { type: 'EXPENSE', amount: Math.abs(debit) };
    if (credit !== 0) return { type: 'INCOME', amount: Math.abs(credit) };
    return 'No debit or credit amount';
  }
  const amount = parseStatementAmount(cellAt(row, mapping.amount));
  if (amount === null) return 'No amount';
  if (amount === 0) return 'The amount is zero';
  if (amountStyle === 'with-type') {
    const word = cellAt(row, mapping.type).trim();
    const type = (['EXPENSE', 'INCOME'] as const).find((option) => TYPE_WORDS[option].test(word));
    return type
      ? { type, amount: Math.abs(amount) }
      : `"${word || 'No type'}" can't be imported, only expenses and income`;
  }
  const isExpense = amount < 0 !== positiveIsExpense;
  return { type: isExpense ? 'EXPENSE' : 'INCOME', amount: Math.abs(amount) };
};

/** Turns the file's rows into drafts to review, and lists the lines that can't be imported. */
export const buildDrafts = (
  rows: readonly string[][],
  options: ImportOptions,
  categories: readonly Schemas['Category'][],
): { drafts: ImportDraft[]; skipped: SkippedLine[] } => {
  const categoryId = (name: string, type: 'EXPENSE' | 'INCOME') =>
    categories.find(
      (category) =>
        !category.archivedAt &&
        category.type === type &&
        category.name.toLowerCase() === name.trim().toLowerCase(),
    )?.id ?? null;

  const results = rows.slice(options.headerRow + 1).map((row, offset): ImportDraft | SkippedLine | null => {
    const line = options.headerRow + offset + 2;
    if (!row.some(Boolean)) return null;
    const dateCell = cellAt(row, options.mapping.date);
    const date = parseStatementDate(dateCell, options.dateOrder);
    const money = typedAmount(row, options);
    // Lines with neither a date nor an amount are titles or totals, not transactions.
    if (!date && typeof money === 'string') return null;
    if (!date) return { line, reason: `Date not recognised: "${dateCell}"` };
    if (typeof money === 'string') return { line, reason: money };
    return {
      line,
      date,
      ...money,
      note: cleanNote(cellAt(row, options.mapping.description)),
      categoryId: categoryId(cellAt(row, options.mapping.category), money.type),
    };
  });
  return {
    drafts: results.filter((item): item is ImportDraft => item !== null && 'date' in item),
    skipped: results.filter((item): item is SkippedLine => item !== null && 'reason' in item),
  };
};

/** Everything needed to start the review from a freshly read file. */
export const initialOptions = (rows: readonly string[][]): ImportOptions => {
  const headerRow = findHeaderRow(rows);
  const mapping = guessMapping(rows[headerRow] ?? []);
  const dates = rows.slice(headerRow + 1, headerRow + 200).map((row) => cellAt(row, mapping.date));
  return {
    headerRow,
    mapping,
    amountStyle: guessAmountStyle(mapping),
    dateOrder: detectDateOrder(dates),
    positiveIsExpense: false,
  };
};

/** What is still missing before rows can be read, in words; null when the mapping is complete. */
export const mappingProblem = ({ mapping, amountStyle }: ImportOptions): string | null => {
  if (mapping.date === null) return 'Choose the date column.';
  if (amountStyle === 'debit-credit' && (mapping.debit === null || mapping.credit === null)) {
    return 'Choose the debit and credit columns.';
  }
  if (amountStyle !== 'debit-credit' && mapping.amount === null) return 'Choose the amount column.';
  if (amountStyle === 'with-type' && mapping.type === null) return 'Choose the type column.';
  return null;
};

/** Splits a list into API-sized batches. */
export const inBatches = <T>(items: readonly T[], size = IMPORT_BATCH_SIZE): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
