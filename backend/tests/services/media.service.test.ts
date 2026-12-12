import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiRunner } from '../../src/lib/ai';
import type { Db } from '../../src/lib/prisma';

const countAiRequest = vi.fn();
const parseTransactionText = vi.fn();

vi.mock('../../src/models/ai-usage.model', () => ({
  countAiRequest: (...args: unknown[]) => countAiRequest(...args),
}));
vi.mock('../../src/models/user-settings.model', () => ({ findUserSettings: async () => null }));
vi.mock('../../src/services/ai/parser.service', () => ({
  parseTransactionText: (...args: unknown[]) => parseTransactionText(...args),
}));

const { parseReceipt, parseVoiceNote } = await import('../../src/services/ai/media.service');

const db = {} as Db;
const audio = { bytes: new Uint8Array([1, 2, 3]), mimeType: 'audio/webm' };
const parsed = { source: 'ai', aiLimitReached: false, drafts: [] };
const runner = (answer: unknown): AiRunner => ({ run: vi.fn(async () => answer) });

beforeEach(() => {
  countAiRequest.mockReset().mockResolvedValue(1);
  parseTransactionText.mockReset().mockResolvedValue(parsed);
});

describe('parseVoiceNote', () => {
  it('needs AI', async () => {
    await expect(parseVoiceNote(db, 'u1', { ai: undefined }, audio)).rejects.toMatchObject({
      code: 'AI_NOT_CONFIGURED',
      status: 503,
    });
    expect(countAiRequest).not.toHaveBeenCalled();
  });

  it('refuses past the daily allowance', async () => {
    countAiRequest.mockResolvedValue(11);
    const ai = runner({ text: 'x' });
    await expect(parseVoiceNote(db, 'u1', { ai, dailyLimit: 10 }, audio)).rejects.toMatchObject({
      status: 429,
    });
    expect(ai.run).not.toHaveBeenCalled();
  });

  it('transcribes, then parses without counting a second request', async () => {
    const result = await parseVoiceNote(
      db,
      'u1',
      { ai: runner({ text: 'chai 200' }), dailyLimit: 10 },
      audio,
    );
    expect(result).toEqual({ ...parsed, text: 'chai 200' });
    expect(countAiRequest).toHaveBeenCalledTimes(1);
    expect(parseTransactionText).toHaveBeenCalledWith(
      db,
      'u1',
      expect.objectContaining({ alreadyCounted: true }),
      'chai 200',
    );
  });

  it('reports silence and AI failures clearly', async () => {
    await expect(parseVoiceNote(db, 'u1', { ai: runner({ text: '' }) }, audio)).rejects.toMatchObject({
      code: 'NOTHING_HEARD',
    });
    const failing: AiRunner = { run: async () => Promise.reject(new Error('boom')) };
    await expect(parseVoiceNote(db, 'u1', { ai: failing }, audio)).rejects.toMatchObject({ status: 502 });
  });
});

describe('parseReceipt', () => {
  const image = { bytes: new Uint8Array([1]), mimeType: 'image/jpeg' };

  it('turns the receipt into a sentence for the parser', async () => {
    const sentence = 'Spent 2350 at Imtiaz on 2026-12-10 for groceries';
    const result = await parseReceipt(db, 'u1', { ai: runner({ response: sentence }) }, image);
    expect(result.text).toBe(sentence);
  });

  it('says when no receipt was found', async () => {
    await expect(
      parseReceipt(db, 'u1', { ai: runner({ response: 'NOT_A_RECEIPT' }) }, image),
    ).rejects.toMatchObject({
      code: 'RECEIPT_UNREADABLE',
      status: 422,
    });
  });
});

describe('unreadable uploads', () => {
  it('blames the file, not the service, when the model cannot decode it', async () => {
    const ai: AiRunner = { run: async () => Promise.reject(new Error('3030: Failed to decode audio file.')) };
    await expect(parseVoiceNote(db, 'u1', { ai }, audio)).rejects.toMatchObject({
      code: 'MEDIA_UNREADABLE',
      status: 422,
    });
  });
});
