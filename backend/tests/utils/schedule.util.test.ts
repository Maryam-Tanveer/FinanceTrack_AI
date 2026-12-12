import { describe, expect, it } from 'vitest';
import { dueDateFromDay } from '../../src/utils/bill.util';
import {
  dayLastWeek,
  daysUntil,
  dueOccurrences,
  isBillReminderDue,
  isDigestDue,
  loggedAt,
  MAX_CATCH_UP,
} from '../../src/utils/schedule.util';

const tz = 'Asia/Karachi'; // UTC+5, no daylight saving
/** A moment given as Karachi local time. */
const pk = (local: string) => new Date(`${local}+05:00`);

describe('dueOccurrences', () => {
  const bill = { nextDueAt: dueDateFromDay('2026-12-10', tz), frequency: 'MONTHLY' as const };

  it('waits for 08:00 on the due day', () => {
    expect(dueOccurrences(bill, pk('2026-12-10T07:59:00'), tz).dates).toEqual([]);
    const { dates, nextDueAt } = dueOccurrences(bill, pk('2026-12-10T08:00:00'), tz);
    expect(dates).toEqual([bill.nextDueAt]);
    expect(nextDueAt).toEqual(dueDateFromDay('2027-01-10', tz));
  });

  it('catches up missed periods, but only so many at once', () => {
    const { dates, nextDueAt } = dueOccurrences(bill, pk('2027-02-15T09:00:00'), tz);
    expect(dates).toEqual([
      dueDateFromDay('2026-12-10', tz),
      dueDateFromDay('2027-01-10', tz),
      dueDateFromDay('2027-02-10', tz),
    ]);
    expect(nextDueAt).toEqual(dueDateFromDay('2027-03-10', tz));
    const weekly = { nextDueAt: dueDateFromDay('2026-01-01', tz), frequency: 'WEEKLY' as const };
    expect(dueOccurrences(weekly, pk('2026-12-10T09:00:00'), tz).dates).toHaveLength(MAX_CATCH_UP);
  });

  it('dates the payment at noon on the due day', () => {
    expect(loggedAt(dueDateFromDay('2026-12-10', tz)).toISOString()).toBe('2026-12-10T07:00:00.000Z');
  });
});

describe('isBillReminderDue', () => {
  const bill = { nextDueAt: dueDateFromDay('2026-12-15', tz), remindDaysBefore: 3, reminderSentAt: null };

  it('starts the morning the window opens and lasts until the due day', () => {
    expect(isBillReminderDue(bill, pk('2026-12-11T20:00:00'), tz)).toBe(false); // 4 days before
    expect(isBillReminderDue(bill, pk('2026-12-12T07:30:00'), tz)).toBe(false); // too early in the day
    expect(isBillReminderDue(bill, pk('2026-12-12T08:00:00'), tz)).toBe(true);
    expect(isBillReminderDue(bill, pk('2026-12-15T18:00:00'), tz)).toBe(true); // missed until the day itself
    expect(isBillReminderDue(bill, pk('2026-12-16T09:00:00'), tz)).toBe(false); // already past
  });

  it('goes out once per due date', () => {
    expect(isBillReminderDue({ ...bill, reminderSentAt: new Date() }, pk('2026-12-13T09:00:00'), tz)).toBe(
      false,
    );
  });

  it('can remind on the day itself', () => {
    expect(isBillReminderDue({ ...bill, remindDaysBefore: 0 }, pk('2026-12-14T09:00:00'), tz)).toBe(false);
    expect(isBillReminderDue({ ...bill, remindDaysBefore: 0 }, pk('2026-12-15T09:00:00'), tz)).toBe(true);
  });

  it('counts days in the user timezone', () => {
    // 20:00 UTC on the 14th is already the 15th in Karachi: due today.
    expect(daysUntil(bill.nextDueAt, new Date('2026-12-14T20:00:00Z'), tz)).toBe(0);
  });
});

describe('isDigestDue', () => {
  // 14 Dec 2026 is a Monday.
  it('is Monday from 08:00 local time', () => {
    expect(isDigestDue({ lastDigestAt: null }, pk('2026-12-14T07:59:00'), tz)).toBe(false);
    expect(isDigestDue({ lastDigestAt: null }, pk('2026-12-14T08:00:00'), tz)).toBe(true);
    expect(isDigestDue({ lastDigestAt: null }, pk('2026-12-15T09:00:00'), tz)).toBe(false);
  });

  it('sends one a week', () => {
    expect(isDigestDue({ lastDigestAt: pk('2026-12-14T08:15:00') }, pk('2026-12-14T12:00:00'), tz)).toBe(
      false,
    );
    expect(isDigestDue({ lastDigestAt: pk('2026-12-07T08:15:00') }, pk('2026-12-14T08:15:00'), tz)).toBe(
      true,
    );
  });

  it('follows each user timezone', () => {
    // Monday 08:30 in Karachi is still Sunday night in New York.
    expect(isDigestDue({ lastDigestAt: null }, pk('2026-12-14T08:30:00'), 'America/New_York')).toBe(false);
  });

  it('points at a day in last week', () => {
    expect(dayLastWeek(pk('2026-12-14T08:00:00'), tz)).toBe('2026-12-07');
  });
});
