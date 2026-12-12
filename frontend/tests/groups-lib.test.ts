import { describe, expect, it } from 'vitest';
import {
  expenseFormDefaults,
  expenseFormSchema,
  expenseImpact,
  inviteMessage,
  inviteUrl,
  memberBalanceText,
  myBalanceSentence,
  parsePercentInput,
  parseSharesInput,
  previewSplit,
  settlementFormDefaults,
  settlementFormSchema,
  sortGroups,
  splitByWeights,
  toExpenseBody,
  transferSentence,
  type Group,
  type GroupExpense,
  type GroupMember,
  type GroupSummary,
  type SplitRow,
} from '@/features/groups/lib';

const member = (id: string, overrides: Partial<GroupMember> = {}): GroupMember => ({
  id,
  displayName: id.charAt(0).toUpperCase() + id.slice(1),
  role: 'MEMBER',
  isYou: false,
  hasAccount: true,
  joinedAt: '2026-12-01T00:00:00.000Z',
  leftAt: null,
  balance: 0,
  ...overrides,
});

const group: Pick<Group, 'members' | 'myMemberId' | 'transfers'> = {
  myMemberId: 'hina',
  members: [
    member('saad', { balance: -100_000 }),
    member('hina', { isYou: true, role: 'OWNER', balance: 400_000 }),
    member('ahmed', { hasAccount: false, balance: -300_000 }),
    member('old', { leftAt: '2026-12-05T00:00:00.000Z' }),
  ],
  transfers: [
    { fromMemberId: 'ahmed', toMemberId: 'hina', amount: 300_000 },
    { fromMemberId: 'saad', toMemberId: 'hina', amount: 100_000 },
  ],
};

const rows = (...values: (string | null)[]): SplitRow[] =>
  values.map((value, index) => ({ memberId: `m${index}`, included: value !== null, value: value ?? '' }));

