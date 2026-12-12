import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import type { EmailContent, EmailSection } from './email-template.util';
import { formatMoney } from './money.util';
import { escapeHtml } from './telegram-format.util';

/** One message for every channel: the email version and the Telegram (HTML) version. */
export interface NotificationMessage {
  subject: string;
  email: EmailContent;
  telegram: string;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there';

/** "Mon 15 Dec" in the timezone. */
export const formatDueDay = (dueAt: Date, timezone: string): string =>
  format(new TZDate(dueAt.getTime(), timezone), 'EEE d MMM');

/** "today", "tomorrow", "in 3 days". */
export const whenDue = (daysUntilDue: number): string =>
  daysUntilDue <= 0 ? 'today' : daysUntilDue === 1 ? 'tomorrow' : `in ${daysUntilDue} days`;

/** "1–7 Dec", or "29 Dec – 4 Jan" across months. `to` is exclusive. */
export const formatWeek = (from: Date, to: Date, timezone: string): string => {
  const start = new TZDate(from.getTime(), timezone);
  const end = new TZDate(to.getTime() - 1, timezone);
  return start.getMonth() === end.getMonth()
    ? `${format(start, 'd')}–${format(end, 'd MMM')}`
    : `${format(start, 'd MMM')} – ${format(end, 'd MMM')}`;
};

const settingsFootnote = (appUrl: string, what: string) =>
  `You get this because ${what} is on. Turn it off in Settings → Notifications: ${appUrl}/settings/notifications`;

export interface BillReminderView {
  name: string;
  amount: number;
  currency: string;
  dueAt: Date;
  daysUntilDue: number;
  autoLog: boolean;
  accountName: string | null;
}

export const billReminderMessage = (
  bill: BillReminderView,
  { appUrl, timezone }: { appUrl: string; timezone: string },
): NotificationMessage => {
  const amount = formatMoney(bill.amount, bill.currency);
  const when = whenDue(bill.daysUntilDue);
  const day = formatDueDay(bill.dueAt, timezone);
  const auto =
    bill.autoLog && bill.accountName
      ? `It will be logged from ${bill.accountName} automatically on the day.`
      : 'Mark it paid in FinTrack once you have paid it.';
  return {
    subject: `${bill.name} is due ${when} (${amount})`,
    email: {
      preview: `${amount} due ${day}.`,
      heading: `${bill.name} is due ${when}`,
      paragraphs: [`${amount}, due ${day}.`, auto],
      action: { label: 'Open bills', url: `${appUrl}/bills` },
      footnote: settingsFootnote(appUrl, 'Reminders'),
    },
    telegram: [
      `<b>${escapeHtml(bill.name)}</b> is due ${when}: ${escapeHtml(amount)} (${escapeHtml(day)}).`,
      escapeHtml(auto),
    ].join('\n'),
  };
};

export interface BillLoggedView {
  name: string;
  amount: number;
  currency: string;
  accountName: string;
  /** Periods logged at once (more than 1 when missed months were caught up). */
  count: number;
  nextDueAt: Date;
}

export const billLoggedMessage = (
  bill: BillLoggedView,
  { appUrl, timezone }: { appUrl: string; timezone: string },
): NotificationMessage => {
  const amount = formatMoney(bill.amount, bill.currency);
  const what = bill.count > 1 ? `${bill.count} payments of ${amount}` : `${amount}`;
  const next = `Next due ${formatDueDay(bill.nextDueAt, timezone)}.`;
  return {
    subject: `Logged ${bill.name}: ${amount}`,
    email: {
      preview: `${what} from ${bill.accountName}.`,
      heading: `${bill.name} was logged`,
      paragraphs: [`${what} from ${bill.accountName}, as you asked.`, next],
      action: { label: 'See transactions', url: `${appUrl}/transactions` },
      footnote: settingsFootnote(appUrl, 'Reminders'),
    },
    telegram: [
      `Logged <b>${escapeHtml(bill.name)}</b>: ${escapeHtml(what)} from ${escapeHtml(bill.accountName)}.`,
      escapeHtml(next),
    ].join('\n'),
  };
};

export const personalReminderMessage = (
  { text }: { text: string },
  { appUrl }: { appUrl: string },
): NotificationMessage => ({
  subject: `Reminder: ${text.length > 60 ? `${text.slice(0, 57)}…` : text}`,
  email: {
    preview: text,
    heading: 'Reminder',
    paragraphs: [text],
    action: { label: 'Open FinTrack', url: `${appUrl}/dashboard` },
    footnote: settingsFootnote(appUrl, 'Reminders'),
  },
  telegram: `<b>Reminder</b>\n${escapeHtml(text)}`,
});

export interface WeeklyDigest {
  name: string;
  currency: string;
  timezone: string;
  from: Date;
  to: Date;
  income: number;
  expense: number;
  topCategories: { name: string; amount: number }[];
  /** This month's budgets at or past their alert level. */
  budgetsLow: { name: string; spent: number; amount: number; over: boolean }[];
  billsDue: { name: string; amount: number; dueAt: Date }[];
}

/** Nothing happened and nothing is coming up: no email that week. */
export const isDigestEmpty = (digest: WeeklyDigest): boolean =>
  digest.income === 0 &&
  digest.expense === 0 &&
  digest.budgetsLow.length === 0 &&
  digest.billsDue.length === 0;

export const digestMessage = (digest: WeeklyDigest, { appUrl }: { appUrl: string }): NotificationMessage => {
  const money = (amount: number) => formatMoney(amount, digest.currency);
  const net = digest.income - digest.expense;
  const week = formatWeek(digest.from, digest.to, digest.timezone);
  const sections: EmailSection[] = [
    {
      title: 'Last week',
      rows: [
        { label: 'Money in', value: money(digest.income) },
        { label: 'Money out', value: money(digest.expense) },
        { label: net >= 0 ? 'Saved' : 'Spent more than came in', value: money(Math.abs(net)) },
      ],
    },
  ];
  if (digest.topCategories.length) {
    sections.push({
      title: 'Where it went',
      rows: digest.topCategories.map((category) => ({ label: category.name, value: money(category.amount) })),
    });
  }
  if (digest.budgetsLow.length) {
    sections.push({
      title: 'Budgets this month',
      rows: digest.budgetsLow.map((budget) => ({
        label: budget.name,
        value: budget.over
          ? `Over by ${money(budget.spent - budget.amount)}`
          : `${money(budget.amount - budget.spent)} left of ${money(budget.amount)}`,
      })),
    });
  }
  if (digest.billsDue.length) {
    sections.push({
      title: 'Bills due this week',
      rows: digest.billsDue.map((bill) => ({
        label: `${bill.name}, ${formatDueDay(bill.dueAt, digest.timezone)}`,
        value: money(bill.amount),
      })),
    });
  }
  const summary =
    digest.income === 0 && digest.expense === 0
      ? 'Nothing was recorded last week.'
      : `You spent ${money(digest.expense)} and received ${money(digest.income)}.`;
  return {
    subject: `Your week, ${week}: ${money(digest.expense)} spent`,
    email: {
      preview: summary,
      heading: `Your week, ${week}`,
      paragraphs: [`Hi ${firstName(digest.name)},`, summary],
      sections,
      action: { label: 'Open dashboard', url: `${appUrl}/dashboard` },
      footnote: settingsFootnote(appUrl, 'Weekly summary'),
    },
    telegram: [
      `<b>Your week, ${escapeHtml(week)}</b>`,
      ...sections.flatMap((section) => [
        '',
        escapeHtml(section.title),
        ...section.rows.map((row) => `• ${escapeHtml(row.label)}: ${escapeHtml(row.value)}`),
      ]),
    ].join('\n'),
  };
};
