import { describe, expect, it } from 'vitest';
import {
  chatHistory,
  forecastPoints,
  forecastSentence,
  runwayText,
  scoreTone,
  type Insights,
} from '@/features/insights/lib';

const forecast = (overrides: Partial<Insights['forecast']> = {}): Insights['forecast'] => ({
  points: [
    { date: '2027-03-01', balance: 100_000 },
    { date: '2027-03-02', balance: 90_000 },
  ],
  bills: [{ date: '2027-03-02', name: 'Rent', amount: 5_000 }],
  lowest: { date: '2027-03-02', balance: 90_000 },
  end: 90_000,
  dailySpending: 1_000,
  dailyIncome: 0,
  ...overrides,
});

describe('runwayText', () => {
  it('reads months the way people say them', () => {
    expect(runwayText(null)).toBeNull();
    expect(runwayText(0.4)).toBe('less than a month');
    expect(runwayText(4.25)).toBe('4.3 months');
    expect(runwayText(30)).toBe('over 2 years');
  });
});

describe('scoreTone', () => {
  it('maps scores to tones', () => {
    expect([90, 70, 45, 10].map(scoreTone)).toEqual(['success', 'default', 'warning', 'destructive']);
  });
});

describe('forecastPoints', () => {
  it('labels each day and attaches its bills', () => {
    const points = forecastPoints(forecast());
    expect(points[0]).toMatchObject({ label: '1 Mar', bills: [] });
    expect(points[1]).toMatchObject({ longLabel: 'Tue 2 Mar', bills: [{ name: 'Rent', amount: 5_000 }] });
  });
});

describe('forecastSentence', () => {
  it('warns when the balance would go below zero', () => {
    const text = forecastSentence({
      currency: 'PKR',
      balance: 100_000,
      forecast: forecast({ lowest: { date: '2027-03-20', balance: -50_000 } }),
    });
    expect(text).toBe('At your usual pace you could run short around 20 Mar, down to -Rs 500.');
  });

  it('says how much more or less there should be in 30 days', () => {
    expect(forecastSentence({ currency: 'PKR', balance: 100_000, forecast: forecast() })).toBe(
      'In 30 days you should have about Rs 900, Rs 100 less than now.',
    );
  });

  it('rounds the estimate to whole rupees', () => {
    const text = forecastSentence({
      currency: 'PKR',
      balance: 100_000,
      forecast: forecast({ end: 3_082_654 }),
    });
    expect(text).toBe('In 30 days you should have about Rs 30,827, Rs 29,827 more than now.');
  });
});

describe('chatHistory', () => {
  it('keeps the last few turns', () => {
    const turns = Array.from({ length: 9 }, (_, index) => ({
      role: 'user' as const,
      content: String(index),
    }));
    expect(chatHistory(turns).map((turn) => turn.content)).toEqual(['3', '4', '5', '6', '7', '8']);
  });
});
