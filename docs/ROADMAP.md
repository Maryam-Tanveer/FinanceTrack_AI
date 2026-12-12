# FinTrack AI: Roadmap

**Goal:** turn FinTrack AI from a single-user Telegram bot into a polished, multi-user **web product**. Telegram stays as an optional, linked channel. This is a final-year university project, built to the standard of a real product.

See also: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) · [CONVENTIONS.md](CONVENTIONS.md)

## Decisions

| Topic | Decision |
|---|---|
| Platform | Web app (React + Vite). No mobile app; the web app is responsive and installable as an app on phones. |
| Hosting | Backend and frontend deploy **separately**. Backend: Cloudflare Workers or Vercel (Node), chosen at deploy time; the Workers free plan's ~10 ms CPU limit may be too low for Better Auth password hashing. Frontend: Cloudflare or Vercel static hosting. AI is always Cloudflare Workers AI (free tier), via the binding or the REST API. |
| Database | Neon Postgres, Prisma ORM 7 (Workers-compatible client + Neon adapter), versioned `prisma migrate` migrations. Fresh database: the old dummy data is dropped, not migrated. |
| Auth | Self-hosted Better Auth: email + password (verified), Google sign-in, password reset. |
| Tenancy | Every row is scoped by `userId`. |
| Money | Integer paisa. Account balance = opening balance + Σ transactions (derived, not stored). |
| Transfers | One transaction with `fromAccountId` and `toAccountId`. |
| Telegram | Optional. The user links it with a one-time code (`t.me/<bot>?start=<code>`), and can use web, Telegram, or both. |
| UI | Minimal and professional. Token-based theming. Users pick mode, accent and corner presets. |
| Scope | All features, including group splitting (with invite links) and Kameti. |

## Phases

### Phase 0: Cleanup ✅
- [x] Delete `frontend/`, `mobile/`, `src/db/client.ts`
- [x] Remove unused deps (`node-fetch`, `dotenv`, `ws`, `mongodb`, `@prisma/extension-accelerate`); Prisma packages aligned on 7.10.1 with a Prisma 7 config
- [x] Restructure into independent `backend/` and `frontend/` projects (no shared code; ESLint blocks cross-imports). New layered core in `backend/src`; old code isolated in `backend/src/legacy/`
- [x] Portable backend: same app on Cloudflare Workers (`src/index.ts`) and Node (`src/server.ts`); Workers AI via the binding or the REST API (`lib/ai.ts`)
- [x] wrangler 4, TypeScript 6.0 (7 waits for typescript-eslint support), Hono stays on 4.x until Phase 1
- [x] ESLint (blocks raw SQL, cross-imports and Prisma use outside `models/`), Prettier, Husky + lint-staged, `.dev.vars.example`
- [x] README rewritten; DEPLOYMENT.md added
- Done in Phase 1: `mockStore.ts` and the `MongoDB*` names were deleted with the legacy code

