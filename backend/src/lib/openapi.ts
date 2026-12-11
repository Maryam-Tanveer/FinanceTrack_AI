import { OpenAPIHono } from '@hono/zod-openapi';
import type { Env } from 'hono';
import { ValidationError } from '../errors/app.error';

/**
 * Router factory for documented endpoints. Invalid input is turned into the standard
 * `VALIDATION_ERROR` response, with one issue per invalid field.
 */
export const createRouter = <E extends Env>() =>
  new OpenAPIHono<E>({
    defaultHook: (result) => {
      if (!result.success) {
        throw new ValidationError(
          'The request is invalid.',
          result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
        );
      }
    },
  });

/** Security requirement shared by every endpoint that needs a signed-in user. */
export const SESSION_SECURITY = [{ sessionCookie: [] }];
