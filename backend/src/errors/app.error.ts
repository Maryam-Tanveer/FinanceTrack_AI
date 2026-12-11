import type { ContentfulStatusCode } from 'hono/utils/http-status';

/**
 * Base class for every expected error. `error.middleware.ts` turns it into
 * `{ error: { code, message } }` with the right HTTP status.
 */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: ContentfulStatusCode = 500,
    /** Extra, client-safe information (e.g. which fields are invalid). */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export interface FieldIssue {
  path: string;
  message: string;
}

export class ValidationError extends AppError {
  constructor(message = 'The request is invalid.', issues?: FieldIssue[]) {
    super('VALIDATION_ERROR', message, 400, issues ? { issues } : undefined);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super('CONFLICT', message, 409);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'You need to sign in.') {
    super('UNAUTHORIZED', message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have access to this resource.') {
    super('FORBIDDEN', message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super('NOT_FOUND', `${resource} not found.`, 404);
  }
}

export class ExternalServiceError extends AppError {
  constructor(service: string, message: string) {
    super(`${service.toUpperCase().replace(/-/g, '_')}_FAILED`, message, 502);
  }
}

export class DatabaseUnavailableError extends AppError {
  constructor(cause?: unknown) {
    super('DATABASE_UNAVAILABLE', 'The database is temporarily unavailable. Please try again.', 503);
    this.cause = cause;
  }
}