### Phase 1: Backend foundation (done)
- [x] Rewrite `schema.prisma` and create the first migration (replacing the startup `ensureSchema()`): Better Auth tables, `user_settings`, finance tables with `userId`, paisa amounts, `timestamptz`, foreign keys and indexes
- [x] Group tables: `groups`, `group_members`, `group_invites`, `group_expenses`, `expense_shares`, `settlements`
- [x] Kameti (shared between users), recurring bills, `telegram_links`, `telegram_link_codes`, `conversation_state`, `audit_log`
- [x] Better Auth: email + password, session middleware (`requireAuth`), database-backed rate limiting, CORS for the web app, new-user setup (settings + 21 default categories), `GET /api/me`. Verified on Workers and Node
- [x] Email delivery: Gmail SMTP with Nodemailer (works on Workers and Node, sent in the background), HTML + text emails for verification and password reset. Logged instead when SMTP isn't set
- [x] Google sign-in configured (account linking, account picker); `.env.example` explains every variable and where to get it. Needs real OAuth credentials to try end to end
- [x] Every hand-written SQL repository replaced by Prisma `models/`; `src/legacy/` (with `neonClient.ts`, `ensureSchema()`, `mockStore.ts`) deleted, and its env vars (`TELEGRAM_CHAT_ID`, `TELEGRAM_ALLOWED_USER_IDS`, `TELEGRAM_GROUP_BOT_TOKEN`, `TELEGRAM_SECRET_TOKEN`, `DASHBOARD_PASSCODE`, `GROQ_API_KEY`) removed. No raw SQL anywhere
- [x] Groq voice fallback dropped with the legacy code; voice (Phase 3) uses Workers AI Whisper only
- [x] Vitest test setup (`npm test`)
- [x] Useful cases from the old `scripts/test-services.ts` ported to Vitest (phone numbers, hazar/lac, merchants, compound sentences). This found and fixed a bug: "Market 3200" was read as the date March 32
- [x] Legacy routes unmounted (they targeted the old schema; this also closed the open `/api/backup` and webhooks)
- [x] REST API for accounts, categories and transactions (routes → controllers → services → models), zod validation, standard error shape, OpenAPI spec at `/api/openapi.json` and docs at `/api/docs`. Verified on Workers and Node
- [x] People API (lend/borrow balances per currency, debt totals, aliases for the AI)
- [x] REST API for budgets (monthly progress, alert threshold), savings goals (atomic contributions, achieved state, monthly amount needed), recurring bills (status, monthly cost, pay = expense + next due date in one DB transaction) and reminders
- [x] Balances derived from the ledger (opening balance + transactions; transfers are one row), soft delete with restore
- [x] Stats: `/api/stats/summary` (day/week/month/year in the user's timezone, previous-period comparison, category shares) and `/api/stats/trend` (buckets for charts)
- [x] `/api/ai/parse`: English / Roman Urdu text → drafts to confirm (nothing saved). Workers AI (`llama-3.3-70b`) with the user's own accounts, categories and people; rules parser as fallback (amounts like 1.5k / 2 lakh, aaj/kal/parson, weekdays, Pakistani merchants). Verified live in Phase 3 (see below)
- [x] Per-user daily AI quota (`AI_DAILY_LIMIT`, default 50, the user's local day, atomic counter in `ai_usage`). Past it, messages are still read by the rules parser and the response says `aiLimitReached`
- [x] Telegram bot is multi-user: one-time link codes from the web app (hashed, 10 min), webhook checked with a secret, text → drafts → Save/Cancel buttons (nothing saved until Save), new people created on save, `/balance` `/summary` `/recent` `/undo` `/unlink`, private chats only. Verified end to end on Workers and Node against a fake Telegram API; needs a real bot token to try live. Voice notes and receipt photos were added in Phase 3
- [x] Tests: money math and parser fallback (Vitest), plus an end-to-end tenant isolation suite (`npm run test:e2e`). It probes every `/{id}` endpoint from the OpenAPI spec with another user's ids (404), checks lists and stats for leaks, cross-user references (accounts, categories, people in transactions, budgets and bills) and that every endpoint needs a session. Passes on Workers and Node

### Phase 2: App shell and core
- [x] Frontend project: React 19, Vite 8, Tailwind v4, TanStack Router (file routes) and Query, typed API client generated from the backend's OpenAPI spec (`openapi.json` → `npm run api:generate`), ESLint rules that block raw colors, cross-imports and direct Recharts use
- [x] Theme tokens in `styles/theme.css` (OKLCH, brand = two numbers), accent and corner presets, light/dark/system, no-flash script in `index.html`. A unit test checks WCAG AA contrast for every preset in both modes
- [x] Auth screens: sign in, sign up, verify email, forgot and reset password, Google button (shown only when the server has Google credentials, via `GET /api/config`)
- [x] Onboarding wizard: currency/timezone → accounts and opening balances → optional savings goal (`PATCH /api/me/settings` stores preferences and completion). Safe to retry: accounts already saved are skipped
- [x] App shell: collapsible sidebar (remembered), mobile tab bar with a central Add button, ⌘K / Ctrl+K command palette (navigate, add, theme, sign out), user menu
- [x] Chart components on Recharts in `components/charts/` (sized to their container, token colors, tooltip, legend, screen-reader table, reduced motion). Categorical colors are a fixed, color-blind-validated set
- [x] Dashboard: week/month/year totals with change against the previous period, cash-flow chart, spending by category, recent transactions, accounts. Every card has loading, empty and error states
- [x] Transactions: filters kept in the URL (date range, type, account, category, note search), table on desktop and list on phones, cursor paging, add/edit in a dialog (bottom sheet on phones), delete with Undo
- [x] Accounts: balances and totals, add, edit, archive/restore, delete (only when unused), transfers between accounts

### Phase 3: Hero features
- [x] AI quick add: text (English / Roman Urdu), voice, receipt photo → preview → confirm
  - Backend: `POST /api/ai/voice` (Whisper) and `POST /api/ai/receipt` (Llama 4 Scout vision) turn an upload into a sentence, then reuse the text parser. Each upload counts as one AI request; multipart with type and size limits; clear errors for no AI (503), limit reached (429), unreadable file (422) and AI failure (502)
  - Fixed while testing live: Workers AI JSON mode made the 70B model return empty lists and junk values, so the parser now asks for plain JSON and validates it. Tested with English, Roman Urdu, lending, debts collected and transfers
  - Web: Quick add opens from the top bar, the phone tab bar and ⌘K. Type, record a voice note (up to a minute) or pick a receipt photo (shrunk in the browser); every draft can be edited (type, amount, account, category or person, date, note) before saving. People named in the message are added on save. The form is one click away
  - Telegram: voice notes and receipt photos work in the bot too, with the same preview and Save buttons
  - Checked in a real browser with live AI (typing, receipt photo, voice through a fake microphone, phone layout, dark mode), plus the Phase 2 flow and the isolation suite
- [x] Budgets, Goals and Bills screens
  - Budgets: monthly limit per expense category, a month switcher kept in the URL, total spent against all budgets, riskiest first, warning at a chosen percentage and "over budget" in words. Spending refreshes after any transaction change
  - Goals: progress cards with a plan ("Save Rs 40,000 a month to reach it by Jun 2027"), add or take out money, reached goals marked, archive and delete
  - Bills: monthly cost, due-soon and overdue counts, "Due in 3 days" / "2 days overdue", one-step Pay (logs the expense in the bill's category and moves the due date), pause and resume, delete (logged payments are kept). The dashboard shows upcoming bills
  - Automatic logging and reminders run in the scheduled job (Phase 4)
- [x] People: lend/borrow ledger, settle up, payment requests
  - List with what is owed each way, open balances first; each person has a page with the balance in words ("Ali owes you Rs 5,000"), Lent / Borrowed / Settle up buttons and the full history. Entries are edited from there or from Transactions, which now name the person ("Lent to Ali")
  - Request: a ready reminder message with the user's Raast ID (mobile number or IBAN, saved in settings as `raastId`), to copy or send on WhatsApp (opens the person's chat when their phone is known)
  - Archive needs a settled balance, so no debt is hidden; delete only works for someone with no entries
  - **Raast QR is postponed.** The State Bank's Raast QR layout (the EMVCo merchant fields it uses) is not published in a form we could verify, and a wrong code would send money nowhere or fail at the bank app. Sharing the Raast ID as text works with every bank app today. The QR comes back once the official spec is confirmed
- [x] CSV import and export
  - Export: `GET /api/transactions/export` returns the transactions matching the list filters as CSV (date and time in the user's timezone, names instead of ids, plain decimal amounts). UTF-8 with a byte order mark so Excel shows Urdu correctly; text that a spreadsheet would run as a formula is defused. Up to 20,000 rows per file. On the web it is under the Transactions menu and exports what the filters show
  - Import: a review page at `/import`. The CSV is read in the browser (commas, semicolons or tabs, quoted cells, account details above the header). Columns are matched from the headings: one signed amount, debit and credit, or amount and type (our own export re-imports this way). Dates in day-first, month-first, ISO or month-name formats; amounts like "Rs 1,250.50", "(500)" and "500 DR"
  - `POST /api/transactions/import` first runs as a dry run: it suggests a category from each description (the same keywords as Quick add) and flags rows the account already has (same type, amount and day). Those come unticked. The real run saves the ticked rows into one account in batches of 1,000, each all or nothing, with source `IMPORT`
  - Lines that can't be read (bad dates, no amount, transfers in our export) are listed with the reason and left out. Excel files can be saved as CSV first

### Phase 4: Differentiators ✅
- [x] Groups and bill splitting: invite links, shares, settle up, simplified debts
  - `/groups` lists every group with what the user gets back or owes in it. A group page has Activity (expenses and payments), Balances ("who pays whom", each with Record) and Members
  - Expenses split equally, by exact amounts, by percentages (stored in hundredths, so 33.33% is exact) or by shares. Shares always add up to the expense to the paisa: leftover paisa go to the largest remainders. What was typed is stored with each share, so an edit reopens the split as entered. The form shows what is left to assign as you type
  - Balances are computed from expenses and payments every time, never stored. "Who pays whom" is the fewest payments that settle everyone (greedy: the one owing most pays the one owed most)
  - People can be added by name before they have an account. An invite link (`/join/<code>`, 14 days, can be turned off) lets them sign up, pick their name ("Which one is you?") and keep their history. New users go through onboarding first and land back on the invite
  - Roles: the owner (one), admins and members. Owners and admins rename the group, archive it and remove people; only the owner changes roles and deletes the group, and only once everyone is settled. Whoever added an expense or payment, or a manager, can change it. Nobody can leave or be removed while they owe or are owed money
  - Members see each other's names only, never user ids or emails. An outsider gets 404 for everything in a group, checked by the isolation e2e suite, and `tests/e2e/groups.e2e.ts` covers invites, permissions, balances and settling up
  - When an owner deletes their account, each group goes to an admin (or the longest-standing member with an account); their place stays as a name, so the history still adds up. A group with nobody else who has an account is deleted with them
- [x] Kameti: members, payout order, monthly paid tracking
  - `/kametis`: start one (amount per round, weekly or monthly, first due date). One round per person, so everyone takes the pot (amount × people) once; monthly rounds keep the day of the month (31 Jan, 28 Feb, 31 Mar)
  - The organizer adds people by name, sets the payout order (move up and down, or draw lots with the browser's secure random source) and shares an invite link; people pick their name to join. Joining as someone new only works before the kameti starts
  - Per round: a member marks their own payment, which waits for the organizer to confirm; the organizer can record and undo payments and hands over each pot. The kameti finishes with the last payout (which can be undone)
  - Once money has moved, the people, amount and dates are fixed; turns not yet taken can still be swapped. A running kameti has to be cancelled before it can be deleted
  - When the organizer deletes their account, the kameti goes to the next member with an account and their payments stay (`createdById` and `recordedById` became nullable). Outsiders get 404 everywhere (isolation e2e); `tests/e2e/kameti.e2e.ts` covers the rest
- [x] Insights: AI chat over your data, health score, runway, cash-flow forecast
  - `/insights` (`GET /api/insights`): balance, the usual month (average of the last three complete months with activity, or this month for a new user), runway (how many months the balance would last) and a 30-day balance forecast: usual income and day-to-day spending spread evenly, plus each recurring bill on its due date, with a warning if the balance could go below zero
  - Health score out of 100 from five weighted parts: saving (20% of income kept is full marks), safety cushion (six months of spending), budgets kept, bills not overdue, and debt to people against income. Parts that don't apply are left out, and each part says why and what to do. The rules are pure functions in `utils/insight.util.ts`
  - "Ask about your money" (`POST /api/insights/ask`): Workers AI (Llama 3.3 70B) answers from a short summary of the user's own numbers, in English, Urdu or Roman Urdu, with the last few turns as context. It counts toward the daily AI allowance; nothing is stored
- [x] Settings: profile, appearance, categories, **Connect Telegram**, notifications, export data, delete account
  - `/settings` with six sections: Profile (name, sign-in methods, change password, sign out other devices), Preferences (currency, timezone, theme, accent, corners, Raast ID), Categories (add, rename, icon, archive, delete when unused), Telegram (one-time link, waits for Start, disconnect), Notifications (weekly summary and reminder emails, saved as `emailDigest` and `emailReminders`), Data and account
  - Backup: `GET /api/me/export` downloads everything the user stored as one JSON file (amounts in paisa, dates in UTC)
  - Deleting an account uses Better Auth's `delete-user`: the password for password accounts, a sign-in within the last day for Google-only ones. The database cascades from the user row, so nothing is left behind; the isolation e2e suite checks it
- [x] Scheduled job: automatic bills, reminders and the weekly summary
  - One idempotent job (`services/job.service.ts`), every 15 minutes: Cloudflare's cron trigger runs it, and elsewhere a scheduler calls `GET /api/jobs/run` with `Authorization: Bearer $CRON_SECRET` (Vercel Cron sends exactly that)
  - Automatic bills are logged from 08:00 on the due day in the user's timezone (source `RECURRING`, dated noon), missed periods are caught up, and the user gets a message. A bill that can't be logged (archived account) is switched to manual and the user is told
  - Bill reminders go out once per due date, on the morning `remindDaysBefore` days ahead; moving the due date resets them. Personal reminders go out when due
  - Monday from 08:00 local time: the weekly summary email (last week in and out, where it went, budgets at their alert level, bills due this week). Quiet weeks get none
  - Reminders go by email (Settings → Notifications) and to Telegram when linked; email in production only goes to verified addresses. A thing is marked done before its message is sent, so a message can be lost but is never sent twice
  - Also clears expired chat state, Telegram link codes and verification tokens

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
