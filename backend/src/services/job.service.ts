import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from '../config/constants';
import { logger } from '../lib/logger';
import type { Db } from '../lib/prisma';
import { findAccount } from '../models/account.model';
import {
  findBillsAwaitingReminder,
  findBillsToAutoLog,
  listBills,
  markBillReminded,
  updateBill,
} from '../models/bill.model';
import { deleteExpiredRows } from '../models/maintenance.model';
import { findDueReminders, markReminderSent } from '../models/reminder.model';
import { findDigestCandidates, markDigestSent } from '../models/user-settings.model';
import { findRecipient, type RecipientRecord } from '../models/user.model';
import type { RecurringBill } from '../types/domain.types';
import { resolveTimezone } from '../utils/date.util';
import { escapeHtml } from '../utils/telegram-format.util';
import {
  billLoggedMessage,
  billReminderMessage,
  digestMessage,
  isDigestEmpty,
  type NotificationMessage,
  personalReminderMessage,
  type WeeklyDigest,
} from '../utils/notification-text.util';
import { dayLastWeek, daysUntil, dueBefore, isBillReminderDue, isDigestDue } from '../utils/schedule.util';
import { autoLogBill } from './bill.service';
import { listBudgets } from './budget.service';
import { deliver, type NotificationChannels, type NotificationKind } from './notification.service';
import { getCashflowSummary } from './stats.service';

/**
 * How much one run handles. The job runs every 15 minutes, so anything past these limits is
 * picked up by the next run; the limits keep one run short on serverless platforms.
 */
export const JOB_LIMITS = { bills: 100, billReminders: 200, reminders: 200, digests: 50 } as const;

/** The widest reminder window a bill can have (RemindSchema allows up to 30 days). */
const REMINDER_HORIZON_MS = 31 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface JobContext {
  db: Db;
  channels: NotificationChannels;
  now: Date;
}

export interface JobReport {
  billsLogged: number;
  billReminders: number;
  reminders: number;
  digests: number;
  cleaned: number;
  failures: number;
}

/** Recipients are looked up once per run, however many messages each one gets. */
const recipientCache = (db: Db) => {
  const cache = new Map<string, Promise<RecipientRecord | null>>();
  return (userId: string) => {
    let found = cache.get(userId);
    if (!found) {
      found = findRecipient(db, userId);
      cache.set(userId, found);
    }
    return found;
  };
};

const timezoneOf = (recipient: RecipientRecord) =>
  resolveTimezone(recipient.settings?.timezone, DEFAULT_TIMEZONE);
const currencyOf = (recipient: RecipientRecord) => recipient.settings?.currency ?? DEFAULT_CURRENCY;

type Recipients = ReturnType<typeof recipientCache>;

interface StepContext extends JobContext {
  recipients: Recipients;
  report: JobReport;
}

/** Runs one item; a failure is logged and counted, and the run moves on to the next item. */
const attempt = async (
  context: StepContext,
  what: string,
  ids: Record<string, string>,
  work: () => Promise<void>,
) => {
  try {
    await work();
  } catch (error) {
    context.report.failures += 1;
    logger.error(`Scheduled job: ${what} failed`, error, ids);
  }
};

const send = async (
  context: StepContext,
  recipient: RecipientRecord,
  message: NotificationMessage,
  kind: NotificationKind,
) => deliver(context.channels, recipient, message, kind);

const accountName = async (db: Db, userId: string, accountId: string | null) =>
  accountId ? ((await findAccount(db, userId, accountId))?.name ?? null) : null;

