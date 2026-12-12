import type { RouteHandler } from '@hono/zod-openapi';
import { aiDailyLimit } from '../config/env.config';
import { presentMediaParseResult, presentParseResult } from '../presenters/ai.presenter';
import type { parseRoute, receiptRoute, voiceRoute } from '../routes/ai.routes';
import { parseReceipt, parseVoiceNote } from '../services/ai/media.service';
import { parseTransactionText } from '../services/ai/parser.service';
import type { AuthedEnv } from '../types/app.types';

export const parseHandler: RouteHandler<typeof parseRoute, AuthedEnv> = async (c) => {
  const result = await parseTransactionText(
    c.get('db'),
    c.get('user').id,
    { ai: c.env.AI, dailyLimit: aiDailyLimit(c.env) },
    c.req.valid('json').text,
  );
  return c.json({ data: presentParseResult(result) }, 200);
};

const readFile = async (file: File) => ({
  bytes: new Uint8Array(await file.arrayBuffer()),
  mimeType: file.type,
});

export const voiceHandler: RouteHandler<typeof voiceRoute, AuthedEnv> = async (c) => {
  const result = await parseVoiceNote(
    c.get('db'),
    c.get('user').id,
    { ai: c.env.AI, dailyLimit: aiDailyLimit(c.env) },
    await readFile(c.req.valid('form').file),
  );
  return c.json({ data: presentMediaParseResult(result) }, 200);
};

export const receiptHandler: RouteHandler<typeof receiptRoute, AuthedEnv> = async (c) => {
  const result = await parseReceipt(
    c.get('db'),
    c.get('user').id,
    { ai: c.env.AI, dailyLimit: aiDailyLimit(c.env) },
    await readFile(c.req.valid('form').file),
  );
  return c.json({ data: presentMediaParseResult(result) }, 200);
};
