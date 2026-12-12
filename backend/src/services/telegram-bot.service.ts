import { TZDate } from '@date-fns/tz';
import { DEFAULT_TIMEZONE } from '../config/constants';
import { AppError } from '../errors/app.error';
import { logger } from '../lib/logger';
import type { Db } from '../lib/prisma';
import type { InlineButton, TelegramClient } from '../lib/telegram';
import { listAccounts as findAccounts } from '../models/account.model';
import { listCategories } from '../models/category.model';
import { deleteState, saveState, takeState } from '../models/conversation-state.model';
import { listPersons as findPersons } from '../models/person.model';
import {
  deleteLinkByUser,
  findLinkByTelegramUser,
  redeemLinkCode,
  touchLink,
} from '../models/telegram.model';
import { findLatestTransaction } from '../models/transaction.model';
import { findUserSettings } from '../models/user-settings.model';
import { randomToken, sha256Hex } from '../utils/crypto.util';
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES } from '../utils/ai-media.util';
import { resolveTimezone } from '../utils/date.util';
import type { TransactionDraft } from '../utils/draft.util';
import {
  escapeHtml,
  formatBalances,
  formatDraftPreview,
  formatRecent,
  formatSummary,
  HELP_TEXT,
  isSavable,
  type NameLookup,
  TYPE_LABELS,
} from '../utils/telegram-format.util';
import { formatMoney } from '../utils/money.util';
import { listAccounts } from './account.service';
import { type MediaFile, parseReceipt, parseVoiceNote } from './ai/media.service';
import { type AiOptions, type ParseResult, parseTransactionText } from './ai/parser.service';
import { createPerson } from './person.service';
import { getCashflowSummary } from './stats.service';
import { createTransaction, deleteTransaction, listTransactions } from './transaction.service';

/** Drafts wait this long for Save before they expire. */
const DRAFT_TTL_MS = 30 * 60 * 1000;
/** /undo only reaches back this far. */
const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_MESSAGE_LENGTH = 500;

export interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
}

export interface TelegramFile {
  file_id: string;
  file_size?: number;
  mime_type?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    from?: TelegramUser;
    text?: string;
    caption?: string;
    voice?: TelegramFile;
    audio?: TelegramFile;
    photo?: TelegramFile[];
  };
  callback_query?: {
    id: string;
    from: TelegramUser;
    data?: string;
    message?: { message_id: number; chat: { id: number } };
  };
}

export interface BotDependencies {
  db: Db;
  telegram: TelegramClient;
  ai: AiOptions;
  /** Web app address, shown in messages. */
  appUrl: string;
}

const NOT_LINKED = (appUrl: string) =>
  [
    'Hi! I log your spending for <b>FinTrack AI</b>.',
    '',
    `To start, connect this chat to your account: open ${escapeHtml(appUrl)} → Settings → Telegram → Connect.`,
  ].join('\n');

// ── Drafts kept between the preview and "Save" ────────────────────────────────

type StoredDraft = Omit<TransactionDraft, 'occurredAt'> & { occurredAt: string };

const storeDraft = (draft: TransactionDraft): StoredDraft => ({
  ...draft,
  occurredAt: draft.occurredAt.toISOString(),
});
const loadDraft = (draft: StoredDraft): TransactionDraft => ({
  ...draft,
  occurredAt: new Date(draft.occurredAt),
});

const draftKey = (token: string) => `drafts:${token}`;

// ── Helpers ──────────────────────────────────────────────────────────────────

const userTimezone = async (db: Db, userId: string) =>
  resolveTimezone((await findUserSettings(db, userId))?.timezone, DEFAULT_TIMEZONE);

const nameLookup = async (db: Db, userId: string): Promise<NameLookup> => {
  const [accounts, categories, persons] = await Promise.all([
    findAccounts(db, userId, { includeArchived: true }),
    listCategories(db, userId, { includeArchived: true }),
    findPersons(db, userId, { includeArchived: true }),
  ]);
  return {
    accounts: new Map(accounts.map((item) => [item.id, item.name])),
    categories: new Map(categories.map((item) => [item.id, item.name])),
    persons: new Map(persons.map((item) => [item.id, item.name])),
  };
};

