import { format } from 'date-fns';
import type { ForecastPoint } from '@/components/charts/ForecastChart';
import type { Schemas } from '@/lib/api-types';
import { formatMoney } from '@/lib/money';

export type Insights = Schemas['Insights']['data'];
export type HealthPart = Schemas['HealthPart'];
export type ChatTurn = { role: 'user' | 'assistant'; content: string };

/** Tone for a 0–100 score: color only backs up the label next to it. */
export const scoreTone = (score: number): 'success' | 'default' | 'warning' | 'destructive' =>
  score >= 80 ? 'success' : score >= 60 ? 'default' : score >= 40 ? 'warning' : 'destructive';

/** "4.2 months", "less than a month", or nothing without spending. */
export const runwayText = (months: number | null): string | null => {
  if (months === null) return null;
  if (months < 1) return 'less than a month';
  if (months >= 24) return 'over 2 years';
  return `${months.toFixed(1)} months`;
};

const dayLabel = (day: string) => {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

/** The forecast as chart points with their bills, labelled "5 Mar". */
export const forecastPoints = (forecast: Insights['forecast']): ForecastPoint[] =>
  forecast.points.map((point) => ({
    label: format(dayLabel(point.date), 'd MMM'),
    longLabel: format(dayLabel(point.date), 'EEE d MMM'),
    balance: point.balance,
    bills: forecast.bills
      .filter((bill) => bill.date === point.date)
      .map(({ name, amount }) => ({ name, amount })),
  }));

/** One sentence about where the balance is heading. */
export const forecastSentence = (insights: Pick<Insights, 'forecast' | 'balance' | 'currency'>): string => {
  const { forecast, balance, currency } = insights;
  // A forecast is an estimate: whole rupees read better than paisa.
  const money = (value: number) => formatMoney(Math.round(value / 100) * 100, currency);
  if (forecast.lowest.balance < 0) {
    return `At your usual pace you could run short around ${format(dayLabel(forecast.lowest.date), 'd MMM')}, down to ${money(forecast.lowest.balance)}.`;
  }
  const change = forecast.end - balance;
  if (Math.abs(change) < 100)
    return `Your balance should stay around ${money(balance)} over the next 30 days.`;
  return `In 30 days you should have about ${money(forecast.end)}, ${money(Math.abs(change))} ${
    change > 0 ? 'more' : 'less'
  } than now.`;
};

/** Questions to start with; each answered from the user's own numbers. */
export const SUGGESTED_QUESTIONS = [
  'Where did most of my money go this month?',
  'How can I improve my health score?',
  'Can I afford to save Rs 20,000 more each month?',
  'Mera kharcha pichle mahine se zyada hai?',
] as const;

/** The turns sent back with the next question: the last few, oldest first. */
export const chatHistory = (turns: readonly ChatTurn[], limit = 6): ChatTurn[] => turns.slice(-limit);
