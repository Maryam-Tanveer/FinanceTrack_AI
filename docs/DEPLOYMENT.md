# Deployment

`backend/` and `frontend/` are deployed **separately**. The backend is written to run on either **Cloudflare Workers** or **Node.js (Vercel)**, so the host can be chosen, or changed later, without code changes. AI always uses **Cloudflare Workers AI** on the free tier.

## How the backend stays portable

| Concern | Cloudflare Workers | Node / Vercel |
|---|---|---|
| Entry point | `src/index.ts` (`fetch` + `scheduled`) | `src/server.ts` locally; a Vercel function entry (added at deploy time) |
| Env vars | wrangler vars and secrets | `process.env` → `createNodeBindings()` in `config/env.config.ts` |
| Workers AI | Native `AI` binding (`wrangler.toml`) | REST API: `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_AI_API_TOKEN` (`lib/ai.ts`) |
| Database | Prisma + Neon adapter, `workerd` client build | Prisma + Neon adapter, `nodejs` client build |
| Scheduled jobs | Cron trigger in `wrangler.toml` (every 15 minutes) | Vercel Cron or any pinger calling `GET /api/jobs/run` with `Authorization: Bearer $CRON_SECRET` |

App code only ever uses the `AiRunner` interface and `c.env`. Platform details exist only in the entry files and `lib/ai.ts`.

**Prisma client builds:** Prisma 7 compiles its client for one runtime, so the schema generates two builds: `src/generated/prisma/node` and `src/generated/prisma/workerd`. Code always imports `#prisma`, and the `imports` field in `backend/package.json` maps it to the `workerd` build when Cloudflare's bundler builds it and to the Node build everywhere else. `npm install` regenerates both (`postinstall`).

**Environment:** set `ENVIRONMENT=development` locally. In production, sign-in requires a verified email.

## Choosing the backend host

| | Cloudflare Workers (Free) | Cloudflare Workers (Paid, $5/mo) | Vercel (Hobby, free) |
|---|---|---|---|
| CPU time per request | ~10 ms. **Better Auth password hashing can exceed this.** | 30 s default | Generous (Node functions) |
| Workers AI | Binding | Binding | REST API (same free quota) |
| Cold starts | Near zero | Near zero | Small |

**Current recommendation:** develop against both, and decide before the first public deploy, once Better Auth is in place and its sign-in can be tested on the Workers free plan. If sign-in hits the CPU limit, deploy the backend to Vercel.

**Client IP for rate limits.** Sign-in and sign-up are rate-limited per client IP, read from `cf-connecting-ip` on Workers and `x-real-ip` on Node. Cloudflare and Vercel set these themselves. If the Node build ever runs behind another proxy, that proxy must set `x-real-ip` and overwrite any value the client sent.

## Workers AI over REST (Node / Vercel)
1. In the Cloudflare dashboard, copy your **Account ID**.
2. Create an API token under **My Profile → API Tokens** with the permission **Workers AI: Read**.
3. Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_API_TOKEN` in `.env` (local) or in the Vercel project settings.

The free daily Workers AI allowance is shared between the binding and the REST API.

### Models used
| Feature | Model | Where it is set |
|---|---|---|
| Reading typed messages | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | `backend/src/utils/ai-parse.util.ts` |
| Voice notes (speech to text) | `@cf/openai/whisper-large-v3-turbo` | `backend/src/utils/ai-media.util.ts` |
| Receipt photos | `@cf/meta/llama-4-scout-17b-16e-instruct` (vision) | `backend/src/utils/ai-media.util.ts` |

All three were tested live through the binding. Without AI, typed messages still work (rules parser), and the web app hides the voice and photo buttons (`ai: false` in `GET /api/config`).

**Upload sizes.** The API accepts voice notes up to 10 MB and photos up to 5 MB. Vercel functions cap request bodies at about 4.5 MB, which is still enough: the web app shrinks photos to 1600 px JPEG (usually under 500 KB) and stops recording after one minute (about 0.5 MB). Telegram voice notes and photos are downloaded by the server, so this limit does not apply to them.

## Telegram bot (optional)
1. In Telegram, open **@BotFather**, send `/newbot` and follow the steps. Copy the token.
2. Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` (without `@`) and `TELEGRAM_WEBHOOK_SECRET` (`openssl rand -hex 32`) on the backend host.
3. Deploy, then run `npm run telegram:webhook` once from `backend/` with the same values in `.env`. It points Telegram at `<BETTER_AUTH_URL>/api/telegram/webhook` and sets the bot's command menu.

Users connect from **Settings → Telegram** in the web app: it opens `t.me/<bot>?start=<code>`, and the one-time code (valid 10 minutes, stored only as a hash) links that Telegram account. Until the three variables are set, the bot is hidden in the app and the webhook answers 404.

To test the bot locally, expose the dev server over https (for example `cloudflared tunnel --url http://localhost:8787`) and run the script with `TELEGRAM_WEBHOOK_URL=<tunnel>/api/telegram/webhook`.

## Commands (run inside `backend/`)

| Task | Command |
|---|---|
| Local dev on the Workers runtime | `npm run dev` |
| Local dev on Node | `npm run dev:node` |
| Deploy to Cloudflare | `npm run deploy:cloudflare` |
| Set a Cloudflare secret | `npx wrangler secret put <NAME>` |
| Apply DB migrations (production) | `npm run prisma:deploy` |
| Register the Telegram webhook | `npm run telegram:webhook` |

The Vercel setup (function entry, `vercel.json`, cron) is added when we first deploy there.

## Frontend
The frontend is a static Vite build (`npm run build` → `frontend/dist`). It deploys to Cloudflare Pages or Vercel; the SPA fallback that makes deep links like `/transactions` work is already in the repo (`public/_redirects` for Cloudflare, `vercel.json` for Vercel).

### Where the API lives: keep the session cookie first-party
Sign-in uses an HTTP-only session cookie set by the backend. Browsers increasingly block cookies between unrelated sites, so **the web app and the API must be on the same site**. Two setups work:

**A. Rewrite `/api` on the frontend host (recommended; works on free domains).** Leave `VITE_API_URL` empty, so the app calls `/api/...` on its own origin, and let the host forward those requests to the backend:
- **Vercel:** add this rule in front of the existing one in `frontend/vercel.json`:
  `{ "source": "/api/:path*", "destination": "https://<your-backend>/api/:path*" }`
- **Cloudflare:** put the app and the API behind one hostname with a Workers route for `/api/*`, or use a custom domain as in setup B.

On the backend, set `BETTER_AUTH_URL` to the **web app's** origin (cookies and the Google callback then live there) and `FRONTEND_URL` to the same origin. Register `<web app origin>/api/auth/callback/google` as the Google redirect URI.

**B. One domain, two subdomains.** For example `app.yourdomain.com` (web) and `api.yourdomain.com` (backend). Set `VITE_API_URL=https://api.yourdomain.com` at build time, `FRONTEND_URL=https://app.yourdomain.com` and `BETTER_AUTH_URL=https://api.yourdomain.com` on the backend. Both are the same site, so the cookie is accepted.

Do **not** pair `*.pages.dev` with `*.workers.dev` (or `*.vercel.app` with another `*.vercel.app`): each is its own site, so sign-in appears to work and then the session cookie is dropped.

### Local development
`cd frontend && npm run dev` serves the app on http://localhost:5173 and forwards `/api` to `DEV_API_PROXY_TARGET` (default http://localhost:8787, the backend's `npm run dev`). This is setup A, so local behavior matches production.

### Environment variables
See `frontend/.env.example`. Only `VITE_*` variables reach the browser, and all of them are public.
