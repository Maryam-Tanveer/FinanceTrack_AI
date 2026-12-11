import { TZDate } from '@date-fns/tz';
import { isSameDay, subDays, subYears } from 'date-fns';

/** Dates in free text, resolved in the user's timezone: "aaj", "kal", "parson", "monday", "12 Dec". */

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/**
 * Month names, short or full ("mar", "march"). Only real month words, so "Market 32" or "decent 5"
 * are not read as dates. Look a match up with `monthIndex`.
 */
export const MONTH_PATTERN =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const monthIndex = (word: string): number => MONTH_INDEX[word.slice(0, 3).toLowerCase()];

/** Weekday words (English and Roman Urdu) → JavaScript day number (0 = Sunday). */
const WEEKDAYS: readonly [RegExp, number][] = [
  [/\b(sunday|itwaa?r)\b/i, 0],
  [/\b(monday|peer|pir)\b/i, 1],
  [/\b(tuesday|mangal)\b/i, 2],
  [/\b(wednesday|budh)\b/i, 3],
  [/\b(thursday|jumeraa?t)\b/i, 4],
  [/\b(friday|jumm?a)\b/i, 5],
  [/\b(saturday)\b/i, 6],
];

const day = (now: TZDate, year: number, month: number, date: number) =>
  new TZDate(year, month, date, now.timeZone ?? 'UTC');

/** A calendar date with no year: the most recent one that isn't in the future. */
const latestPast = (now: TZDate, month: number, date: number): TZDate => {
  const candidate = day(now, now.getFullYear(), month, date);
  return candidate.getTime() > now.getTime() && !isSameDay(candidate, now)
    ? subYears(candidate, 1)
    : candidate;
};

const isValidDay = (value: TZDate, month: number, date: number) =>
  value.getMonth() === month && value.getDate() === date;

const explicitDate = (text: string, now: TZDate): TZDate | null => {
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) return day(now, Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

  const dayMonth = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_PATTERN})\\b(?:,?\\s+(\\d{4})\\b)?`,
    'i',
  ).exec(text);
  const monthDay = new RegExp(
    `\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?`,
    'i',
  ).exec(text);
  const named = dayMonth
    ? { date: Number(dayMonth[1]), month: monthIndex(dayMonth[2]), year: dayMonth[3] }
    : monthDay
      ? { date: Number(monthDay[2]), month: monthIndex(monthDay[1]), year: monthDay[3] }
      : null;

  // Pakistan writes dates day first: 12/11 is 12 November.
  const numeric = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(text);
  const parts =
    named ??
    (numeric
      ? {
          date: Number(numeric[1]),
          month: Number(numeric[2]) - 1,
          year: numeric[3] && (numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]),
        }
      : null);
  if (!parts) return null;

  const value = parts.year
    ? day(now, Number(parts.year), parts.month, parts.date)
    : latestPast(now, parts.month, parts.date);
  return isValidDay(value, parts.month, parts.date) ? value : null;
};

const relativeDate = (text: string, now: TZDate): TZDate | null => {
  if (/\b(day before yesterday|parso|parson|parsun|parsoon)\b/i.test(text)) return subDays(now, 2);
  if (/\b(yesterday|kal|last night)\b/i.test(text)) return subDays(now, 1);
  if (/\b(today|aaj|abhi)\b/i.test(text)) return now;

  const ago = /\b(\d{1,3})\s+(days?|din|weeks?|hafte)\s+(?:ago|pehl[ea]y?|pehle)\b/i.exec(text);
  if (ago) return subDays(now, Number(ago[1]) * (/^(weeks?|hafte)$/i.test(ago[2]) ? 7 : 1));

  const weekday = WEEKDAYS.find(([pattern]) => pattern.test(text));
  if (!weekday) return null;
  const back = (now.getDay() - weekday[1] + 7) % 7;
  const isLast = /\b(last|pichl[ae]y?)\s+\w+/i.test(text);
  return subDays(now, back === 0 && isLast ? 7 : back);
};

/**
 * The date a message refers to, or null if it names none. Today keeps the current time;
 * other days are set to noon, since the time of day is unknown.
 */
export const findDate = (text: string, now: TZDate): Date | null => {
  const found = explicitDate(text, now) ?? relativeDate(text, now);
  if (!found) return null;
  if (isSameDay(found, now)) return new Date(now.getTime());
  const noon = day(now, found.getFullYear(), found.getMonth(), found.getDate());
  noon.setHours(12);
  return new Date(Math.min(noon.getTime(), now.getTime()));
};

/** A YYYY-MM-DD date (e.g. from the AI) as a moment: now for today, noon otherwise; never in the future. */
export const dateFromCalendarDay = (value: string, now: TZDate): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, date] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const found = day(now, year, month, date);
  if (!isValidDay(found, month, date)) return null;
  if (isSameDay(found, now)) return new Date(now.getTime());
  found.setHours(12);
  return found.getTime() > now.getTime() ? null : new Date(found.getTime());
};
