import type { BillFrequency } from '../types/domain.types';

/*
 * Insights: a financial health score, how long the money would last, and where the balance is
 * heading over the next 30 days. Everything here is pure and works on plain numbers (minor units),
 * so the rules can be tested and explained without a database.
 */

const DAYS_PER_MONTH = 30.44;
const DAY_MS = 24 * 60 * 60 * 1000;
export const FORECAST_DAYS = 30;

export interface MonthTotals {
  income: number;
  expense: number;
}

/** Average income and spending per month over the months that have any activity. */
export const monthlyAverages = (months: readonly MonthTotals[]): MonthTotals & { months: number } => {
  const active = months.filter((month) => month.income > 0 || month.expense > 0);
  if (!active.length) return { income: 0, expense: 0, months: 0 };
  const sum = active.reduce(
    (acc, month) => ({ income: acc.income + month.income, expense: acc.expense + month.expense }),
    { income: 0, expense: 0 },
  );
  return {
    income: Math.round(sum.income / active.length),
    expense: Math.round(sum.expense / active.length),
    months: active.length,
  };
};

/** Months the money in the accounts would last at the usual spending; null without spending. */
export const runwayMonths = (balance: number, monthlyExpense: number): number | null =>
  monthlyExpense > 0 ? Math.max(0, balance) / monthlyExpense : null;

// ── Health score ────────────────────────────────────────────────────────────

export type HealthKey = 'savings' | 'emergency' | 'budgets' | 'bills' | 'debt';

export interface HealthInputs {
  averages: MonthTotals & { months: number };
  balance: number;
  budgets: { amount: number; spent: number }[];
  bills: { overdue: number; active: number };
  /** What the user owes other people, in their currency. */
  youOwe: number;
}

export interface HealthPart {
  key: HealthKey;
  label: string;
  /** 0 to 100. */
  score: number;
  weight: number;
  detail: string;
  tip: string | null;
}

export interface HealthScore {
  /** 0 to 100; null until there is at least a month of income or spending. */
  score: number | null;
  label: string;
  parts: HealthPart[];
}

/** A savings rate of this much (20%) or more scores full marks. */
const GOOD_SAVINGS_RATE = 0.2;
/** Six months of spending in the bank is a full emergency fund. */
const EMERGENCY_MONTHS = 6;
/** Owing three months of income or more scores zero. */
const HEAVY_DEBT_MONTHS = 3;

const clampScore = (value: number) => Math.round(Math.min(100, Math.max(0, value)));
const percent = (value: number) => `${Math.round(value * 100)}%`;

const scoreLabel = (score: number) =>
  score >= 80 ? 'Strong' : score >= 60 ? 'Good' : score >= 40 ? 'Fair' : 'Needs attention';

/**
 * A weighted score from five parts. Parts that don't apply (no budgets, no bills, no income) are
 * left out, and the rest are reweighted, so nobody is marked down for what they don't use.
 */
export const healthScore = ({ averages, balance, budgets, bills, youOwe }: HealthInputs): HealthScore => {
  if (averages.months === 0) {
    return { score: null, label: 'Not enough data yet', parts: [] };
  }
  const parts: HealthPart[] = [];

  if (averages.income > 0) {
    const rate = (averages.income - averages.expense) / averages.income;
    parts.push({
      key: 'savings',
      label: 'Saving',
      score: clampScore((rate / GOOD_SAVINGS_RATE) * 100),
      weight: 30,
      detail:
        rate >= 0
          ? `You keep ${percent(rate)} of what comes in.`
          : `You spend ${percent(-rate)} more than comes in.`,
      tip: rate < GOOD_SAVINGS_RATE ? 'Aim to keep at least 20% of your income each month.' : null,
    });
  }

  if (averages.expense > 0) {
    const months = runwayMonths(balance, averages.expense) ?? 0;
    parts.push({
      key: 'emergency',
      label: 'Safety cushion',
      score: clampScore((months / EMERGENCY_MONTHS) * 100),
      weight: 25,
      detail: `Your balance covers ${months < 1 ? 'less than a month' : `${months.toFixed(1)} months`} of spending.`,
      tip: months < EMERGENCY_MONTHS ? 'Build up to six months of spending for emergencies.' : null,
    });
  }

  if (budgets.length) {
    const kept = budgets.filter((budget) => budget.spent <= budget.amount).length;
    parts.push({
      key: 'budgets',
      label: 'Budgets',
      score: clampScore((kept / budgets.length) * 100),
      weight: 15,
      detail: `${kept} of ${budgets.length} budgets are within their limit this month.`,
      tip:
        kept < budgets.length
          ? 'Look at the budgets that went over, and adjust the limit or the spending.'
          : null,
    });
  }

  if (bills.active) {
    parts.push({
      key: 'bills',
      label: 'Bills',
      score: clampScore(100 - bills.overdue * 50),
      weight: 15,
      detail: bills.overdue
        ? `${bills.overdue} ${bills.overdue === 1 ? 'bill is' : 'bills are'} overdue.`
        : 'No bills are overdue.',
      tip: bills.overdue ? 'Pay overdue bills first, or mark them paid if you already did.' : null,
    });
  }

  if (youOwe > 0 || averages.income > 0) {
    const months = averages.income > 0 ? youOwe / averages.income : youOwe > 0 ? HEAVY_DEBT_MONTHS : 0;
    parts.push({
      key: 'debt',
      label: 'Debt',
      score: clampScore(100 - (months / HEAVY_DEBT_MONTHS) * 100),
      weight: 15,
      detail:
        youOwe > 0 ? `What you owe others is ${months.toFixed(1)} months of income.` : 'You owe nobody.',
      tip: youOwe > 0 ? 'Pay back what you owe, starting with the largest amounts.' : null,
    });
  }

  const totalWeight = parts.reduce((sum, part) => sum + part.weight, 0);
  const score = totalWeight
    ? Math.round(parts.reduce((sum, part) => sum + part.score * part.weight, 0) / totalWeight)
    : null;
  return { score, label: score === null ? 'Not enough data yet' : scoreLabel(score), parts };
};

