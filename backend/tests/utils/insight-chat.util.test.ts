import { describe, expect, it } from 'vitest';
import { buildInsightMessages, type ChatContext, readChatAnswer } from '../../src/utils/insight-chat.util';

const context: ChatContext = {
  insights: {
    currency: 'PKR',
    today: '2027-03-10',
    balance: 25_000_000,
    thisMonth: { income: 15_000_000, expense: 4_500_000 },
    averages: { income: 15_000_000, expense: 12_000_000, months: 3 },
    runwayMonths: 2.08,
    health: { score: 62, label: 'Good', parts: [] },
    forecast: {
      points: [],
      bills: [],
      lowest: { date: '2027-03-31', balance: 20_000_000 },
      end: 21_000_000,
      dailySpending: 300_000,
      dailyIncome: 490_000,
    },
  },
  topSpending: [{ name: 'Food', amount: 2_000_000 }],
  budgets: [{ category: 'Food', limit: 3_000_000, spent: 2_000_000 }],
  goals: [
    {
      name: 'Umrah',
      target: 50_000_000,
      saved: 10_000_000,
      targetDate: '2028-01-01',
      monthlyNeeded: 4_000_000,
    },
  ],
  bills: [{ name: 'Rent', amount: 6_000_000, frequency: 'MONTHLY', due: '2027-04-01' }],
  people: { owedToYou: 500_000, youOwe: 0 },
};

describe('buildInsightMessages', () => {
  it("puts the user's numbers, formatted, into the system prompt", () => {
    const [system] = buildInsightMessages(context, [], 'How am I doing?');
    expect(system?.role).toBe('system');
    for (const text of [
      'Rs 250,000',
      'Food Rs 20,000 of Rs 30,000',
      'Umrah',
      'Rent',
      'Health score: 62/100',
    ]) {
      expect(system?.content).toContain(text);
    }
  });

  it('keeps only the last few turns and ends with the question', () => {
    const history = Array.from({ length: 10 }, (_, index) => ({
      role: index % 2 ? ('assistant' as const) : ('user' as const),
      content: `turn ${index}`,
    }));
    const messages = buildInsightMessages(context, history, 'And now?');
    expect(messages).toHaveLength(1 + 6 + 1);
    expect(messages[1]?.content).toBe('turn 4');
    expect(messages.at(-1)).toEqual({ role: 'user', content: 'And now?' });
  });
});

describe('readChatAnswer', () => {
  it('reads the text answer and rejects anything else', () => {
    expect(readChatAnswer({ response: '  Spend less on food.  ' })).toBe('Spend less on food.');
    expect(readChatAnswer({ response: '' })).toBeNull();
    expect(readChatAnswer({ result: 1 })).toBeNull();
  });
});
