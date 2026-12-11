# FinTrack AI: Roadmap

**Goal:** turn FinTrack AI from a single-user Telegram bot into a polished, multi-user **web product**. Telegram stays as an optional, linked channel. This is a final-year university project, built to the standard of a real product.

See also: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) · [CONVENTIONS.md](CONVENTIONS.md)

## Decisions

| Topic | Decision |
|---|---|
| Platform | Web app (React + Vite). No mobile app; the web app is responsive and installable as an app on phones. |
| Hosting | Cloudflare: one Worker serves the API and the web app's static files. Workers AI for AI. |
| Database | Neon Postgres, Prisma ORM 7 (Workers-compatible client + Neon adapter), versioned `prisma migrate` migrations. Fresh database: the old dummy data is dropped, not migrated. |
| Auth | Self-hosted Better Auth: email + password (verified), Google sign-in, password reset. |
| Tenancy | Every row is scoped by `userId`. |
| Money | Integer paisa. Account balance = opening balance + Σ transactions (derived, not stored). |
| Transfers | One transaction with `fromAccountId` and `toAccountId`. |
| Telegram | Optional. The user links it with a one-time code (`t.me/<bot>?start=<code>`), and can use web, Telegram, or both. |
| UI | Minimal and professional. Token-based theming. Users pick mode, accent and corner presets. |
| Scope | All features, including group splitting (with invite links) and Kameti. |

## Phases

### Phase 0: Cleanup
- [ ] Delete `frontend/`, `mobile/`, `src/db/client.ts`, `src/db/mockStore.ts`
- [ ] Remove unused deps: `node-fetch`, `dotenv`, `ws`, `@types/ws`, `mongodb`, `@prisma/extension-accelerate`; align Prisma packages on v7 stable
- [ ] Restructure into `backend/`, `frontend/` (new) and `shared/` (npm workspaces). Move the Worker into `backend/` with the layered layout (routes, middlewares, controllers, services, models) from CONVENTIONS.md
- [ ] Upgrade wrangler (3 to 4). Check that the new majors (TypeScript 7, Hono 5) work with the tooling, or pin to the previous major.
- [ ] Add ESLint, Prettier, Husky + lint-staged, `.dev.vars.example`
- [ ] Remove the misleading `MongoDB*` names. Rewrite the README.

### Phase 1: Backend foundation
- [ ] Rewrite `schema.prisma` and create the first migration (replacing the startup `ensureSchema()`): Better Auth tables, `user_settings`, finance tables with `userId`, paisa amounts, `timestamptz`, foreign keys and indexes
- [ ] Group tables: `groups`, `group_members`, `group_invites`, `group_expenses`, `expense_shares`, `settlements`
- [ ] Kameti, recurring bills, `telegram_links`, `telegram_link_codes`, `conversation_state`, `audit_log`
- [ ] Better Auth in the Worker: email (verification and reset emails), Google, session middleware, rate limiting
- [ ] Replace every hand-written SQL repository with Prisma `models/`; delete `neonClient.ts` and `ensureSchema()` (no raw SQL anywhere)
- [ ] REST API (routes → controllers → services → models) with zod validation and the standard error shape. Remove `/api/backup` and the open SMS/email webhooks.
- [ ] Services: balances derived from the ledger, transactional multi-row writes, timezone-correct month and week ranges
- [ ] `/api/ai/parse`: the existing parser returns a preview; saving is a separate step
- [ ] Telegram bot becomes multi-user (chat → linked user); the whitelist is replaced by linking
- [ ] Tests: money math, tenant isolation (user A can't read user B), parser fallback

### Phase 2: App shell and core
- [ ] Theme tokens, appearance presets, no-flash theme script
- [ ] Auth screens: sign in, sign up, verify email, forgot and reset password
- [ ] Onboarding wizard: currency/timezone → accounts and opening balances → optional budget or goal
- [ ] App shell: sidebar, mobile tab bar, ⌘K command palette, user menu
- [ ] Dashboard, Transactions (table, filters, edit, delete with undo), Accounts (and transfers)

### Phase 3: Hero features
- [ ] AI quick add: text (English / Roman Urdu), voice, receipt photo → preview → confirm
- [ ] Budgets, Goals, Recurring bills, People (lend/borrow ledger, settle, Raast QR)
- [ ] CSV and bank-statement import, export

### Phase 4: Differentiators
- [ ] Groups and bill splitting: invite links, shares, settle up, simplified debts
- [ ] Kameti: members, payout order, monthly paid tracking
- [ ] Insights: AI chat over your data, health score, runway, cash-flow forecast
- [ ] Settings: profile, appearance, categories, **Connect Telegram**, notifications, export data, delete account
- [ ] Email digests through the Cloudflare cron

### Phase 5: Launch
- [ ] Marketing site: real screenshots, demo clips, scroll animations, features, perks, FAQ
- [ ] **Demo mode**: a one-click sandbox with realistic sample data
- [ ] Installable app (manifest and icons), SEO, Open Graph images, privacy and terms pages
- [ ] Custom domain, Playwright e2e tests, monitoring, docs for the project report

## Needed from you (by the end of Phase 1)
- [ ] Cloudflare account (`npx wrangler login`)
- [ ] Neon project with a `dev` branch and a `main` (production) branch
- [ ] New Telegram bot from @BotFather
- [ ] Google OAuth client (Google Cloud Console)
- [ ] Email sender (Cloudflare Email Service or Resend)
- [ ] Domain (optional)
