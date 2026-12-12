import type { BillFrequency } from '../types/domain.types';
import type { Forecast, HealthScore, MonthTotals } from './insight.util';
import { formatMoney } from './money.util';

/*
 * "Ask about your money": the prompt for Workers AI. The model only sees a short summary of the
 * user's own numbers, already formatted (Rs 12,500), so it never has to do unit conversions.
 */

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatContext {
  insights: {
    currency: string;
    today: string;
    balance: number;
    thisMonth: MonthTotals;
    averages: MonthTotals & { months: number };
    runwayMonths: number | null;
    health: HealthScore;
    forecast: Forecast;
  };
  topSpending: { name: string; amount: number }[];
  budgets: { category: string; limit: number; spent: number }[];
  goals: {
    name: string;
    target: number;
    saved: number;
    targetDate: string | null;
    monthlyNeeded: number | null;
  }[];
  bills: { name: string; amount: number; frequency: BillFrequency; due: string }[];
  people: { owedToYou: number; youOwe: number };
}

/** How many earlier messages are sent back to the model with a new question. */
export const HISTORY_LIMIT = 6;

/** The user's numbers as short plain-text lines. */
export const describeFinances = ({
  insights,
  topSpending,
  budgets,
  goals,
  bills,
  people,
}: ChatContext): string => {
  const money = (minor: number) => formatMoney(minor, insights.currency);
  const { averages, health, forecast } = insights;
  const lines = [
    `Today: ${insights.today}. Currency: ${insights.currency}.`,
    `Balance across accounts: ${money(insights.balance)}.`,
    `This month so far: income ${money(insights.thisMonth.income)}, spending ${money(insights.thisMonth.expense)}.`,
    averages.months
      ? `Average month (last ${averages.months}): income ${money(averages.income)}, spending ${money(averages.expense)}.`
      : 'No monthly history yet.',
    insights.runwayMonths === null
      ? 'Runway: unknown (no spending recorded).'
      : `Runway: the balance would last ${insights.runwayMonths.toFixed(1)} months at the usual spending.`,
    health.score === null
      ? 'Health score: not enough data yet.'
      : `Health score: ${health.score}/100 (${health.label}). ${health.parts
          .map((part) => `${part.label} ${part.score}/100: ${part.detail}`)
          .join(' ')}`,
    `30-day forecast: ends at ${money(forecast.end)}, lowest ${money(forecast.lowest.balance)} on ${forecast.lowest.date}.`,
    topSpending.length
      ? `Top spending this month: ${topSpending.map((item) => `${item.name} ${money(item.amount)}`).join(', ')}.`
      : 'No spending recorded this month.',
    budgets.length
      ? `Budgets this month: ${budgets
          .map((budget) => `${budget.category} ${money(budget.spent)} of ${money(budget.limit)}`)
          .join(', ')}.`
      : 'No budgets set.',
    goals.length
      ? `Savings goals: ${goals
          .map(
            (goal) =>
              `${goal.name} ${money(goal.saved)} of ${money(goal.target)}${goal.targetDate ? ` by ${goal.targetDate}` : ''}${
                goal.monthlyNeeded ? ` (needs ${money(goal.monthlyNeeded)} a month)` : ''
              }`,
          )
          .join('; ')}.`
      : 'No savings goals.',
    bills.length
      ? `Recurring bills: ${bills
          .map(
            (bill) =>
              `${bill.name} ${money(bill.amount)} ${bill.frequency.toLowerCase()}, next due ${bill.due}`,
          )
          .join('; ')}.`
      : 'No recurring bills.',
    `People: others owe the user ${money(people.owedToYou)}; the user owes others ${money(people.youOwe)}.`,
  ];
  return lines.join('\n');
};

const SYSTEM_PROMPT = `You are the assistant inside FinTrack, a personal finance app used in Pakistan.
Answer the user's question about their own money using only the numbers below. If the numbers don't
answer it, say what is missing instead of guessing. Never invent transactions or amounts.
Keep answers short: two to five sentences, or a few bullet points. Write amounts like "Rs 12,500".
Reply in the language of the question (English, Urdu or Roman Urdu). Give practical, cautious
suggestions; don't recommend specific investments, banks or products.`;

/** System prompt with the user's numbers, the last few turns, then the new question. */
export const buildInsightMessages = (
  context: ChatContext,
  history: readonly ChatTurn[],
  question: string,
): { role: 'system' | 'user' | 'assistant'; content: string }[] => [
  { role: 'system', content: `${SYSTEM_PROMPT}\n\nThe user's numbers:\n${describeFinances(context)}` },
  ...history.slice(-HISTORY_LIMIT).map((turn) => ({ role: turn.role, content: turn.content })),
  { role: 'user', content: question },
];

/** Workers AI text models answer `{ response: string }`; anything else is no answer. */
export const readChatAnswer = (raw: unknown): string | null => {
  const response = typeof raw === 'object' && raw !== null && 'response' in raw ? raw.response : raw;
  return typeof response === 'string' && response.trim() ? response.trim() : null;
};
