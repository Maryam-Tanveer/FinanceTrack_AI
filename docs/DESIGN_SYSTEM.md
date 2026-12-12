# Design System

FinTrack's UI is **minimal, precise and calm**. It should feel like a well-made product (think Linear, Stripe Dashboard, Mercury), not a generated template. Every color, radius and font comes from one token file; components never pick their own colors.

---

## 1. Principles

1. **Neutral surfaces, one accent.** Grays carry the layout. The accent color is reserved for primary actions, focus and active state. If everything is colored, nothing stands out.
2. **Numbers are the hero.** Money uses tabular figures, aligned right, with consistent formatting (`Rs 12,450`). Income is green and expenses are neutral, not red. Red means danger only.
3. **Borders over shadows.** Use 1px hairline borders and subtle elevation. Shadows are for floating layers only (menus, dialogs, toasts).
4. **Density with breathing room.** Spacing follows a 4px grid. Tables and lists are compact, and page sections have generous whitespace.
5. **Quiet motion.** In the app, transitions take 150–200ms and only signal a change of state. Anything decorative belongs on the marketing site. `prefers-reduced-motion` is always respected.
6. **Write short, specific copy.** No emoji in the UI. No exclamation marks. Buttons say what they do ("Add transaction", not "Submit").

### What makes a UI look AI-generated (avoid all of it)
- Purple-to-blue gradients, glassmorphism and glowing blobs
- Emoji used as icons, and an icon on every heading
- Lots of competing colors on one screen, rainbow stat cards
- Oversized rounded cards with drop shadows everywhere
- Generic copy ("Unlock your financial potential 🚀")
- Inconsistent spacing, icon sizes or radii between screens

---

## 2. Token architecture

There are three layers. **Only layer 3 is used in components.**

```
1. Primitives  →  2. Semantic tokens   →  3. Tailwind utilities
 accent hue/chroma    --primary, --border     bg-primary, border-border
 neutral scale        --income, --expense     text-income, text-muted-foreground
```

- **File:** `frontend/src/styles/theme.css`. This is the single source of truth.
- **Format:** OKLCH colors, so presets stay perceptually even and dark mode is predictable.
- **Tailwind v4, CSS-first:** tokens are exposed with `@theme inline`. There is no `tailwind.config.js`.
- **Naming follows shadcn/ui conventions:** `background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`, `chart-1…5`, `sidebar-*`. Generated components therefore work without edits. We add domain tokens on top of these.

### Semantic tokens

| Token | Use |
|---|---|
| `background` / `foreground` | App canvas and main text |
| `card`, `popover` (+ `-foreground`) | Raised surfaces |
| `muted` / `muted-foreground` | Subtle fills, secondary text |
| `border`, `input`, `ring` | Hairlines, form borders, focus ring |
| `primary` / `primary-foreground` | **Accent**: main buttons, active nav, focus |
| `secondary` / `secondary-foreground` | Secondary buttons, chips |
| `destructive` | Delete and danger only |
| `success`, `warning`, `info` | Status badges, alerts |
| `income`, `expense`, `transfer` | Money direction (expense is neutral by default) |
| `chart-1` … `chart-5` | Categorical data-viz series in a fixed, color-blind-validated order. Single-series charts use `primary` |
| `--radius` | Base corner radius; `sm/md/lg` derive from it |

### Making the brand color a one-line change
The accent is defined by **two numbers** (hue and chroma). Every accent-derived token (`primary`, `ring`, `sidebar-primary`) is computed from them, separately for light and dark mode:

```css
:root {
  --accent-h: 160;   /* ← change the brand here */
  --accent-c: 0.13;
}
:root {
  --primary: oklch(0.52 var(--accent-c) var(--accent-h));
  --ring:    oklch(0.52 var(--accent-c) var(--accent-h) / 0.5);
}
.dark {
  --primary: oklch(0.72 var(--accent-c) var(--accent-h));
}
```

The neutral scale, radius and fonts are also defined only once in this file.

---

## 3. User personalization ("vibes")

Users personalize the app from **Settings → Appearance**. They choose from curated presets, not a free color picker, so every combination stays accessible and on-brand.

| Setting | Options | Mechanism |
|---|---|---|
| Mode | Light · Dark · System | `class="dark"` on `<html>` |
| Accent | Evergreen (default) · Ocean · Indigo · Amber · Rose · Graphite | `data-accent="ocean"` sets `--accent-h` / `--accent-c` |
| Corners | Sharp · Default · Round | `data-radius="sharp"` sets `--radius` |
| Density *(later)* | Comfortable · Compact | `data-density` adjusts row height and padding |