// ── Forecast ────────────────────────────────────────────────────────────────

const parseDay = (day: string) => new Date(`${day}T00:00:00.000Z`);
const formatDay = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (day: string, days: number) => formatDay(new Date(parseDay(day).getTime() + days * DAY_MS));

/** The next due date after `day` (YYYY-MM-DD), keeping the day of the month where it can. */
export const nextDueDay = (day: string, frequency: BillFrequency): string => {
  if (frequency === 'WEEKLY') return addDays(day, 7);
  const date = parseDay(day);
  const months = frequency === 'MONTHLY' ? 1 : 12;
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return formatDay(target);
};

export interface ForecastBill {
  name: string;
  amount: number;
  /** Next due date, YYYY-MM-DD in the user's timezone (an overdue bill counts as due today). */
  dueDate: string;
  frequency: BillFrequency;
}

export interface Forecast {
  points: { date: string; balance: number }[];
  bills: { date: string; name: string; amount: number }[];
  lowest: { date: string; balance: number };
  end: number;
  /** Day-to-day spending assumed, apart from bills. */
  dailySpending: number;
  dailyIncome: number;
}

/**
 * Where the balance is heading over the next FORECAST_DAYS days: today's balance, plus the usual
 * income and day-to-day spending spread evenly, minus each bill on its due date.
 */
export const forecastBalance = ({
  today,
  balance,
  averages,
  bills,
}: {
  today: string;
  balance: number;
  averages: MonthTotals;
  bills: readonly ForecastBill[];
}): Forecast => {
  const end = addDays(today, FORECAST_DAYS);
  const events: Forecast['bills'] = [];
  for (const bill of bills) {
    let due = bill.dueDate < today ? today : bill.dueDate;
    while (due <= end) {
      events.push({ date: due, name: bill.name, amount: bill.amount });
      due = nextDueDay(due, bill.frequency);
    }
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));

  // Bills are part of the usual spending, so they are taken out of the daily rate to avoid counting them twice.
  const monthlyBills = bills.reduce(
    (sum, bill) =>
      sum +
      (bill.frequency === 'WEEKLY'
        ? (bill.amount * 52) / 12
        : bill.frequency === 'YEARLY'
          ? bill.amount / 12
          : bill.amount),
    0,
  );
  const dailySpending = Math.max(0, averages.expense - monthlyBills) / DAYS_PER_MONTH;
  const dailyIncome = averages.income / DAYS_PER_MONTH;

  const points = Array.from({ length: FORECAST_DAYS + 1 }, (_, index) => {
    const date = addDays(today, index);
    const billsSoFar = events
      .filter((event) => event.date <= date)
      .reduce((sum, event) => sum + event.amount, 0);
    return { date, balance: Math.round(balance + index * (dailyIncome - dailySpending) - billsSoFar) };
  });
  const lowest = points.reduce(
    (low, point) => (point.balance < low.balance ? point : low),
    points[0] ?? { date: today, balance },
  );
  return {
    points,
    bills: events,
    lowest,
    end: points[points.length - 1]?.balance ?? balance,
    dailySpending: Math.round(dailySpending),
    dailyIncome: Math.round(dailyIncome),
  };
};
