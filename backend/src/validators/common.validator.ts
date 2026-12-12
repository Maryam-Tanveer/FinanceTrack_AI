import { z } from '@hono/zod-openapi';

export const IdParamSchema = z.object({
  id: z
    .uuid()
    .openapi({ param: { name: 'id', in: 'path' }, example: '01a266a6-389b-730f-a96e-009911343c06' }),
});

/** Positive amount in minor units (paisa): Rs 1,250.50 → 125050. */
export const AmountSchema = z
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER)
  .openapi({ description: 'Amount in minor units (paisa). Rs 1,250.50 is 125050.', example: 125050 });

/** Signed amount in minor units, e.g. an opening balance that may be negative (credit card). */
export const SignedAmountSchema = z
  .int()
  .min(Number.MIN_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER)
  .openapi({ description: 'Signed amount in minor units (paisa).', example: 500000 });

export const CurrencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/, 'Use a 3-letter ISO currency code, e.g. PKR.')
  .openapi({ example: 'PKR' });

export const DateTimeSchema = z.iso
  .datetime({ offset: true })
  .openapi({ example: '2026-12-11T14:30:00.000Z' });

/** A calendar date without time, e.g. a goal's target date. */
export const DateOnlySchema = z.iso.date().openapi({ example: '2027-06-30' });

/** Query flags arrive as strings: "true" / "false". */
export const BooleanQuerySchema = z
  .enum(['true', 'false'])
  .optional()
  .transform((value) => value === 'true')
  .openapi({ type: 'string', enum: ['true', 'false'] });

export const ErrorResponseSchema = z
  .object({
    error: z.object({
      code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
      message: z.string(),
      details: z.object({ issues: z.array(z.object({ path: z.string(), message: z.string() })) }).optional(),
    }),
  })
  .openapi('Error');

const errorResponse = (description: string) => ({
  content: { 'application/json': { schema: ErrorResponseSchema } },
  description,
});

export const ERROR_RESPONSES = {
  400: errorResponse('Invalid request'),
  401: errorResponse('Not signed in'),
  403: errorResponse('Not allowed for your role'),
  404: errorResponse('Not found'),
  409: errorResponse('Conflict with existing data'),
  413: errorResponse('The upload is too large'),
  422: errorResponse('The upload could not be read'),
  429: errorResponse("Today's AI allowance is used up"),
  502: errorResponse('An outside service failed'),
  503: errorResponse('A required service is unavailable or not configured'),
} as const;

export const jsonBody = <T extends z.ZodType>(schema: T) => ({
  content: { 'application/json': { schema } },
  required: true,
});

export const formBody = <T extends z.ZodType>(schema: T) => ({
  content: { 'multipart/form-data': { schema } },
  required: true,
});

export const jsonResponse = <T extends z.ZodType>(schema: T, description: string) => ({
  content: { 'application/json': { schema } },
  description,
});
