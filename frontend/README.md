# FinTrack AI: web app

React 19 single-page app for FinTrack AI. It talks to the backend only over HTTP; the contract is the
backend's OpenAPI spec, kept here as `openapi.json`.

## Getting started

```bash
cd frontend
npm install
cp .env.example .env     # the defaults work for local development
npm run dev              # http://localhost:5173 (start the backend too: cd ../backend && npm run dev)
```

## Scripts

| Script                                                  | What it does                                                                |
| ------------------------------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`                                           | Dev server; `/api` is forwarded to the backend                              |
| `npm run build`                                         | Typecheck and production build into `dist/`                                 |
| `npm run typecheck` / `npm run lint` / `npm run format` | TypeScript, ESLint, Prettier                                                |
| `npm test`                                              | Unit tests (Vitest), including a WCAG contrast check of every theme preset  |
| `npm run api:fetch`                                     | Download the spec from a running backend into `openapi.json`                |
| `npm run api:generate`                                  | Regenerate the typed client (`src/lib/api-schema.d.ts`) from `openapi.json` |

After changing the backend API: `npm run api:fetch && npm run api:generate`, then fix any type errors.

## Structure

See [docs/CONVENTIONS.md](../docs/CONVENTIONS.md) for the full rules and
[docs/DESIGN_SYSTEM.md](../docs/DESIGN_SYSTEM.md) for tokens and theming.

```
src/routes/            file-based routes (TanStack Router); thin
src/features/<domain>/ components, api.ts (hooks), queries.ts, lib.ts (pure logic)
src/components/ui/     primitives (shadcn-style, ours to edit)
src/components/        shared composites (Money, PageHeader, MoneyInput...)
src/lib/               api client, auth client, money, appearance
src/styles/theme.css   the token file: every color, radius and font
```
