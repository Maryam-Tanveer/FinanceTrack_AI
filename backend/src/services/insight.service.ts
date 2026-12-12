import { TZDate } from '@date-fns/tz';
import { DEFAULT_AI_DAILY_LIMIT, DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from '../config/constants';
import { AppError, ExternalServiceError } from '../errors/app.error';
import type { AiRunner } from '../lib/ai';
import { logger } from '../lib/logger';
import type { Db } from '../lib/prisma';
import { countAiRequest } from '../models/ai-usage.model';
import { findUserSettings } from '../models/user-settings.model';
import { AI_PARSE_MODEL } from '../utils/ai-parse.util';
import { withTimeout } from '../utils/async.util';
import { localDay, resolveTimezone } from '../utils/date.util';
import {
  type Forecast,
  forecastBalance,
  type HealthScore,
  healthScore,
  type MonthTotals,
  monthlyAverages,
  runwayMonths,
} from '../utils/insight.util';
import { buildInsightMessages, type ChatTurn, readChatAnswer } from '../utils/insight-chat.util';
import { listAccounts } from './account.service';
import { listBills } from './bill.service';
import { listBudgets } from './budget.service';
import { listGoals } from './goal.service';
import { listPersons } from './person.service';
import { getCashflowSummary, getCashflowTrend } from './stats.service';

/** Months of history the averages look back over (not counting the current one). */
const HISTORY_MONTHS = 3;
const CHAT_TIMEOUT_MS = 20_000;

const dayIn = (date: Date, timezone: string) => {
  const local = new TZDate(date.getTime(), timezone);
  return localDay(local).toISOString().slice(0, 10);
};

export interface Insights {
  currency: string;
  today: string;
  /** Everything in the user's accounts in their currency. */
  balance: number;
  thisMonth: MonthTotals;
  averages: MonthTotals & { months: number };
  runwayMonths: number | null;
  health: HealthScore;
  forecast: Forecast;
}

/** Health score, runway and the 30-day forecast, from the user's own accounts, bills and budgets. */
export const getInsights = async (db: Db, userId: string): Promise<Insights> => {
  const settings = await findUserSettings(db, userId);
  const timezone = resolveTimezone(settings?.timezone, DEFAULT_TIMEZONE);
  const currency = settings?.currency ?? DEFAULT_CURRENCY;
  const [accounts, trend, budgets, bills, persons] = await Promise.all([
    listAccounts(db, userId, { includeArchived: false }),
    getCashflowTrend(db, userId, { interval: 'month', count: HISTORY_MONTHS + 1, currency }),
    listBudgets(db, userId),
    listBills(db, userId, { includeInactive: false }),
    listPersons(db, userId, { includeArchived: false }),
  ]);

  const balance = accounts.totals[currency] ?? 0;
  const months = trend.buckets.map(({ income, expense }) => ({ income, expense }));
  const thisMonth = months[months.length - 1] ?? { income: 0, expense: 0 };
  // Complete months first; a brand-new user's first month is better than nothing.
  const history = monthlyAverages(months.slice(0, -1));
  const averages = history.months ? history : monthlyAverages([thisMonth]);
  const activeBills = bills.bills.filter((bill) => bill.isActive);
  const today = dayIn(new Date(), timezone);

  return {
    currency,
    today,
    balance,
    thisMonth,
    averages,
    runwayMonths: runwayMonths(balance, averages.expense),
    health: healthScore({
      averages,
      balance,
      budgets: budgets.budgets.map(({ amount, spent }) => ({ amount, spent })),
      bills: { overdue: bills.totals.overdue, active: activeBills.length },
      youOwe: persons.totals.youOwe[currency] ?? 0,
    }),
    forecast: forecastBalance({
      today,
      balance,
      averages,
      bills: activeBills.map((bill) => ({
        name: bill.name,
        amount: bill.amount,
        dueDate: dayIn(bill.nextDueAt, timezone),
        frequency: bill.frequency,
      })),
    }),
  };
};

// ── Ask about your money ────────────────────────────────────────────────────

export interface AskOptions {
  ai: AiRunner | undefined;
  dailyLimit?: number;
}

/**
 * Answers a question about the user's money with Workers AI, from a summary of their own data
 * (this month, averages, budgets, goals, bills, people, health score and forecast). Nothing of
 * anyone else's is ever in the summary, and nothing is saved.
 */
export const askAboutMoney = async (
  db: Db,
  userId: string,
  { ai, dailyLimit = DEFAULT_AI_DAILY_LIMIT }: AskOptions,
  { question, history = [] }: { question: string; history?: ChatTurn[] },
): Promise<{ answer: string }> => {
  if (!ai) {
    throw new AppError(
      'AI_NOT_CONFIGURED',
      'Asking questions needs Workers AI, which is not set up on this server.',
      503,
    );
  }
  const settings = await findUserSettings(db, userId);
  const timezone = resolveTimezone(settings?.timezone, DEFAULT_TIMEZONE);
  if ((await countAiRequest(db, userId, localDay(TZDate.tz(timezone)))) > dailyLimit) {
    throw new AppError('AI_LIMIT_REACHED', "You've used today's AI allowance. Try again tomorrow.", 429);
  }

  const [insights, month, budgets, goals, bills, persons] = await Promise.all([
    getInsights(db, userId),
    getCashflowSummary(db, userId, { period: 'month' }),
    listBudgets(db, userId),
    listGoals(db, userId, { includeArchived: false }),
    listBills(db, userId, { includeInactive: false }),
    listPersons(db, userId, { includeArchived: false }),
  ]);

  const messages = buildInsightMessages(
    {
      insights,
      topSpending: month.categories.expense.slice(0, 8).map(({ name, amount }) => ({ name, amount })),
      budgets: budgets.budgets.map((budget) => ({
        category: budget.category.name,
        limit: budget.amount,
        spent: budget.spent,
      })),
      goals: goals.map((goal) => ({
        name: goal.name,
        target: goal.targetAmount,
        saved: goal.savedAmount,
        targetDate: goal.targetDate,
        monthlyNeeded: goal.monthlyNeeded,
      })),
      bills: bills.bills
        .filter((bill) => bill.isActive)
        .map((bill) => ({
          name: bill.name,
          amount: bill.amount,
          frequency: bill.frequency,
          due: dayIn(bill.nextDueAt, timezone),
        })),
      people: {
        owedToYou: persons.totals.owedToYou[insights.currency] ?? 0,
        youOwe: persons.totals.youOwe[insights.currency] ?? 0,
      },
    },
    history,
    question,
  );

  let raw: unknown;
  try {
    raw = await withTimeout(
      ai.run(AI_PARSE_MODEL, { messages, temperature: 0.3, max_tokens: 700 }),
      CHAT_TIMEOUT_MS,
    );
  } catch (error) {
    logger.warn('Insight chat failed', { reason: error instanceof Error ? error.message : String(error) });
    throw new ExternalServiceError(
      'workers-ai',
      'The assistant could not answer just now. Try again in a moment.',
    );
  }
  const answer = readChatAnswer(raw);
  if (!answer)
    throw new ExternalServiceError('workers-ai', 'The assistant gave no answer. Try asking another way.');
  return { answer };
};
