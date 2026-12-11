import { describe, expect, it } from 'vitest';
import {
  anchorDate,
  periodBuckets,
  periodRange,
  previousPeriodRange,
  resolveTimezone,
} from '../../src/utils/date.util';

const KARACHI = 'Asia/Karachi'; // UTC+5, no daylight saving
const iso = (date: Date) => date.toISOString();

describe('periodRange', () => {
  const anchor = anchorDate(KARACHI, '2026-12-12'); // a Saturday

  it('starts a day at local midnight', () => {
    const range = periodRange(anchor, 'day');
    expect(iso(range.from)).toBe('2026-12-11T19:00:00.000Z');
    expect(iso(range.to)).toBe('2026-12-12T19:00:00.000Z');
  });

  it('starts weeks on Monday', () => {
    const range = periodRange(anchor, 'week');
    expect(iso(range.from)).toBe('2026-12-06T19:00:00.000Z'); // Mon 7 Dec, 00:00 PKT
    expect(iso(range.to)).toBe('2026-12-13T19:00:00.000Z');
  });

  it('covers the whole local month and year', () => {
    expect(iso(periodRange(anchor, 'month').from)).toBe('2026-11-30T19:00:00.000Z');
    expect(iso(periodRange(anchor, 'month').to)).toBe('2026-12-31T19:00:00.000Z');
    expect(iso(periodRange(anchor, 'year').from)).toBe('2025-12-31T19:00:00.000Z');
  });

  it('puts a late-evening UTC moment in the next local day', () => {
    const lateUtc = anchorDate(KARACHI, '2026-12-01');
    expect(iso(periodRange(lateUtc, 'month').from)).toBe('2026-11-30T19:00:00.000Z');
  });

  it('handles daylight saving changes', () => {
    // New York switches to EDT on 8 March 2026: that day has 23 hours.
    const range = periodRange(anchorDate('America/New_York', '2026-03-08'), 'day');
    expect(range.to.getTime() - range.from.getTime()).toBe(23 * 60 * 60 * 1000);
  });
});

describe('previousPeriodRange', () => {
  it('returns the month before, including shorter months', () => {
    const range = previousPeriodRange(anchorDate(KARACHI, '2026-03-31'), 'month');
    expect(iso(range.from)).toBe('2026-01-31T19:00:00.000Z'); // 1 Feb
    expect(iso(range.to)).toBe('2026-02-28T19:00:00.000Z'); // 1 Mar
  });
});

describe('periodBuckets', () => {
  it('returns consecutive periods, oldest first, ending with the current one', () => {
    const buckets = periodBuckets(anchorDate(KARACHI, '2026-12-12'), 'month', 3);
    expect(buckets.map((bucket) => iso(bucket.from))).toEqual([
      '2026-09-30T19:00:00.000Z',
      '2026-10-31T19:00:00.000Z',
      '2026-11-30T19:00:00.000Z',
    ]);
    buckets.slice(1).forEach((bucket, index) => expect(bucket.from).toEqual(buckets[index].to));
  });
});

describe('resolveTimezone', () => {
  it('keeps known timezones and falls back for unknown ones', () => {
    expect(resolveTimezone('Asia/Dubai', KARACHI)).toBe('Asia/Dubai');
    expect(resolveTimezone('Mars/Olympus', KARACHI)).toBe(KARACHI);
    expect(resolveTimezone(null, KARACHI)).toBe(KARACHI);
  });
});
