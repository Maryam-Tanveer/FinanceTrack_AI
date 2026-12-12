import { useQuery } from '@tanstack/react-query';
import { CashflowChart } from '@/components/charts/CashflowChart';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { trendQueryOptions } from '@/features/stats/queries';
import { hasActivity, toCashflowPoints, TREND_FOR_PERIOD, type DashboardPeriod } from '../lib';

const DESCRIPTIONS: Record<DashboardPeriod, string> = {
  week: 'Last 8 weeks',
  month: 'Last 6 months',
  year: 'Last 4 years',
};

export const CashflowCard = ({ period, currency }: { period: DashboardPeriod; currency: string }) => {
  const { interval, count } = TREND_FOR_PERIOD[period];
  const trend = useQuery(trendQueryOptions(interval, count));
  const points = trend.data ? toCashflowPoints(trend.data) : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cash flow</CardTitle>
        <CardDescription>{DESCRIPTIONS[period]}</CardDescription>
      </CardHeader>
      <CardContent>
        {trend.isPending ? (
          <Skeleton className="h-68" aria-busy />
        ) : trend.isError ? (
          <ErrorState error={trend.error} onRetry={() => void trend.refetch()} />
        ) : hasActivity(points) ? (
          <CashflowChart data={points} currency={currency} />
        ) : (
          <EmptyState
            className="h-68"
            title="No income or spending yet"
            description="Add a transaction and this chart fills in."
          />
        )}
      </CardContent>
    </Card>
  );
};