describe('splitting', () => {
  it('matches the server: leftover paisa to the largest remainders', () => {
    expect(splitByWeights(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(splitByWeights(100, [0, 0])).toEqual([0, 0]);
  });

  it('reads percentages to two decimals and share counts as whole numbers', () => {
    expect(parsePercentInput('33.33')).toBe(3333);
    expect(parsePercentInput('25%')).toBe(2500);
    expect(parsePercentInput('101')).toBeNull();
    expect(parsePercentInput('1.234')).toBeNull();
    expect(parseSharesInput('2')).toBe(2);
    expect(parseSharesInput('1.5')).toBeNull();
  });

  it('splits equally between the people ticked', () => {
    const preview = previewSplit(1000, 'EQUAL', rows('', null, ''));
    expect(Object.fromEntries(preview.shares)).toEqual({ m0: 500, m2: 500 });
    expect(preview.parts).toEqual([{ memberId: 'm0' }, { memberId: 'm2' }]);
  });

  it('shows what is left to assign for amounts and percentages', () => {
    expect(previewSplit(100_000, 'EXACT', rows('600', '300'))).toMatchObject({
      remaining: 10_000,
      error: 'Some of it is not assigned yet.',
      parts: null,
    });
    expect(previewSplit(100_000, 'EXACT', rows('600', '500')).error).toBe('That is more than the amount.');
    expect(previewSplit(100_000, 'PERCENTAGE', rows('50', '30')).remaining).toBe(2000);
    const done = previewSplit(100_000, 'PERCENTAGE', rows('50', '50'));
    expect(done.error).toBeNull();
    expect(done.parts).toEqual([
      { memberId: 'm0', value: 5000 },
      { memberId: 'm1', value: 5000 },
    ]);
  });

  it('splits by shares, and needs at least one', () => {
    expect(Object.fromEntries(previewSplit(9000, 'SHARES', rows('2', '1')).shares)).toEqual({
      m0: 6000,
      m1: 3000,
    });
    expect(previewSplit(9000, 'SHARES', rows('0', '0')).error).toBe('Give at least one person a share.');
    expect(previewSplit(9000, 'SHARES', rows('x', '1')).error).toBe(
      'Enter a whole number for each person, or untick them.',
    );
  });

  it('asks for the amount and for someone to share it', () => {
    expect(previewSplit(null, 'EQUAL', rows('')).error).toBe('Enter the amount first.');
    expect(previewSplit(100, 'EQUAL', rows(null)).error).toBe('Choose at least one person to share it.');
  });
});

describe('expense form', () => {
  it('starts with the viewer paying and everyone still in the group sharing equally', () => {
    const values = expenseFormDefaults(group, undefined, 'Asia/Karachi', new Date('2026-12-12T10:00:00Z'));
    expect(values.paidByMemberId).toBe('hina');
    expect(values.date).toBe('2026-12-12');
    expect(values.rows.map((row) => row.memberId)).toEqual(['hina', 'ahmed', 'saad']);
    expect(values.rows.every((row) => row.included)).toBe(true);
  });

  it('opens an existing expense the way it was split', () => {
    const expense: GroupExpense = {
      id: 'e1',
      description: 'Hotel',
      amount: 900_000,
      paidByMemberId: 'saad',
      splitMethod: 'PERCENTAGE',
      shares: [
        { memberId: 'hina', amount: 450_000, value: 5000 },
        { memberId: 'old', amount: 450_000, value: 5000 },
      ],
      occurredAt: '2026-12-10T07:00:00.000Z',
      createdAt: '2026-12-10T07:00:00.000Z',
      updatedAt: '2026-12-10T07:00:00.000Z',
      canEdit: true,
    };
    const values = expenseFormDefaults(group, expense, 'Asia/Karachi');
    expect(values).toMatchObject({ amount: '9000', splitMethod: 'PERCENTAGE', paidByMemberId: 'saad' });
    expect(values.rows).toEqual([
      { memberId: 'hina', included: true, value: '50' },
      { memberId: 'ahmed', included: false, value: '' },
      { memberId: 'saad', included: false, value: '' },
      { memberId: 'old', included: true, value: '50' },
    ]);

    // Saving without touching the day keeps the original time.
    const parsed = expenseFormSchema.parse(values);
    const result = toExpenseBody(parsed, 'Asia/Karachi', expense.occurredAt);
    expect(result).toEqual({
      body: {
        description: 'Hotel',
        amount: 900_000,
        paidByMemberId: 'saad',
        occurredAt: expense.occurredAt,
        splitMethod: 'PERCENTAGE',
        split: [
          { memberId: 'hina', value: 5000 },
          { memberId: 'old', value: 5000 },
        ],
      },
    });
  });

  it('does not build a body from a split that does not add up', () => {
    const parsed = expenseFormSchema.parse({
      description: 'Jeep',
      amount: '100',
      paidByMemberId: 'hina',
      date: '2026-12-12',
      splitMethod: 'EXACT',
      rows: [{ memberId: 'hina', included: true, value: '40' }],
    });
    expect(toExpenseBody(parsed, 'Asia/Karachi')).toEqual({ error: 'Some of it is not assigned yet.' });
  });
});

describe('settling up', () => {
  it('starts from a suggested payment that involves the viewer', () => {
    const values = settlementFormDefaults(group, undefined, 'Asia/Karachi', new Date('2026-12-12T10:00:00Z'));
    expect(values).toMatchObject({ fromMemberId: 'ahmed', toMemberId: 'hina', amount: '3000' });
  });

  it('refuses a payment from someone to themselves', () => {
    const result = settlementFormSchema.safeParse({
      fromMemberId: 'hina',
      toMemberId: 'hina',
      amount: '10',
      date: '2026-12-12',
      note: '',
    });
    expect(result.success).toBe(false);
  });
});

describe('wording', () => {
  const byId = new Map(group.members.map((item) => [item.id, item]));

  it('speaks to the viewer as "you"', () => {
    expect(
      transferSentence({ fromMemberId: 'ahmed', toMemberId: 'hina', amount: 300_000 }, byId, 'PKR'),
    ).toBe('Ahmed pays you Rs 3,000');
    expect(transferSentence({ fromMemberId: 'hina', toMemberId: 'saad', amount: 5000 }, byId, 'PKR')).toBe(
      'You pay Saad Rs 50',
    );
    expect(myBalanceSentence(-25_000, 'PKR')).toBe('You owe Rs 250');
    expect(memberBalanceText(400_000, 'PKR', true)).toBe('get back Rs 4,000');
    expect(memberBalanceText(-100_000, 'PKR')).toBe('owes Rs 1,000');
  });

  it("sums up the viewer's part in an expense", () => {
    const shares = [
      { memberId: 'hina', amount: 300, value: null },
      { memberId: 'saad', amount: 300, value: null },
    ];
    expect(expenseImpact({ paidByMemberId: 'hina', amount: 600, shares }, 'hina')).toEqual({
      label: 'you lent',
      amount: 300,
      tone: 'income',
    });
    expect(expenseImpact({ paidByMemberId: 'saad', amount: 600, shares }, 'hina').label).toBe('you borrowed');
    expect(expenseImpact({ paidByMemberId: 'saad', amount: 600, shares }, 'ahmed').label).toBe(
      'not involved',
    );
  });

  it('builds the invite link and message', () => {
    const url = inviteUrl('abc123DEF456', 'https://fintrack.example');
    expect(url).toBe('https://fintrack.example/join/abc123DEF456');
    expect(inviteMessage('Hunza trip', url)).toContain('"Hunza trip"');
  });
});

describe('sortGroups', () => {
  const summary = (id: string, myBalance: number, archived = false): GroupSummary => ({
    id,
    name: id,
    description: null,
    currency: 'PKR',
    archivedAt: archived ? '2026-12-01T00:00:00.000Z' : null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    myRole: 'MEMBER',
    myBalance,
    memberCount: 2,
  });

  it('puts the largest open balances first and archived groups apart', () => {
    const { active, archived } = sortGroups([
      summary('a', 0),
      summary('b', -500),
      summary('c', 900),
      summary('d', 0, true),
    ]);
    expect(active.map((item) => item.id)).toEqual(['c', 'b', 'a']);
    expect(archived.map((item) => item.id)).toEqual(['d']);
  });
});
