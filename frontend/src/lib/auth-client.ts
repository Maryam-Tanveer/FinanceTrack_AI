import { createAuthClient } from 'better-auth/react';
import { authBaseUrl } from './env';

/** Better Auth client for the backend's `/api/auth/*` endpoints. */
export const authClient = createAuthClient({
  baseURL: authBaseUrl(),
  basePath: '/api/auth',
  fetchOptions: { credentials: 'include' },
});