/** Saves one draft, adding the person first if the message named someone new. */
const saveDraft = async (db: Db, userId: string, draft: TransactionDraft) => {
  const personId =
    draft.personId ??
    (draft.personName ? (await createPerson(db, userId, { name: draft.personName })).id : null);
  if (draft.amount === null || !draft.accountId) throw new Error('Draft is incomplete');
  return createTransaction(db, userId, {
    type: draft.type,
    amount: draft.amount,
    accountId: draft.accountId,
    toAccountId: draft.toAccountId,
    categoryId: draft.categoryId,
    personId,
    note: draft.note,
    occurredAt: draft.occurredAt,
    source: 'TELEGRAM',
    rawInput: draft.rawInput,
    aiConfidence: draft.aiConfidence,
    originalAmount: draft.originalAmount,
    originalCurrency: draft.originalCurrency,
  });
};

const reasonOf = (error: unknown) =>
  error instanceof AppError ? error.message : 'Something went wrong while saving.';

// ── Commands ─────────────────────────────────────────────────────────────────

const balanceReply = async (db: Db, userId: string) => {
  const { accounts, totals } = await listAccounts(db, userId, { includeArchived: false });
  return formatBalances(accounts, totals);
};

const summaryReply = async (db: Db, userId: string) => {
  const summary = await getCashflowSummary(db, userId, { period: 'month' });
  const monthLabel = new TZDate(summary.from.getTime(), summary.timezone).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: summary.timezone,
  });
  return formatSummary(
    {
      currency: summary.currency,
      income: summary.income,
      expense: summary.expense,
      net: summary.net,
      topCategories: summary.categories.expense.slice(0, 3).map(({ name, amount }) => ({ name, amount })),
    },
    monthLabel,
  );
};

const recentReply = async (db: Db, userId: string) => {
  const [{ items }, names, timezone] = await Promise.all([
    listTransactions(db, userId, {}, { limit: 5 }),
    nameLookup(db, userId),
    userTimezone(db, userId),
  ]);
  return formatRecent(
    items.map((item) => ({
      type: item.type,
      amount: item.amount,
      currency: item.currency,
      label:
        (item.categoryId && names.categories.get(item.categoryId)) ||
        (item.personId && names.persons.get(item.personId)) ||
        item.note ||
        '',
      occurredAt: item.occurredAt,
    })),
    timezone,
  );
};

const undoReply = async (db: Db, userId: string) => {
  const latest = await findLatestTransaction(db, userId, {
    source: 'TELEGRAM',
    since: new Date(Date.now() - UNDO_WINDOW_MS),
  });
  if (!latest) return 'Nothing to undo. Only transactions saved here in the last 24 hours can be undone.';
  await deleteTransaction(db, userId, latest.id);
  return `Removed: ${TYPE_LABELS[latest.type]} <b>${escapeHtml(formatMoney(latest.amount, latest.currency))}</b>${latest.note ? ` · ${escapeHtml(latest.note)}` : ''}`;
};

const COMMANDS: Record<string, (db: Db, userId: string) => Promise<string>> = {
  '/help': async () => HELP_TEXT,
  '/balance': balanceReply,
  '/summary': summaryReply,
  '/recent': recentReply,
  '/undo': undoReply,
  '/unlink': async (db, userId) => {
    await deleteLinkByUser(db, userId);
    return 'Disconnected. Your data stays in your account; connect again any time from the app.';
  },
};

// ── Updates ──────────────────────────────────────────────────────────────────

const handleStart = async (
  deps: BotDependencies,
  chatId: string,
  from: TelegramUser,
  code: string | undefined,
) => {
  const existing = await findLinkByTelegramUser(deps.db, String(from.id));
  if (!code) {
    return deps.telegram.sendMessage(
      chatId,
      existing
        ? `Welcome back${from.first_name ? `, ${escapeHtml(from.first_name)}` : ''}!\n\n${HELP_TEXT}`
        : NOT_LINKED(deps.appUrl),
    );
  }
  if (existing) {
    return deps.telegram.sendMessage(
      chatId,
      'This Telegram account is already connected. Send /unlink first to connect it to a different account.',
    );
  }
  const userId = await redeemLinkCode(deps.db, await sha256Hex(code), {
    telegramUserId: String(from.id),
    chatId,
    username: from.username ?? null,
    firstName: from.first_name ?? null,
  });
  return deps.telegram.sendMessage(
    chatId,
    userId
      ? `Connected! Hi${from.first_name ? ` ${escapeHtml(from.first_name)}` : ''}.\n\n${HELP_TEXT}`
      : `That link has expired or was already used. Get a new one in the app: ${escapeHtml(deps.appUrl)} → Settings → Telegram.`,
  );
};