- **Where it's stored:** the server, in `user_settings.appearance`, so the choice follows the user across devices. A `localStorage` copy is kept for first paint.
- **No flash of the wrong theme:** a tiny inline script in `index.html` applies the attributes before React mounts.
- **Accessibility:** every preset must pass WCAG AA contrast (4.5:1 for text, 3:1 for UI) in both modes. A unit test checks the computed pairs.
- **Adding a preset** is 2 lines in `theme.css` plus one entry in `appearance.config.ts`, which drives the settings picker.

---

## 4. Typography

- **Typeface:** Geist Sans (UI) and Geist Mono (amounts in tables, IDs), self-hosted. No Google Fonts call at runtime.
- **Scale (only these sizes):** 12 · 13 · 14 (body) · 16 · 20 · 24 · 30. Weights are 400, 500 and 600 only.
- **Money:** always rendered by the `<Money>` component. That gives `tabular-nums`, the currency from user settings, and paisa converted to rupees. Components never format money themselves.

## 5. Layout and components

- App shell: a collapsible sidebar on desktop and a bottom tab bar on mobile, with a top bar holding search and command (⌘K/Ctrl+K), quick add and the user menu.
- Max content width is 1200px, and page padding is 24px on desktop and 16px on mobile.
- Icons are Lucide only, at a fixed size of 16px inline and 20px in nav, with stroke 1.75.
- Every data view has four designed states: **loading** (skeleton matching the final layout), **empty** (one sentence and one action), **error** (what happened and a retry button) and **ready**.
- Toasts use **Sonner**, placed bottom-right on desktop and top on mobile. Destructive actions get an **Undo** in the toast instead of a confirmation dialog where possible. When undo isn't possible (deleting a goal, bill or budget), the button asks for a second click (`ConfirmButton`), never a modal.
- Progress (budgets, goals) uses `ProgressBar`: a thin bar in `primary`, turning `warning` near a budget's limit, `destructive` when over and `success` when a goal is reached. The state is always also said in words with an icon next to it ("Rs 500 over budget"), so color is never the only signal. Overspending is told in words; the bar stops at full.
- Phone tab bar: up to three screens plus "More" (a bottom sheet with the rest), with Quick add in the middle. `onTabBar` in `config/nav.config.ts` decides which screens get a tab.

## 6. Charts
Charts are built on **Recharts**, wrapped in our own chart components in `components/charts/` (`CashflowChart` today; `TrendSparkline`, `BalanceChart`… as screens need them). Screens never use Recharts directly. Each wrapper owns its colors, tooltip, axes, empty and loading states, so every chart in the app looks the same. The rules:
- **Responsive.** Charts fill their container (`ResponsiveContainer`) and adapt to its width, not the window's. On narrow widths they drop gridlines, show fewer axis ticks (e.g. every other day) and switch long legends to a list under the chart. Touch: the tooltip follows the finger and the chart doesn't block page scrolling.
- Colored only from tokens: one series uses `primary` (follows the accent), income/expense use `income` and a neutral, and categorical series use `chart-1…5` in order. The categorical set is fixed (not derived from the accent) because hue rotations of some accents failed color-blind separation checks; it was validated in both modes. Light-mode categorical colors sit below 3:1 on the canvas, so categorical charts always show labelled values beside them.
- No 3D, no pie charts with more than 5 slices (smaller slices merge into "Other"); prefer bars. Spending by category is a ranked list with one-color share bars, so names and amounts are always readable.
- Axis labels in `muted-foreground`; money on axes is abbreviated (Rs 45k), and tooltips show full formatted money.
- Empty data shows an empty state, not a flat line at zero.
- They respect `prefers-reduced-motion` (no entry animation).
- Data comes ready-shaped from the API (`/api/stats/summary` for category shares and totals, `/api/stats/trend` for time buckets), so components only map fields to marks.

## 7. Marketing site (Phase 5, built after the app is finished)
The marketing site uses the same tokens but is more expressive: real product screenshots and short demo clips, scroll-driven reveals with Motion, a feature tour, the Pakistan-specific perks (JazzCash/EasyPaisa, Roman Urdu, Kameti) and testimonials. It is prerendered for SEO and speed. We design it only once real screens exist to show.