/** Automatic bills: log each due period, then tell the user. A bill that can't be logged is switched to manual. */
const autoLogBills = async (context: StepContext) => {
  const { db, now, channels } = context;
  const bills = await findBillsToAutoLog(db, dueBefore(now), JOB_LIMITS.bills);
  for (const bill of bills) {
    await attempt(context, 'auto-logging a bill', { billId: bill.id, userId: bill.userId }, async () => {
      const recipient = await context.recipients(bill.userId);
      if (!recipient) return;
      const timezone = timezoneOf(recipient);
      const account = await accountName(db, bill.userId, bill.accountId);
      try {
        const { logged, nextDueAt } = await autoLogBill(db, bill, { now, timezone });
        if (!logged.length) return;
        context.report.billsLogged += logged.length;
        await send(
          context,
          recipient,
          billLoggedMessage(
            {
              name: bill.name,
              amount: bill.amount,
              currency: logged[0].currency,
              accountName: account ?? 'your account',
              count: logged.length,
              nextDueAt,
            },
            { appUrl: channels.appUrl, timezone },
          ),
          'reminder',
        );
      } catch (error) {
        // Usually the account was archived. Stop retrying every run: the user pays it by hand.
        await updateBill(db, bill.id, { autoLog: false });
        await send(
          context,
          recipient,
          {
            subject: `${bill.name} could not be logged automatically`,
            email: {
              preview: 'Automatic logging is now off for this bill.',
              heading: `${bill.name} could not be logged`,
              paragraphs: [
                'The account it is paid from may be archived. Automatic logging is now off for this bill, so mark it paid yourself or choose another account.',
              ],
              action: { label: 'Open bills', url: `${channels.appUrl}/bills` },
            },
            telegram: `<b>${escapeHtml(bill.name)}</b> could not be logged automatically. Automatic logging is now off for it; mark it paid in the app.`,
          },
          'reminder',
        );
        throw error;
      }
    });
  }
};

/** Bills coming due: one reminder per due date, in the user's morning. */
const remindBills = async (context: StepContext) => {
  const { db, now, channels } = context;
  // A due date is the start of a local day, so "due today" can have begun up to a day ago.
  const bills = await findBillsAwaitingReminder(
    db,
    { from: new Date(now.getTime() - DAY_MS), until: new Date(now.getTime() + REMINDER_HORIZON_MS) },
    JOB_LIMITS.billReminders,
  );
  for (const bill of bills) {
    await attempt(context, 'a bill reminder', { billId: bill.id, userId: bill.userId }, async () => {
      const recipient = await context.recipients(bill.userId);
      if (!recipient) return;
      const timezone = timezoneOf(recipient);
      if (!isBillReminderDue(bill, now, timezone)) return;
      const message = billReminderMessage(
        {
          name: bill.name,
          amount: bill.amount,
          currency: currencyOf(recipient),
          dueAt: bill.nextDueAt,
          daysUntilDue: daysUntil(bill.nextDueAt, now, timezone),
          autoLog: bill.autoLog,
          accountName: await accountName(db, bill.userId, bill.accountId),
        },
        { appUrl: channels.appUrl, timezone },
      );
      // Marked first: a message may be lost, but never sent twice.
      await markBillReminded(db, bill.userId, bill.id, now);
      await send(context, recipient, message, 'reminder');
      context.report.billReminders += 1;
    });
  }
};

/** Reminders the user set themselves ("remind me to pay Ali on Friday"), at the time they chose. */
const sendReminders = async (context: StepContext) => {
  const { db, now, channels } = context;
  const reminders = await findDueReminders(db, now, JOB_LIMITS.reminders);
  for (const reminder of reminders) {
    await attempt(context, 'a reminder', { reminderId: reminder.id, userId: reminder.userId }, async () => {
      const recipient = await context.recipients(reminder.userId);
      if (!recipient) return;
      await markReminderSent(db, reminder.userId, reminder.id, now);
      await send(
        context,
        recipient,
        personalReminderMessage(reminder, { appUrl: channels.appUrl }),
        'reminder',
      );
      context.report.reminders += 1;
    });
  }
};

const isOpenBill = (bill: RecurringBill, now: Date) =>
  bill.isActive && bill.nextDueAt.getTime() < now.getTime() + 7 * DAY_MS;

