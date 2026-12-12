import { useQuery } from '@tanstack/react-query';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { StatTile, StatTileSkeleton } from '@/components/StatTile';
import { Card } from '@/components/ui/card';
import { useAccounts } from '@/features/accounts/api';
import { summaryQueryOptions } from '@/features/stats/queries';
import { currentPeriodLabel, previousPeriodLabel, type DashboardPeriod } from '../lib';

interface PeriodStatsProps {
  period: DashboardPeriod;
  currency: string;
}

/** Balance, income, spending and savings for the chosen period. */
export const PeriodStats = ({ period, currency }: PeriodStatsProps) => {
  const summary = useQuery(summaryQueryOptions(period));
  const accounts = useAccounts();

  if (summary.isPending || accounts.isPending) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy>
        {[0, 1, 2, 3].map((index) => (
          <StatTileSkeleton key={index} />
        ))}
      </div>
    );
  }
  if (summary.isError || accounts.isError) {
    return (
      <Card>
        <ErrorState
          error={summary.error ?? accounts.error}
          onRetry={() => void Promise.all([summary.refetch(), accounts.refetch()])}
        />
      </Card>
    );
  }

  const stats = summary.data;
  const balance = accounts.data.totals[currency] ?? 0;
  const previous = previousPeriodLabel(period);
  const savingsRate = stats.savingsRate === null ? null : Math.round(stats.savingsRate * 100);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Total balance" value={<Money amount={balance} currency={currency} />} />
      <StatTile
        label={`Income ${currentPeriodLabel(period)}`}
        value={<Money amount={stats.income} currency={currency} />}
        change={stats.change.income}
        comparedTo={previous}
      />
      <StatTile
        label={`Spent ${currentPeriodLabel(period)}`}
        value={<Money amount={stats.expense} currency={currency} />}
        change={stats.change.expense}
        comparedTo={previous}
      />
      <StatTile
        label="Saved"
        value={
          <span className="flex flex-wrap items-baseline gap-x-2">
            <Money amount={stats.net} currency={currency} />
            {savingsRate !== null ? (
              <span className="text-13 font-normal text-muted-foreground">{savingsRate}% of income</span>
            ) : null}
          </span>
        }
      />
    </div>
  );
};
