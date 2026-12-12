# Engineering Conventions

These rules apply to all code in this repo. Lint and format checks run before every commit and in CI.

## Repository layout

```
backend/   Hono REST API, Better Auth, Prisma, Telegram bot, cron jobs, Workers AI client
frontend/  React + Vite SPA
docs/      roadmap, design system, deployment, these conventions
```

**`backend/` and `frontend/` are fully independent projects.** Each has its own `package.json`, lockfile, `tsconfig`, lint and format config, and is built and deployed on its own (see DEPLOYMENT.md).
- **Never import across them**, not even types, and never import both from a common folder. There is no `shared/` package. ESLint blocks cross-imports.
- **The only contract between them is HTTP**, described by the backend's **OpenAPI spec**. It is generated with `@hono/zod-openapi` and served at `/api/openapi.json`.
- The frontend keeps its own copy of the spec and generates its typed API client from it (`npm run api:generate`). Both sides validate data with their own zod schemas.
- Small pure helpers (e.g. money formatting) are written in each project where needed. That duplication is deliberate.

## Stack (pin exact versions at install; check compatibility of new majors first)

| Concern | Choice |
|---|---|
| UI | React 19, Vite, TypeScript (strict) |
| Styling | Tailwind CSS v4 (CSS-first `@theme`), `cva` for variants, `cn()` = `clsx` + `tailwind-merge` |
| Components | shadcn/ui as a base. We own and customize the code in `components/ui`. Custom components are built on Radix primitives. |
| Routing | TanStack Router (file-based, type-safe search params) |
| Server state | TanStack Query (all API data). No server data in global stores. |
| Forms | react-hook-form + zod (schemas owned by the frontend) |
| Tables | Semantic `<table>` while lists are server-sorted and cursor-paged (client sorting would only sort the loaded page); TanStack Table when a screen needs client-side sorting or column controls |
| Toasts | Sonner |
| Command palette / drawers | cmdk / vaul |
| Charts | Recharts, wrapped in our own responsive chart components (`components/charts/`) |
| Dates | date-fns + `@date-fns/tz` (always in the user's timezone) |
| Motion | `motion`: subtle in the app, richer on the marketing site |
| Auth | Better Auth (server in `backend/`, React client in `frontend/`) |
| API | Hono + `@hono/zod-openapi` (validation and an OpenAPI spec). The frontend generates a typed client from the spec. |
| DB | Neon Postgres + Prisma ORM 7 (`prisma-client` generator, `@prisma/adapter-neon`) + `prisma migrate` |
| Tests | Vitest (+ `@cloudflare/vitest-pool-workers` for the API), Testing Library, Playwright (e2e, later) |
| Tooling | ESLint (flat config, typescript-eslint, react-hooks, jsx-a11y), Prettier + `prettier-plugin-tailwindcss`, Husky + lint-staged |

## Frontend structure (`frontend/src`)

```
routes/            TanStack Router file routes. Keep them thin: compose feature components.
features/<domain>/ e.g. transactions, accounts, budgets, groups, kameti
  components/      domain UI
  api.ts           query/mutation hooks (useTransactions, useCreateTransaction)
  queries.ts       query keys + queryOptions
  lib.ts           pure domain helpers (no React)
components/charts/ chart wrappers over Recharts (CashflowChart, CategoryDonut…)
components/ui/     primitives (Button, Input, Dialog…), mostly shadcn, customized
components/        shared composites (Money, PageHeader, EmptyState, DataTable, StatCard)
hooks/             small React hooks (media queries, element size, debounce)
lib/               api client, auth client, cn, money, dates
styles/theme.css   THE token file (see DESIGN_SYSTEM.md)
config/            appearance presets, nav, feature flags
```

## Code rules

**Components**
- Use function components with **named exports**. The only exception is route files where the router requires a default export.
- One component per file, and keep each file to roughly 150 lines or fewer. When a file grows past that, split it.
- Props are typed explicitly. Prefer composition (`children`, slots) over long prop lists and boolean flags.
- Variants go through `cva`. Merge classes with `cn()`. Never build class strings by concatenation.
- Components render; they don't compute. Business logic lives in `lib.ts` as **pure functions**.

**Styling** (enforced; see DESIGN_SYSTEM.md)
- Only semantic token utilities are allowed: `bg-primary`, `text-muted-foreground`, `border-border`.
- **Forbidden in components:** raw palette classes (`bg-blue-500`), hex, rgb or oklch values, and inline `style` for colors or spacing. Arbitrary values (`w-[37px]`) are allowed only with a comment explaining why.

**Functional style**
- Use pure functions and immutable data: `map`, `filter` and `reduce` instead of mutation, and `const` by default.
- Side effects (fetching, storage, toasts) stay at the edges: hooks, mutations, route loaders.
- In forms and dialogs, `await mutation.mutateAsync(...)` and then toast or close. Callbacks passed to `mutate(..., { onSuccess })` are dropped if the component unmounts first, for example when a refetch re-renders the page under an open dialog.
- Derive state instead of syncing it. No `useEffect` to copy props into state.
- Model errors explicitly. On the API, return typed error results and map them to HTTP errors in one place.

**TypeScript**
- `strict` is on. Never use `any`; use `unknown` and narrow it.
- No non-null `!` without a comment saying why it's safe.
- Types come from zod schemas (`z.infer`) or Prisma-generated types, not hand-duplicated interfaces.

**Data and money**
- Money is an **integer in minor units (paisa)** everywhere: DB, API and state. Convert only in `<Money>` and in form inputs.
- All timestamps are `timestamptz` in the DB and ISO strings in the API. Display them in the user's timezone.
- Every query is scoped by `userId`, which comes from the session and never from the client.

**Naming**
- `PascalCase` for components and types, `camelCase` for functions and variables, `SCREAMING_SNAKE` for true constants, `kebab-case` for file names. Components are the exception: `TransactionRow.tsx`.
- Hooks start with `use`. Booleans start with `is`, `has` or `can`. Event props are `onX` and their handlers `handleX`.

**Accessibility**
- Everything works by keyboard, with visible focus rings (`ring` token).
- Labels sit on every input. Icon-only buttons have an `aria-label`.

## Backend structure (`backend/`)

The backend uses a layered MVC-style layout. Each file is named `<entity>.<layer>.ts`, so every entity has one file per layer: `transaction.routes.ts`, `transaction.controller.ts`, `transaction.service.ts`, `transaction.model.ts`.

```
backend/
├── prisma/
│   ├── schema.prisma            database schema: the single source of truth for tables
│   ├── migrations/              versioned SQL generated by `prisma migrate` (never hand-written)
│   └── seed.ts                  demo / development data
├── src/
│   ├── index.ts                 Worker entry: exports fetch + scheduled
│   ├── app.ts                   creates the Hono app, registers global middleware and routes
│   ├── config/
│   │   ├── env.config.ts        typed, zod-validated environment bindings
│   │   └── constants.ts
│   ├── lib/                     framework singletons and factories
│   │   ├── prisma.ts            Prisma Client factory (Neon adapter, one client per request)
│   │   ├── auth.ts              Better Auth instance (Prisma adapter)
│   │   ├── openapi.ts           createRouter(): OpenAPIHono whose validation errors become ValidationError
│   │   └── logger.ts
│   ├── middlewares/
│   │   ├── context.middleware.ts    puts db, auth, user and session on the context
│   │   ├── auth.middleware.ts       requires a session (401 otherwise)
│   │   ├── error.middleware.ts      maps AppError and Prisma errors → `{ error: { code, message, details? } }`
│   │   └── cors.middleware.ts
│   ├── routes/
│   │   ├── index.ts             mounts every router under /api
│   │   ├── account.routes.ts
│   │   └── transaction.routes.ts …
│   ├── controllers/             HTTP only: read validated input → call service → send response
│   │   └── transaction.controller.ts …
│   ├── services/                business logic: rules, calculations, DB transactions
│   │   ├── transaction.service.ts …
│   │   └── ai/                  parser.service.ts, voice.service.ts, vision.service.ts, advisor.service.ts
│   ├── models/                  data access: the ONLY place Prisma Client is called
│   │   ├── user.model.ts
│   │   └── transaction.model.ts …
│   ├── integrations/
│   │   └── telegram/            bot.ts, commands/, callbacks/, telegram.client.ts
│   ├── jobs/                    cron jobs: daily-digest.job.ts, reminders.job.ts
│   ├── errors/                  AppError, NotFoundError, ForbiddenError, ValidationError
│   ├── validators/              zod + OpenAPI request/response schemas: transaction.validator.ts …
│   ├── presenters/              the "views": turn domain objects into API JSON (ISO dates, no userId)
│   ├── types/                   Hono context types (app.types.ts), domain types (domain.types.ts)
│   └── utils/                   pure helpers: money.util.ts, ledger.util.ts
├── tests/                       Vitest unit tests, mirror src/ (`npm test`)
│   └── e2e/                     against a running server (`npm run test:e2e`), e.g. tenant isolation
├── wrangler.toml
├── package.json
└── tsconfig.json
```

**Request flow:** `routes` → `middlewares` (auth, validate) → `controller` → `service` → `model` → Prisma → Neon.

**Importing Prisma:** always `import … from '#prisma'` (never the generated folder path); ESLint allows it only in `models/` and `lib/prisma.ts`.

**What "models" means with Prisma:** `schema.prisma` defines the tables. `models/<entity>.model.ts` is the typed data-access layer for that entity: every Prisma query for it lives there, already scoped by `userId`. Services call models, and never call Prisma directly.

## Backend rules
- **Prisma ORM only.** No raw SQL anywhere: no `$queryRaw`, `$executeRaw` or SQL strings. Aggregates use `aggregate` and `groupBy`, and schema changes go through `prisma migrate`. If something truly cannot be expressed in Prisma, the user decides on it, and it must be documented.
- Each layer has one job. Controllers hold no business logic, services hold no HTTP or Prisma details, and models hold no business rules.
- Every route validates params, query and body with zod schemas in `backend/src/validators/`, which also generate the OpenAPI spec.
- Every model function takes `userId` and filters by it. `userId` always comes from the session, never from the request body.
- Writes that touch more than one row run in one `prisma.$transaction`.
- Errors are never swallowed. Throw a typed `AppError`; `error.middleware.ts` logs it and returns `{ error: { code, message } }`.
- Secrets live only in wrangler secrets or `.dev.vars`, never in code.

## Git
- Each phase or feature gets its own branch. Use Conventional Commits (`feat(frontend): add transactions table`, `fix(backend): …`).
- Keep commits small and reviewable. Never commit `.env`, `.dev.vars` or other secrets.
