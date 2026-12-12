/**
 * Chart colors, as references to the theme tokens, so charts follow the accent and dark mode.
 * Recharts takes them as SVG fill/stroke values.
 */
export const CHART = {
  primary: 'var(--primary)',
  income: 'var(--income)',
  /** Spending is neutral, not red: red means danger only. */
  expense: 'var(--muted-foreground)',
  grid: 'var(--border)',
  axis: 'var(--muted-foreground)',
  surface: 'var(--card)',
  /** Categorical series in fixed order; never cycled. */
  series: ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'],
} as const;

/** The same colors as Tailwind classes, for HTML swatches in legends and tooltips. */
export const SWATCH = {
  primary: 'bg-primary',
  income: 'bg-income',
  expense: 'bg-muted-foreground',
  series: ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'],
} as const;

/** Below this width charts thin out their axis labels and drop gridlines. */
export const NARROW_CHART_WIDTH = 480;
