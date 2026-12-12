import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface StatTileProps {
  label: string;
  /** Usually a <Money>. */
  value: ReactNode;
  /** Relative change against the previous period (0.25 = +25%); null hides it. */
  change?: number | null;
  /** "last month" in "12% more than last month". */
  comparedTo?: string;
}

const percent = (value: number) => `${Math.round(Math.abs(value) * 100)}%`;

export const StatTile = ({ label, value, change, comparedTo }: StatTileProps) => {
  const Arrow = change !== undefined && change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <Card className="p-5">
      <p className="text-13 text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {change !== undefined && change !== null && comparedTo ? (
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Arrow aria-hidden className="size-3.5" strokeWidth={1.75} />
          {change === 0
            ? `Same as ${comparedTo}`
            : `${percent(change)} ${change > 0 ? 'more' : 'less'} than ${comparedTo}`}
        </p>
      ) : null}
    </Card>
  );
};

export const StatTileSkeleton = () => (
  <Card className="p-5" aria-hidden>
    <Skeleton className="h-4 w-20" />
    <Skeleton className="mt-3 h-7 w-32" />
    <Skeleton className="mt-2 h-3 w-36" />
  </Card>
);
