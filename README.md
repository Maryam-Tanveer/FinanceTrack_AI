# FinTrack AI

**AI-powered personal finance for Pakistan.** Track spending across JazzCash, EasyPaisa, banks and cash. Log expenses by typing in English or Roman Urdu, by voice note or with a receipt photo. Split bills with friends, run your kameti, and get insights into where your money goes, on the web or through Telegram.

> 🚧 FinTrack AI is being rebuilt from a single-user Telegram bot into a multi-user web product. See the [roadmap](docs/ROADMAP.md).

## Repository

```
backend/   REST API, auth, Telegram bot, AI services   (Hono · Prisma · Neon · Cloudflare Workers AI)
frontend/  Web app                                     (React · Vite · Tailwind CSS)
docs/      Roadmap, design system, conventions, deployment
```

`backend/` and `frontend/` are independent projects: each has its own dependencies and is deployed on its own. They communicate only over the HTTP API.

## Getting started (backend)

Requirements: Node.js 22+, a [Neon](https://neon.tech) database, and a Cloudflare account for Workers AI.

```bash
cd backend
npm install
cp .env.example .env             # fill in your values (each variable explains where to get it)
npm run dev                      # Cloudflare Workers runtime, http://localhost:8787
# or
npm run dev:node                 # Node.js runtime
```

Check it's running: `GET http://localhost:8787/api/health`.

## Getting started (web app)

```bash
cd frontend
npm install
cp .env.example .env             # the defaults work locally
npm run dev                      # http://localhost:5173, with /api forwarded to the backend
```

See [frontend/README.md](frontend/README.md) for its scripts.

| Script | What it does |
|---|---|
| `npm run typecheck` | TypeScript check |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests against a running server: `E2E_BASE_URL=http://localhost:8787/api npm run test:e2e` |
| `npm run telegram:webhook` | Register the Telegram bot's webhook (see docs/DEPLOYMENT.md) |
| `npm run prisma:migrate` | Create and apply a DB migration (development) |

## Documentation
- [Roadmap](docs/ROADMAP.md): decisions and progress
- [Design system](docs/DESIGN_SYSTEM.md): tokens, theming, UI principles
- [Conventions](docs/CONVENTIONS.md): structure and code rules
- [Deployment](docs/DEPLOYMENT.md): Cloudflare Workers or Vercel

## Tech stack
Hono · Better Auth · Prisma ORM · Neon Postgres · Cloudflare Workers AI (Llama, Whisper, vision) · React · Vite · Tailwind CSS · shadcn/ui · TanStack Router & Query

## License
MIT © Maryam Tanveer
