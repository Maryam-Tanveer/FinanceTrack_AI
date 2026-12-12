/**
 * Insights, end to end: the health score, runway and forecast come from the user's own data, and
 * the assistant answers from it (live Workers AI; skipped when the server has no AI configured).
 *
 * Runs against a live server: `E2E_BASE_URL=http://localhost:8787/api npm run test:e2e`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { type ApiClient, BASE_URL, signUp } from './client';

interface Insights {
  balance: number;
  thisMonth: { income: number; expense: number };
  averages: { income: number; expense: number; months: number };
  runwayMonths: number | null;
  health: { score: number | null; parts: { key: string; score: number }[] };
  forecast: { points: { date: string; balance: number }[]; bills: { name: string }[]; end: number };
}

const ok = async <T>(promise: Promise<{ status: number; body: unknown }>, status = 200): Promise<T> => {
  const response = await promise;
  expect(response.status, JSON.stringify(response.body)).toBe(status);
  return (response.body as { data: T }).data;
};

describe.skipIf(!BASE_URL)('insights', () => {
  let user: ApiClient;

  beforeAll(async () => {
    user = await signUp('Farah');
    const account = await ok<{ id: string }>(
      user.request('POST', '/accounts', { name: 'Meezan', type: 'BANK', openingBalance: 30_000_000 }),
      201,
    );
    await ok(
      user.request('POST', '/transactions', { type: 'INCOME', amount: 15_000_000, accountId: account.id }),
      201,
    );
    await ok(
      user.request('POST', '/transactions', { type: 'EXPENSE', amount: 6_000_000, accountId: account.id }),
      201,
    );
    const nextWeek = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    await ok(
      user.request('POST', '/bills', {
        name: 'Rent',
        amount: 4_000_000,
        nextDueOn: nextWeek,
        accountId: account.id,
      }),
      201,
    );
  }, 120_000);

  it('scores health, runway and the forecast from the user’s data', async () => {
    const insights = await ok<Insights>(user.request('GET', '/insights'));
    expect(insights.balance).toBe(39_000_000);
    expect(insights.thisMonth).toEqual({ income: 15_000_000, expense: 6_000_000 });
    // A brand-new user has no complete month yet, so this month stands in for the average.
    expect(insights.averages).toEqual({ income: 15_000_000, expense: 6_000_000, months: 1 });
    expect(insights.runwayMonths).toBeCloseTo(6.5);
    expect(insights.health.score).toBeGreaterThan(0);
    expect(insights.health.parts.map((part) => part.key)).toEqual(['savings', 'emergency', 'bills', 'debt']);
    expect(insights.forecast.points).toHaveLength(31);
    expect(insights.forecast.bills.map((bill) => bill.name)).toContain('Rent');
  });

  it('starts empty for a new user', async () => {
    const fresh = await signUp('Empty');
    const insights = await ok<Insights>(fresh.request('GET', '/insights'));
    expect(insights.health.score).toBeNull();
    expect(insights.runwayMonths).toBeNull();
    expect(insights.forecast.end).toBe(0);
  });

  it('answers a question from the numbers', async () => {
    const response = await user.request('POST', '/insights/ask', {
      question: 'How much did I spend this month? Answer with the amount.',
    });
    if (response.status === 503) return; // No Workers AI on this server.
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    const { answer } = (response.body as { data: { answer: string } }).data;
    expect(answer).toMatch(/60,000/);
  }, 60_000);

  it('refuses an empty question', async () => {
    expect((await user.request('POST', '/insights/ask', { question: '  ' })).status).toBe(400);
  });
});
