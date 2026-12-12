import { TZDate } from '@date-fns/tz';
import { DEFAULT_AI_DAILY_LIMIT, DEFAULT_TIMEZONE } from '../../config/constants';
import { AppError, ExternalServiceError } from '../../errors/app.error';
import type { AiRunner } from '../../lib/ai';
import { logger } from '../../lib/logger';
import type { Db } from '../../lib/prisma';
import { countAiRequest } from '../../models/ai-usage.model';
import { findUserSettings } from '../../models/user-settings.model';
import {
  AI_TRANSCRIBE_MODEL,
  AI_VISION_MODEL,
  readReceiptSentence,
  readTranscript,
  receiptInput,
  transcribeInput,
} from '../../utils/ai-media.util';
import { withTimeout } from '../../utils/async.util';
import { bytesToBase64 } from '../../utils/base64.util';
import { localDay, resolveTimezone } from '../../utils/date.util';
import { type ParseResult, parseTransactionText } from './parser.service';

/** Transcribing a minute of audio or reading a photo takes longer than parsing text. */
const MEDIA_TIMEOUT_MS = 30_000;

export interface MediaOptions {
  ai: AiRunner | undefined;
  dailyLimit?: number;
}

export interface MediaFile {
  bytes: Uint8Array;
  mimeType: string;
}

export interface MediaParseResult extends ParseResult {
  /** What the AI heard or read, shown to the user so they can check it. */
  text: string;
}

/**
 * Voice notes and receipts have no rules fallback, so they need AI and an allowance left.
 * Each upload counts as one request, covering the transcription or image reading and the parse.
 */
const claimAiRequest = async (
  db: Db,
  userId: string,
  { ai, dailyLimit = DEFAULT_AI_DAILY_LIMIT }: MediaOptions,
) => {
  if (!ai) {
    throw new AppError(
      'AI_NOT_CONFIGURED',
      'Voice notes and receipt photos need Workers AI, which is not set up on this server. Type the transaction instead.',
      503,
    );
  }
  const settings = await findUserSettings(db, userId);
  const now = TZDate.tz(resolveTimezone(settings?.timezone, DEFAULT_TIMEZONE));
  if ((await countAiRequest(db, userId, localDay(now))) > dailyLimit) {
    throw new AppError(
      'AI_LIMIT_REACHED',
      "You've used today's AI allowance. Type the transaction instead, or try again tomorrow.",
      429,
    );
  }
  return ai;
};

const runModel = async (ai: AiRunner, model: string, inputs: Record<string, unknown>, what: string) => {
  try {
    return await withTimeout(ai.run(model, inputs), MEDIA_TIMEOUT_MS);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`AI ${what} failed`, { model, reason });
    // The model could not open the file itself: the upload is at fault, not the service.
    if (/decode|invalid (audio|image)|unsupported (audio|image)/i.test(reason)) {
      throw new AppError('MEDIA_UNREADABLE', `Couldn't open that ${what}. Try another file.`, 422);
    }
    throw new ExternalServiceError('ai', `Couldn't read the ${what} right now. Please try again.`);
  }
};

/** Transcribes a voice note and reads transactions from what was said. Nothing is saved. */
export const parseVoiceNote = async (
  db: Db,
  userId: string,
  options: MediaOptions,
  audio: MediaFile,
): Promise<MediaParseResult> => {
  const ai = await claimAiRequest(db, userId, options);
  const raw = await runModel(
    ai,
    AI_TRANSCRIBE_MODEL,
    transcribeInput(bytesToBase64(audio.bytes)),
    'voice note',
  );
  const text = readTranscript(raw);
  if (!text)
    throw new AppError('NOTHING_HEARD', "Couldn't hear anything in that recording. Please try again.", 422);
  const result = await parseTransactionText(
    db,
    userId,
    { ...options, alreadyCounted: true },
    text.slice(0, 500),
  );
  return { ...result, text };
};

/** Reads a receipt photo and turns it into a draft. Nothing is saved. */
export const parseReceipt = async (
  db: Db,
  userId: string,
  options: MediaOptions,
  image: MediaFile,
): Promise<MediaParseResult> => {
  const ai = await claimAiRequest(db, userId, options);
  const raw = await runModel(
    ai,
    AI_VISION_MODEL,
    receiptInput(bytesToBase64(image.bytes), image.mimeType),
    'receipt',
  );
  const text = readReceiptSentence(raw);
  if (!text) {
    throw new AppError(
      'RECEIPT_UNREADABLE',
      "Couldn't find a total on that photo. Try a sharper, well-lit photo of the whole receipt.",
      422,
    );
  }
  const result = await parseTransactionText(db, userId, { ...options, alreadyCounted: true }, text);
  return { ...result, text };
};