/** Shows what was understood, with Save and Cancel when something can be saved. */
const replyWithDrafts = async (
  deps: BotDependencies,
  chatId: string,
  userId: string,
  { drafts, aiLimitReached }: ParseResult,
  heard?: string,
) => {
  if (drafts.every((draft) => draft.amount === null && draft.originalAmount === null)) {
    return deps.telegram.sendMessage(
      chatId,
      "I couldn't find an amount in that. Try something like <code>500 lunch from JazzCash</code>, or send /help.",
    );
  }
  const [names, timezone] = await Promise.all([nameLookup(deps.db, userId), userTimezone(deps.db, userId)]);
  const preview =
    (heard ? `<i>${escapeHtml(heard)}</i>\n\n` : '') +
    formatDraftPreview(drafts, names, timezone) +
    (aiLimitReached
      ? "\n\n<i>Today's AI limit is used up, so I read this with basic rules. Check it before saving.</i>"
      : '');
  if (!drafts.some(isSavable)) return deps.telegram.sendMessage(chatId, preview);

  const token = randomToken(9);
  await saveState(
    deps.db,
    userId,
    'TELEGRAM',
    draftKey(token),
    drafts.map(storeDraft),
    new Date(Date.now() + DRAFT_TTL_MS),
  );
  const buttons: InlineButton[][] = [
    [
      { text: drafts.length > 1 ? 'Save all' : 'Save', callback_data: `save:${token}` },
      { text: 'Cancel', callback_data: `cancel:${token}` },
    ],
  ];
  return deps.telegram.sendMessage(chatId, preview, { buttons });
};

const handleText = async (deps: BotDependencies, chatId: string, userId: string, text: string) =>
  replyWithDrafts(
    deps,
    chatId,
    userId,
    await parseTransactionText(deps.db, userId, deps.ai, text.slice(0, MAX_MESSAGE_LENGTH)),
  );

type MediaKind = 'voice' | 'receipt';

const MEDIA = {
  voice: {
    read: parseVoiceNote,
    maxBytes: MAX_AUDIO_BYTES,
    tooBig: 'That voice note is too long. Keep it under a minute or two.',
  },
  receipt: { read: parseReceipt, maxBytes: MAX_IMAGE_BYTES, tooBig: 'That photo is too large.' },
} as const;

/** The voice note, audio file or photo in a message, if any. Photos come in several sizes; the largest is read. */
const mediaIn = (
  message: NonNullable<TelegramUpdate['message']>,
): { kind: MediaKind; file: TelegramFile } | null => {
  const audio = message.voice ?? message.audio;
  if (audio) return { kind: 'voice', file: audio };
  const photo = message.photo?.at(-1);
  return photo ? { kind: 'receipt', file: photo } : null;
};

const handleMedia = async (
  deps: BotDependencies,
  chatId: string,
  userId: string,
  { kind, file }: { kind: MediaKind; file: TelegramFile },
) => {
  const { read, maxBytes, tooBig } = MEDIA[kind];
  if (file.file_size && file.file_size > maxBytes) return deps.telegram.sendMessage(chatId, tooBig);
  try {
    const media: MediaFile = {
      bytes: await deps.telegram.downloadFile(file.file_id),
      // Telegram voice notes are Ogg/Opus and photos are JPEG.
      mimeType: file.mime_type ?? (kind === 'voice' ? 'audio/ogg' : 'image/jpeg'),
    };
    const result = await read(deps.db, userId, deps.ai, media);
    return replyWithDrafts(deps, chatId, userId, result, result.text);
  } catch (error) {
    // Expected problems (no AI, limit reached, unreadable file) have a message meant for the user.
    if (error instanceof AppError && error.status < 500 && error.status !== 413) {
      return deps.telegram.sendMessage(chatId, escapeHtml(error.message));
    }
    if (error instanceof AppError && error.code === 'AI_NOT_CONFIGURED') {
      return deps.telegram.sendMessage(
        chatId,
        'Voice notes and photos are not available right now. Please type it instead.',
      );
    }
    logger.warn('Telegram media failed', {
      kind,
      reason: error instanceof Error ? error.message : String(error),
    });
    return deps.telegram.sendMessage(
      chatId,
      "Sorry, I couldn't read that right now. Please try again or type it.",
    );
  }
};