/** Last week's money in and out, top spending, budgets running low and bills due this week. */
export const buildWeeklyDigest = async (
  db: Db,
  recipient: RecipientRecord,
  now: Date,
): Promise<WeeklyDigest> => {
  const timezone = timezoneOf(recipient);
  const [summary, budgets, bills] = await Promise.all([
    getCashflowSummary(db, recipient.id, { period: 'week', date: dayLastWeek(now, timezone) }),
    listBudgets(db, recipient.id),
    listBills(db, recipient.id, { includeInactive: false }),
  ]);
  return {
    name: recipient.name,
    currency: summary.currency,
    timezone,
    from: summary.from,
    to: summary.to,
    income: summary.income,
    expense: summary.expense,
    topCategories: summary.categories.expense.slice(0, 3).map(({ name, amount }) => ({ name, amount })),
    budgetsLow: budgets.budgets
      .filter((budget) => budget.status !== 'ok')
      .map((budget) => ({
        name: budget.category.name,
        spent: budget.spent,
        amount: budget.amount,
        over: budget.status === 'over',
      })),
    billsDue: bills
      .filter((bill) => isOpenBill(bill, now))
      .map((bill) => ({ name: bill.name, amount: bill.amount, dueAt: bill.nextDueAt })),
  };
};

/** The weekly summary, on Monday morning in each user's timezone. Quiet weeks get no email. */
const sendDigests = async (context: StepContext) => {
  const { db, now, channels } = context;
  // Monday morning somewhere on Earth falls between Sunday 10:00 and Tuesday 12:00 UTC.
  if (![0, 1, 2].includes(now.getUTCDay())) return;
  const candidates = await findDigestCandidates(
    db,
    new Date(now.getTime() - 6 * DAY_MS),
    JOB_LIMITS.digests * 4,
  );
  const due = candidates
    .filter((candidate) => isDigestDue(candidate, now, resolveTimezone(candidate.timezone, DEFAULT_TIMEZONE)))
    .slice(0, JOB_LIMITS.digests);
  for (const candidate of due) {
    await attempt(context, 'a weekly summary', { userId: candidate.userId }, async () => {
      const recipient = await context.recipients(candidate.userId);
      if (!recipient) return;
      const digest = await buildWeeklyDigest(db, recipient, now);
      await markDigestSent(db, candidate.userId, now);
      if (isDigestEmpty(digest)) return;
      const sent = await send(
        context,
        recipient,
        digestMessage(digest, { appUrl: channels.appUrl }),
        'digest',
      );
      if (sent.email) context.report.digests += 1;
    });
  }
};

const cleanUp = async (context: StepContext) => {
  const removed = await deleteExpiredRows(context.db, context.now);
  context.report.cleaned = removed.conversations + removed.linkCodes + removed.verifications;
};

/**
 * Everything that happens on a schedule. Safe to run as often as wanted: each step only acts on
 * what is due and records that it did, so a second run finds nothing left to do.
 */
export const runScheduledJobs = async (job: JobContext): Promise<JobReport> => {
  const report: JobReport = {
    billsLogged: 0,
    billReminders: 0,
    reminders: 0,
    digests: 0,
    cleaned: 0,
    failures: 0,
  };
  const context: StepContext = { ...job, recipients: recipientCache(job.db), report };
  // Bills are logged before reminders, so a bill paid today is reminded for its next date.
  const steps: [string, (context: StepContext) => Promise<void>][] = [
    ['auto-log bills', autoLogBills],
    ['bill reminders', remindBills],
    ['reminders', sendReminders],
    ['weekly summaries', sendDigests],
    ['clean-up', cleanUp],
  ];
  for (const [name, step] of steps) {
    try {
      await step(context);
    } catch (error) {
      report.failures += 1;
      logger.error(`Scheduled job step "${name}" failed`, error);
    }
  }
  logger.info('Scheduled jobs finished', { ...report });
  return report;
};
