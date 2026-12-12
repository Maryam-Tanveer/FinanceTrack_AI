import { describe, expect, it } from 'vitest';
import { formatDay, fromDateInput, toDateInput } from '@/lib/dates';

const KARACHI = 'Asia/Karachi';
// 23:30 on 11 Dec in UTC is already 12 Dec in Karachi (UTC+5).
const now = new Date('2026-12-11T23:30:00.000Z');

describe('dates in the user timezone', () => {
  it('reads the calendar date in the timezone, not UTC', () => {
    expect(toDateInput(now, KARACHI)).toBe('2026-12-12');
    expect(toDateInput(now, 'UTC')).toBe('2026-12-11');
  });

  it('keeps the current moment for today and uses local midday for other days', () => {
    expect(fromDateInput('2026-12-12', KARACHI, now)).toBe(now.toISOString());
    expect(fromDateInput('2026-12-01', KARACHI, now)).toBe('2026-12-01T07:00:00.000Z');
  });

  it('labels days relative to today', () => {
    expect(formatDay('2026-12-12T05:00:00.000Z', KARACHI, now)).toBe('Today');
    expect(formatDay('2026-12-11T05:00:00.000Z', KARACHI, now)).toBe('Yesterday');
    expect(formatDay('2026-12-08T05:00:00.000Z', KARACHI, now)).toBe('Tue 8 Dec');
    expect(formatDay('2026-10-01T05:00:00.000Z', KARACHI, now)).toBe('1 Oct');
    expect(formatDay('2025-10-01T05:00:00.000Z', KARACHI, now)).toBe('1 Oct 2025');
  });
});
