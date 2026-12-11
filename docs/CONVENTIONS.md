# Engineering Conventions

These rules apply to all code in this repo. Lint and format checks run before every commit and in CI.

## Repository layout (npm workspaces)

```
apps/
  api/    Cloudflare Worker: Hono REST API, Better Auth, Telegram bot, cron, Workers AI
  web/    React + Vite SPA, served by the same Worker as static assets
packages/
  shared/ zod schemas, types, money/date helpers used by both apps
docs/     roadmap, design system, these conventions
```

## Stack (pin exact versions at install; check compatibility of new majors first)

| Concern | Choice |
|---|---|
| UI | React 19, Vite, TypeScript (strict) |
| Styling | Tailwind CSS v4 (CSS-first `@theme`), `cva` for variants, `cn()` = `clsx` + `tailwind-merge` |
| Components | shadcn/ui as a base. We own and customize the code in `components/ui`. Custom components are built on Radix primitives. |
| Routing | TanStack Router (file-based, type-safe search params) |
| Server state | TanStack Query (all API data). No server data in global stores. |
| Forms | react-hook-form + zod (schemas imported from `packages/shared`) |
| Tables | TanStack Table |
| Toasts | Sonner |
| Command palette / drawers | cmdk / vaul |
| Charts | shadcn charts (Recharts) |
| Dates | date-fns + `@date-fns/tz` (always in the user's timezone) |
| Motion | `motion`: subtle in the app, richer on the marketing site |
| Auth | Better Auth (server in `apps/api`, React client in `apps/web`) |
| API | Hono, `@hono/zod-validator`, Hono RPC client for typed calls from web |
| DB | Neon Postgres + Prisma ORM 7 (`prisma-client` generator, `@prisma/adapter-neon`) + `prisma migrate` |
| Tests | Vitest (+ `@cloudflare/vitest-pool-workers` for the API), Testing Library, Playwright (e2e, later) |
| Tooling | ESLint (flat config, typescript-eslint, react-hooks, jsx-a11y), Prettier + `prettier-plugin-tailwindcss`, Husky + lint-staged |

## Frontend structure (`apps/web/src`)

```
routes/            TanStack Router file routes. Keep them thin: compose feature components.
features/<domain>/ e.g. transactions, accounts, budgets, groups, kameti
  components/      domain UI
  api.ts           query/mutation hooks (useTransactions, useCreateTransaction)
  queries.ts       query keys + queryOptions
  lib.ts           pure domain helpers (no React)
components/ui/     primitives (Button, Input, Dialog…), mostly shadcn, customized
components/        shared composites (Money, PageHeader, EmptyState, DataTable, StatCard)
lib/               api client, auth client, cn, formatters
styles/theme.css   THE token file (see DESIGN_SYSTEM.md)
config/            appearance presets, nav, feature flags
```

## Code rules

**Components**
- Use function components with **named exports**. The only exception is route files where the router requires a default export.
- One component per file, and keep each file to roughly 150 lines or fewer. When a file grows past that, split it.
- Props are typed explicitly. Prefer composition (`children`, slots) over long prop lists and boolean flags.
- Variants go through `cva`. Merge classes with `cn()`. Never build class strings by concatenation.
- Components render; they don't compute. Business logic lives in `lib.ts` or `packages/shared` as **pure functions**.

**Styling** (enforced; see DESIGN_SYSTEM.md)
- Only semantic token utilities are allowed: `bg-primary`, `text-muted-foreground`, `border-border`.
- **Forbidden in components:** raw palette classes (`bg-blue-500`), hex, rgb or oklch values, and inline `style` for colors or spacing. Arbitrary values (`w-[37px]`) are allowed only with a comment explaining why.

**Functional style**
- Use pure functions and immutable data: `map`, `filter` and `reduce` instead of mutation, and `const` by default.
- Side effects (fetching, storage, toasts) stay at the edges: hooks, mutations, route loaders.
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

## Backend rules (`apps/api`)
- Each route has a zod validator for params, query and body, with schemas from `packages/shared`.
- The layers are: route (HTTP only) → service (pure logic plus orchestration) → repository (Prisma Client queries).
- Writes that touch more than one row run in one DB transaction.
- Errors are never swallowed. Log them with context and return the standard error shape `{ error: { code, message } }`.
- Secrets live only in wrangler secrets or `.dev.vars`, never in code.

## Git
- Each phase or feature gets its own branch. Use Conventional Commits (`feat(web): add transactions table`).
- Keep commits small and reviewable. Never commit `.env`, `.dev.vars` or other secrets.
