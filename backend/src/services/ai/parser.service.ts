import { TZDate } from '@date-fns/tz';
import { DEFAULT_AI_DAILY_LIMIT, DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from '../../config/constants';
import type { AiRunner } from '../../lib/ai';
import { logger } from '../../lib/logger';
import type { Db } from '../../lib/prisma';
import { listAccounts } from '../../models/account.model';
import { countAiRequest } from '../../models/ai-usage.model';
import { listCategories } from '../../models/category.model';
import { listPersons } from '../../models/person.model';
import { findUserSettings } from '../../models/user-settings.model';
import { AI_PARSE_MODEL, AI_PARSE_SCHEMA, buildParseMessages, readAiDrafts } from '../../utils/ai-parse.util';
import { expandAmountWords } from '../../utils/amount-text.util';
import { resolveTimezone } from '../../utils/date.util';
import { type DraftCandidate, finalizeDraft, type TransactionDraft } from '../../utils/draft.util';
import { type ParseContext, parseWithRules } from '../../utils/rules-parser.util';

/** Workers AI usually answers in 1–3 s; after this the rules parser answers instead. */
const AI_TIMEOUT_MS = 8_000;

export type ParseSource = 'ai' | 'rules';

export interface ParseResult {
  source: ParseSource;
  /** True when the user's daily AI allowance is used up, so the rules parser answered. */
  aiLimitReached: boolean;
  drafts: TransactionDraft[];
}

export interface AiOptions {
  ai: AiRunner | undefined;
  /** AI requests allowed per user per day (their local date). */
  dailyLimit?: number;
}

/** The user's local calendar date, as the UTC midnight Prisma stores for a date column. */
const localDay = (now: TZDate): Date => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

const withTimeout = async <T>(promise: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
};

/** Asks Workers AI; returns null (and logs why, without the user's text) if the answer is unusable. */
const parseWithAi = async (
  ai: AiRunner,
  text: string,
  context: ParseContext,
  currency: string,
): Promise<DraftCandidate[] | null> => {
  try {
    const raw = await withTimeout(
      ai.run(AI_PARSE_MODEL, {
        messages: buildParseMessages(expandAmountWords(text), context, currency),
        response_format: { type: 'json_schema', json_schema: AI_PARSE_SCHEMA },
        temperature: 0.1,
        max_tokens: 800,
      }),
      AI_TIMEOUT_MS,
    );
    const drafts = readAiDrafts(raw, context);
    if (!drafts) logger.warn('AI parse returned an unusable answer; using rules', { model: AI_PARSE_MODEL });
    return drafts;
  } catch (error) {
    logger.warn('AI parse failed; using rules', {
      model: AI_PARSE_MODEL,
      reason: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
};

/**
 * Reads transactions from a message and returns drafts for the user to confirm. Nothing is saved.
 * Uses Workers AI when available and falls back to the rules parser.
 */
export const parseTransactionText = async (
  db: Db,
  userId: string,
  { ai, dailyLimit = DEFAULT_AI_DAILY_LIMIT }: AiOptions,
  text: string,
): Promise<ParseResult> => {
  const [settings, accounts, categories, persons] = await Promise.all([
    findUserSettings(db, userId),
    listAccounts(db, userId, { includeArchived: false }),
    listCategories(db, userId, { includeArchived: false }),
    listPersons(db, userId, { includeArchived: false }),
  ]);
  const currency = settings?.currency ?? DEFAULT_CURRENCY;
  const now = TZDate.tz(resolveTimezone(settings?.timezone, DEFAULT_TIMEZONE));
  const context: ParseContext = { accounts, categories, persons, now };

  // Only requests that would really reach the AI count toward the limit.
  const aiLimitReached = ai ? (await countAiRequest(db, userId, localDay(now))) > dailyLimit : false;
  const fromAi = ai && !aiLimitReached ? await parseWithAi(ai, text, context, currency) : null;
  const candidates = fromAi ?? parseWithRules(text, context);
  const draftContext = {
    accounts,
    categories,
    defaultCurrency: currency,
    now: new Date(now.getTime()),
    rawInput: text,
  };

  return {
    source: fromAi ? 'ai' : 'rules',
    aiLimitReached,
    drafts: candidates.map((candidate) => finalizeDraft(candidate, draftContext)),
  };
};
