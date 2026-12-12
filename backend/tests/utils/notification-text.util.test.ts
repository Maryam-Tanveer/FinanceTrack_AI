import { describe, expect, it } from 'vitest';
import {
  billLoggedMessage,
  billReminderMessage,
  digestMessage,
  formatWeek,
  isDigestEmpty,
  personalReminderMessage,
  type WeeklyDigest,
  whenDue,
} from '../../src/utils/notification-text.util';
import { renderEmail } from '../../src/utils/email-template.util';

const tz = 'Asia/Karachi';
const options = { appUrl: 'https://app.example.com', timezone: tz };

describe('labels', () => {
  it('says when a bill is due', () => {
    expect([whenDue(0), whenDue(1), whenDue(3)]).toEqual(['today', 'tomorrow', 'in 3 days']);
  });

  it('names a week, also across months', () => {
    expect(formatWeek(new Date('2026-12-06T19:00:00Z'), new Date('2026-12-13T19:00:00Z'), tz)).toBe(
      '7–13 Dec',
    );
    expect(formatWeek(new Date('2026-12-27T19:00:00Z'), new Date('2027-01-03T19:00:00Z'), tz)).toBe(
      '28 Dec – 3 Jan',
    );
  });
});

describe('billReminderMessage', () => {
  const bill = {
    name: 'K-Electric <home>',
    amount: 450_000,
    currency: 'PKR',
    dueAt: new Date('2026-12-14T19:00:00Z'), // Tue 15 Dec in Karachi
    daysUntilDue: 1,
    autoLog: false,
    accountName: null,
  };

  it('says what, how much and when, and escapes the name for Telegram', () => {
    const message = billReminderMessage(bill, options);
    expect(message.subject).toBe('K-Electric <home> is due tomorrow (Rs 4,500)');
    expect(message.email.paragraphs[0]).toBe('Rs 4,500, due Tue 15 Dec.');
    expect(message.telegram).toContain('<b>K-Electric &lt;home&gt;</b>');
    expect(message.email.action?.url).toBe('https://app.example.com/bills');
  });

  it('mentions automatic logging when it is on', () => {
    const message = billReminderMessage({ ...bill, autoLog: true, accountName: 'JazzCash' }, options);
    expect(message.email.paragraphs[1]).toBe('It will be logged from JazzCash automatically on the day.');
  });
});

describe('billLoggedMessage', () => {
  it('counts caught-up payments', () => {
    const message = billLoggedMessage(
      {
        name: 'Rent',
        amount: 5_000_000,
        currency: 'PKR',
        accountName: 'HBL',
        count: 2,
        nextDueAt: new Date('2027-01-31T19:00:00Z'),
      },
      options,
    );
    expect(message.telegram).toBe(
      'Logged <b>Rent</b>: 2 payments of Rs 50,000 from HBL.\nNext due Mon 1 Feb.',
    );
  });
});

describe('personalReminderMessage', () => {
  it('keeps the subject short', () => {
    const message = personalReminderMessage({ text: 'x'.repeat(80) }, options);
    expect(message.subject.length).toBeLessThanOrEqual(70);
    expect(message.telegram).toBe(`<b>Reminder</b>\n${'x'.repeat(80)}`);
  });
});

describe('digestMessage', () => {
  const digest: WeeklyDigest = {
    name: 'Maryam Tanveer',
    currency: 'PKR',
    timezone: tz,
    from: new Date('2026-12-06T19:00:00Z'),
    to: new Date('2026-12-13T19:00:00Z'),
    income: 10_000_000,
    expense: 2_500_000,
    topCategories: [{ name: 'Groceries', amount: 1_200_000 }],
    budgetsLow: [
      { name: 'Food & Dining', spent: 900_000, amount: 1_000_000, over: false },
      { name: 'Fuel', spent: 1_200_000, amount: 1_000_000, over: true },
    ],
    billsDue: [{ name: 'PTCL', amount: 300_000, dueAt: new Date('2026-12-16T19:00:00Z') }],
  };

  it('summarises the week in sections', () => {
    const message = digestMessage(digest, options);
    expect(message.subject).toBe('Your week, 7–13 Dec: Rs 25,000 spent');
    expect(message.email.paragraphs).toEqual(['Hi Maryam,', 'You spent Rs 25,000 and received Rs 100,000.']);
    const text = renderEmail(message.email).text;
    expect(text).toContain('Saved: Rs 75,000');
    expect(text).toContain('Groceries: Rs 12,000');
    expect(text).toContain('Food & Dining: Rs 1,000 left of Rs 10,000');
    expect(text).toContain('Fuel: Over by Rs 2,000');
    expect(text).toContain('PTCL, Thu 17 Dec: Rs 3,000');
    expect(text).toContain('/settings/notifications');
  });

  it('is skipped for a week with nothing in it', () => {
    expect(isDigestEmpty(digest)).toBe(false);
    expect(isDigestEmpty({ ...digest, income: 0, expense: 0, budgetsLow: [], billsDue: [] })).toBe(true);
  });
});
