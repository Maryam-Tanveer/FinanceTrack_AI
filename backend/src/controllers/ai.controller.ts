import type { RouteHandler } from '@hono/zod-openapi';
import { aiDailyLimit } from '../config/env.config';
import { presentParseResult } from '../presenters/ai.presenter';
import type { parseRoute } from '../routes/ai.routes';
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
