import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import { summaryQueryOptions } from '@/features/stats/queries';
import { currentPeriodLabel, topCategories, type DashboardPeriod } from '../lib';

/**
 * Where the money went: a ranked list with a share bar. Bars in one color, not a pie,
 * so sizes compare at a glance and names and amounts are always visible.
 */
export const CategoryBreakdown = ({ period, currency }: { period: DashboardPeriod; currency: string }) => {
  const summary = useQuery(summaryQueryOptions(period));
  const rows = summary.data ? topCategories(summary.data.categories.expense) : [];
  const largest = rows[0]?.amount ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Spending by category</CardTitle>
        <CardDescription>
          {currentPeriodLabel(period).replace(/^./, (letter) => letter.toUpperCase())}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {summary.isPending ? (
          <div className="grid gap-4" aria-busy>
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-8" />
            ))}
          </div>
        ) : summary.isError ? (
          <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No spending yet" description="Categories appear here as you spend." />
        ) : (
          <ul className="grid gap-4">
            {rows.map((row) => (
              <li key={row.categoryId ?? row.name} className="grid gap-1.5">
                <div className="flex items-center gap-2 text-sm">
                  <CategoryIcon icon={row.icon} className="text-muted-foreground" />
                  <span className="truncate">{row.name}</span>
                  <Money amount={row.amount} currency={currency} className="ml-auto" />
                  <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                    {Math.round(row.share * 100)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    // Width is data (this row's share of the largest), not a spacing value.
                    style={{ width: `${largest ? Math.max(2, (row.amount / largest) * 100) : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
