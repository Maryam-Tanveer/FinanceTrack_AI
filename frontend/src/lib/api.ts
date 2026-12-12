import createClient, { type Middleware } from 'openapi-fetch';
import { ApiError } from './api-error';
import type { paths } from './api-schema';
import { API_ORIGIN } from './env';

/** Turns every non-2xx response into a thrown ApiError, so queries and mutations see one error type. */
const throwOnError: Middleware = {
  async onResponse({ response }) {
    if (response.ok) return undefined;
    const body: unknown = await response
      .clone()
      .json()
      .catch(() => undefined);
    throw new ApiError(response.status, body as ConstructorParameters<typeof ApiError>[1]);
  },
};

/** Typed client generated from the backend's OpenAPI spec (`npm run api:generate`). */
export const api = createClient<paths>({ baseUrl: `${API_ORIGIN}/api`, credentials: 'include' });
api.use(throwOnError);

/**
 * Unwraps an openapi-fetch result. Errors were already thrown by the middleware,
 * so a missing body here only happens for 204 responses.
 */
export const unwrap = async <T>(request: Promise<{ data?: T }>): Promise<T> => {
  const { data } = await request;
  return data as T;
};
