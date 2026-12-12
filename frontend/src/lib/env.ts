/**
 * Where the backend lives. Empty means "same origin": the dev server (and a production rewrite)
 * forwards `/api` to the backend, which keeps the session cookie first-party. See .env.example.
 */
export const API_ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

/** Absolute origin for the auth client, which needs a full URL. */
export const authBaseUrl = (): string => API_ORIGIN || window.location.origin;
