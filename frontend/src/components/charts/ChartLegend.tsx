import { cn } from '@/lib/cn';

interface ChartLegendProps {
  items: readonly { label: string; swatch: string }[];
}

/** Legend for charts with two or more series. Text stays in text colors; the swatch carries identity. */
export const ChartLegend = ({ items }: ChartLegendProps) => (
  <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
    {items.map((item) => (
      <li key={item.label} className="flex items-center gap-1.5">
        <span aria-hidden className={cn('size-2.5 rounded-sm', item.swatch)} />
        {item.label}
      </li>
    ))}
  </ul>
);
