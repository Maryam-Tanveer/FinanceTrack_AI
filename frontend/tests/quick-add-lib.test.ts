import { describe, expect, it } from 'vitest';
import {
  fitWithin,
  formatDuration,
  isRowReady,
  NEW_PERSON,
  newPeopleIn,
  pickRecordingType,
  recordingFileName,
  rowIssues,
  toCreateBody,
  toRows,
  withType,
  type Draft,
} from '@/features/quick-add/lib';
import type { Schemas } from '@/lib/api-types';

const KARACHI = 'Asia/Karachi';
const A = '0193a000-0000-7000-8000-000000000001';
const B = '0193a000-0000-7000-8000-000000000002';
const FOOD = '0193a000-0000-7000-8000-0000000000f1';
const ALI = '0193a000-0000-7000-8000-0000000000a1';

const draft = (overrides: Partial<Draft> = {}): Draft => ({
  type: 'EXPENSE',
  amount: 150000,
  currency: 'PKR',
  originalAmount: null,
  originalCurrency: null,
  accountId: A,
  toAccountId: null,
  categoryId: FOOD,
  personId: null,
  personName: null,
  note: 'Petrol',
  occurredAt: '2026-12-11T07:00:00.000Z',
  rawInput: 'kal 1.5k ka petrol',
  aiConfidence: 0.9,
  missing: [],
  ...overrides,
});

const rowOf = (overrides: Partial<Draft> = {}) => {
  const [row] = toRows([draft(overrides)], { timezone: KARACHI, defaultAccountId: B });
  if (!row) throw new Error('Expected one row');
  return row;
};

describe('toRows', () => {
  it('turns a draft into editable values in the user timezone', () => {
    expect(rowOf()).toMatchObject({ amount: '1500', accountId: A, date: '2026-12-11', include: true });
  });

  it('falls back to the default account and keeps unknown amounts empty', () => {
    expect(rowOf({ accountId: null, amount: null })).toMatchObject({ accountId: B, amount: '' });
  });

  it('offers to add a person the message named', () => {
    expect(rowOf({ type: 'LEND', personName: 'Ali' })).toMatchObject({
      personId: NEW_PERSON,
      newPersonName: 'Ali',
    });
  });

  it('shows the amount as written in another currency', () => {
    expect(rowOf({ amount: null, originalAmount: 2000, originalCurrency: 'USD' }).writtenAs).toBe('USD 20');
  });
});

describe('rowIssues', () => {
  it('passes a complete expense', () => {
    expect(isRowReady(rowOf())).toBe(true);
  });

  it('asks for an amount, a receiving account and a person where needed', () => {
    expect(rowIssues({ ...rowOf(), amount: '' })).toHaveProperty('amount');
    expect(rowIssues({ ...rowOf({ type: 'TRANSFER' }) })).toHaveProperty('toAccountId');
    expect(rowIssues({ ...rowOf({ type: 'TRANSFER', toAccountId: A }) }).toAccountId).toBe(
      'Pick a different account.',
    );
    expect(rowIssues(rowOf({ type: 'LEND' }))).toHaveProperty('personId');
    expect(rowIssues({ ...rowOf({ type: 'LEND', personName: 'Ali' }), newPersonName: ' ' })).toHaveProperty(
      'personId',
    );
  });
});

describe('withType', () => {
  const categories = [{ id: FOOD, type: 'EXPENSE' }] as Schemas['Category'][];
  it('drops a category of the wrong kind', () => {
    expect(withType(rowOf(), 'INCOME', categories).categoryId).toBe('');
    expect(withType(rowOf(), 'EXPENSE', categories).categoryId).toBe(FOOD);
  });
});

describe('newPeopleIn', () => {
  it('lists each new name once and skips excluded rows', () => {
    const rows = [
      rowOf({ type: 'LEND', personName: 'Ali' }),
      rowOf({ type: 'DEBT_COLLECTED', personName: 'ali' }),
      { ...rowOf({ type: 'BORROW', personName: 'Sara' }), include: false },
      rowOf({ type: 'BORROW', personId: ALI }),
    ];
    expect(newPeopleIn(rows)).toEqual(['Ali']);
  });
});

describe('toCreateBody', () => {
  const now = new Date('2026-12-12T10:00:00.000Z');

  it('keeps the moment the AI read when the date is unchanged', () => {
    expect(toCreateBody(rowOf(), { timezone: KARACHI, source: 'VOICE', now })).toEqual({
      type: 'EXPENSE',
      amount: 150000,
      accountId: A,
      toAccountId: null,
      categoryId: FOOD,
      personId: null,
      note: 'Petrol',
      occurredAt: '2026-12-11T07:00:00.000Z',
      source: 'VOICE',
      rawInput: 'kal 1.5k ka petrol',
      aiConfidence: 0.9,
    });
  });

  it('uses midday of a changed date and drops fields the type does not use', () => {
    const body = toCreateBody(
      { ...rowOf({ type: 'TRANSFER', toAccountId: B }), date: '2026-12-01', categoryId: FOOD },
      { timezone: KARACHI, source: 'WEB', now },
    );
    expect(body).toMatchObject({ occurredAt: '2026-12-01T07:00:00.000Z', toAccountId: B, categoryId: null });
  });

  it('links a person added just before saving', () => {
    const body = toCreateBody(rowOf({ type: 'LEND', personName: 'Ali', categoryId: null }), {
      timezone: KARACHI,
      source: 'WEB',
      newPersonIds: new Map([['ali', ALI]]),
    });
    expect(body.personId).toBe(ALI);
  });
});

describe('media helpers', () => {
  it('shrinks large photos and leaves small ones', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('picks the first recording format the browser supports', () => {
    expect(pickRecordingType((type) => type === 'audio/mp4')).toBe('audio/mp4');
    expect(pickRecordingType(() => false)).toBeNull();
    expect(recordingFileName('audio/mp4')).toBe('voice-note.m4a');
    expect(recordingFileName('audio/webm;codecs=opus')).toBe('voice-note.webm');
  });

  it('formats durations', () => {
    expect(formatDuration(7)).toBe('0:07');
    expect(formatDuration(65)).toBe('1:05');
  });
});
