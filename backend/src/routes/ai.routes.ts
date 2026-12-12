import { createRoute } from '@hono/zod-openapi';
import { bodyLimit } from 'hono/body-limit';
import { parseHandler, receiptHandler, voiceHandler } from '../controllers/ai.controller';
import { AppError } from '../errors/app.error';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES } from '../utils/ai-media.util';
import {
  MediaParseResponseSchema,
  ParseBodySchema,
  ParseResponseSchema,
  ReceiptBodySchema,
  VoiceBodySchema,
} from '../validators/ai.validator';
import { ERROR_RESPONSES, formBody, jsonBody, jsonResponse } from '../validators/common.validator';

export const parseRoute = createRoute({
  tags: ['AI'],
  security: SESSION_SECURITY,
  method: 'post',
  path: '/parse',
  summary: 'Read transactions from a message (English or Roman Urdu) and return drafts to confirm',
  description:
    'Nothing is saved. Confirmed drafts are created with POST /transactions. Uses Workers AI when available, otherwise a rules parser.',
  request: { body: jsonBody(ParseBodySchema) },
  responses: {
    200: jsonResponse(ParseResponseSchema, 'Drafts, one per transaction in the message'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

/** Rejects oversized uploads before the body is read. Multipart adds a little overhead to the file. */
const uploadLimit = (maxFileBytes: number) =>
  bodyLimit({
    maxSize: maxFileBytes + 64 * 1024,
    onError: () => {
      throw new AppError('PAYLOAD_TOO_LARGE', 'That file is too large.', 413);
    },
  });

const mediaResponses = {
  200: jsonResponse(MediaParseResponseSchema, 'What was heard or read, and drafts to confirm'),
  400: ERROR_RESPONSES[400],
  401: ERROR_RESPONSES[401],
  413: ERROR_RESPONSES[413],
  422: ERROR_RESPONSES[422],
  429: ERROR_RESPONSES[429],
  502: ERROR_RESPONSES[502],
  503: ERROR_RESPONSES[503],
};

export const voiceRoute = createRoute({
  tags: ['AI'],
  security: SESSION_SECURITY,
  method: 'post',
  path: '/voice',
  summary: 'Transcribe a voice note and return transaction drafts to confirm',
  description:
    'Nothing is saved. Needs Workers AI (503 otherwise) and counts as one AI request (429 when the daily allowance is used up).',
  middleware: [uploadLimit(MAX_AUDIO_BYTES)] as const,
  request: { body: formBody(VoiceBodySchema) },
  responses: mediaResponses,
});

export const receiptRoute = createRoute({
  tags: ['AI'],
  security: SESSION_SECURITY,
  method: 'post',
  path: '/receipt',
  summary: 'Read a receipt photo and return a transaction draft to confirm',
  description:
    'Nothing is saved. Needs Workers AI (503 otherwise) and counts as one AI request (429 when the daily allowance is used up).',
  middleware: [uploadLimit(MAX_IMAGE_BYTES)] as const,
  request: { body: formBody(ReceiptBodySchema) },
  responses: mediaResponses,
});

export const aiRoutes = createRouter<AuthedEnv>();
aiRoutes.use('*', requireAuth);
aiRoutes.openapi(parseRoute, parseHandler);
aiRoutes.openapi(voiceRoute, voiceHandler);
aiRoutes.openapi(receiptRoute, receiptHandler);
