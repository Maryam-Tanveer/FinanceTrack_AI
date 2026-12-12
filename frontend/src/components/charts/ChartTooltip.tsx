import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ChartTooltipRow {
  label: string;
  /** Swatch class from SWATCH in chart-tokens. */
  swatch?: string;
  value: ReactNode;
}

interface ChartTooltipProps {
  title: string;
  rows: ChartTooltipRow[];
}

/** The one tooltip look for every chart: popover surface, text tokens, a swatch for identity. */
export const ChartTooltip = ({ title, rows }: ChartTooltipProps) => (
  <div className="min-w-40 rounded-md border bg-popover px-3 py-2 text-13 text-popover-foreground shadow-lg">
    <p className="mb-1.5 font-medium">{title}</p>
    <dl className="grid gap-1">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2">
          {row.swatch ? <span aria-hidden className={cn('size-2.5 rounded-sm', row.swatch)} /> : null}
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="ml-auto pl-4 tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  </div>
);
