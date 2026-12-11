import { ExternalServiceError } from '../errors/app.error';

/**
 * The single AI interface used by the backend.
 * - On Cloudflare Workers, the native `AI` binding already matches this shape.
 * - Anywhere else (Node, Vercel), `createWorkersAiRestClient` implements it over the
 *   Cloudflare REST API. Both use the same models and the same free daily quota.
 */
export interface AiRunner {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
}

export interface WorkersAiRestOptions {
  accountId: string;
  apiToken: string;
  fetchImpl?: typeof fetch;
}

interface CloudflareApiResponse {
  success: boolean;
  result?: unknown;
  errors?: { code: number; message: string }[];
}

const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4';

export const createWorkersAiRestClient = ({
  accountId,
  apiToken,
  fetchImpl = fetch,
}: WorkersAiRestOptions): AiRunner => ({
  async run(model, inputs) {
    const response = await fetchImpl(`${CLOUDFLARE_API_BASE}/accounts/${accountId}/ai/run/${model}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(inputs),
    });

    const body = (await response.json()) as CloudflareApiResponse;
    if (!response.ok || !body.success) {
      const reason = body.errors?.map((e) => e.message).join('; ') || `HTTP ${response.status}`;
      throw new ExternalServiceError('workers-ai', `Workers AI request failed: ${reason}`);
    }
    return body.result;
  },
});

export interface AiSource {
  AI?: AiRunner;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_AI_API_TOKEN?: string;
}

/** Prefer the native binding; fall back to the REST client when credentials are configured. */
export const resolveAiRunner = (source: AiSource): AiRunner | undefined => {
  if (source.AI) return source.AI;
  if (source.CLOUDFLARE_ACCOUNT_ID && source.CLOUDFLARE_AI_API_TOKEN) {
    return createWorkersAiRestClient({
      accountId: source.CLOUDFLARE_ACCOUNT_ID,
      apiToken: source.CLOUDFLARE_AI_API_TOKEN,
    });
  }
  return undefined;
};
