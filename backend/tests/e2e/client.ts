/** A tiny API client for end-to-end tests: JSON in and out, and the session cookie kept per user. */

export const BASE_URL = process.env.E2E_BASE_URL?.replace(/\/$/, '');
/** Origin the auth endpoints expect (must be in the server's FRONTEND_URL). */
const ORIGIN = process.env.E2E_ORIGIN ?? 'http://localhost:5173';
export const TEST_PASSWORD = 'correct-horse-42';

export interface ApiResponse {
  status: number;
  body: unknown;
}

export interface ApiClient {
  request(method: string, path: string, body?: unknown): Promise<ApiResponse>;
}

const RETRIES = 2;

const createClient = (): ApiClient => {
  let cookie = '';
  const request = async (method: string, path: string, body?: unknown, attempt = 0): Promise<ApiResponse> => {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Origin: ORIGIN,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // These tests run on Node, whose Headers has getSetCookie (the project's types are Workers').
    const setCookies = (response.headers as unknown as { getSetCookie(): string[] }).getSetCookie();
    if (setCookies.length) cookie = setCookies.map((value) => value.split(';')[0]).join('; ');
    const text = await response.text();
    const parsed: unknown = text ? JSON.parse(text) : null;
    // A database that is briefly unreachable (Neon cold start) is retried, not reported as a failure.
    const unavailable = response.status === 503 && text.includes('DATABASE_UNAVAILABLE');
    if (unavailable && attempt < RETRIES) {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      return request(method, path, body, attempt + 1);
    }
    return { status: response.status, body: parsed };
  };
  return { request: (method, path, body) => request(method, path, body) };
};

export const anonymous = (): ApiClient => createClient();

/** Signs up a brand-new user and returns a client that is signed in as them. */
export const signUp = async (name: string): Promise<ApiClient> => {
  const client = createClient();
  const email = `${name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const response = await client.request('POST', '/auth/sign-up/email', {
    name,
    email,
    password: TEST_PASSWORD,
  });
  if (response.status !== 200)
    throw new Error(`Sign-up failed: ${response.status} ${JSON.stringify(response.body)}`);
  return client;
};