const handleMessage = async (deps: BotDependencies, message: NonNullable<TelegramUpdate['message']>) => {
  // Personal finance stays in private chats; groups get their own bot features later.
  if (message.chat.type !== 'private' || !message.from) return;
  const chatId = String(message.chat.id);
  const text = message.text?.trim() ?? '';
  const [command, argument] = text.split(/\s+/, 2);

  if (command === '/start') return handleStart(deps, chatId, message.from, argument);

  const link = await findLinkByTelegramUser(deps.db, String(message.from.id));
  if (!link) return deps.telegram.sendMessage(chatId, NOT_LINKED(deps.appUrl));
  await touchLink(deps.db, link.id, chatId);

  const media = mediaIn(message);
  if (media) return handleMedia(deps, chatId, link.userId, media);
  if (!text) {
    return deps.telegram.sendMessage(
      chatId,
      'I understand text, voice notes and receipt photos. Send one of those, or /help.',
    );
  }
  const commandName = command.toLowerCase().split('@')[0];
  if (commandName.startsWith('/')) {
    const run = COMMANDS[commandName];
    return deps.telegram.sendMessage(
      chatId,
      run ? await run(deps.db, link.userId) : `Unknown command.\n\n${HELP_TEXT}`,
    );
  }
  return handleText(deps, chatId, link.userId, text);
};

const handleCallback = async (
  deps: BotDependencies,
  query: NonNullable<TelegramUpdate['callback_query']>,
) => {
  const link = await findLinkByTelegramUser(deps.db, String(query.from.id));
  const [action, token] = (query.data ?? '').split(':');
  const message = query.message;
  if (!link || !message || !token) return deps.telegram.answerCallback(query.id);
  const chatId = String(message.chat.id);

  if (action === 'cancel') {
    await deleteState(deps.db, link.userId, 'TELEGRAM', draftKey(token));
    await deps.telegram.editMessage(chatId, message.message_id, 'Cancelled. Nothing was saved.');
    return deps.telegram.answerCallback(query.id);
  }
  if (action !== 'save') return deps.telegram.answerCallback(query.id);

  const stored = (await takeState(deps.db, link.userId, 'TELEGRAM', draftKey(token))) as StoredDraft[] | null;
  if (!stored) return deps.telegram.answerCallback(query.id, 'This preview expired or was already saved.');

  const drafts = stored.map(loadDraft).filter(isSavable);
  const outcomes = [];
  for (const draft of drafts) {
    // One at a time, so a new person named twice in one message is created once.
    outcomes.push(
      await saveDraft(deps.db, link.userId, draft).then(
        (transaction) => ({ ok: true as const, transaction }),
        (error: unknown) => ({ ok: false as const, reason: reasonOf(error) }),
      ),
    );
  }
  const saved = outcomes.flatMap((outcome) => (outcome.ok ? [outcome.transaction] : []));
  const failed = outcomes.flatMap((outcome) => (outcome.ok ? [] : [outcome.reason]));
  if (failed.length) logger.warn('Some Telegram drafts could not be saved', { count: failed.length });

  const savedLines = saved.map(
    (transaction) =>
      `Saved: ${TYPE_LABELS[transaction.type]} <b>${escapeHtml(formatMoney(transaction.amount, transaction.currency))}</b>${transaction.note ? ` · ${escapeHtml(transaction.note)}` : ''}`,
  );
  const failedLines = failed.map((reason) => `Not saved: ${escapeHtml(reason)}`);
  const footer = saved.length ? '\n\nWrong? Send /undo.' : '';
  await deps.telegram.editMessage(
    chatId,
    message.message_id,
    `${[...savedLines, ...failedLines].join('\n') || 'Nothing was saved.'}${footer}`,
  );
  return deps.telegram.answerCallback(query.id, saved.length ? 'Saved' : 'Not saved');
};

/** Handles one update from the Telegram webhook. */
export const handleTelegramUpdate = async (deps: BotDependencies, update: TelegramUpdate): Promise<void> => {
  if (update.callback_query) return handleCallback(deps, update.callback_query);
  if (update.message) return handleMessage(deps, update.message);
};
