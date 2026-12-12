import { ForecastChart } from '@/components/charts/ForecastChart';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { PageHeader } from '@/components/PageHeader';
import { ProgressBar } from '@/components/ProgressBar';
import { StatTile, StatTileSkeleton } from '@/components/StatTile';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCalendarDate } from '@/lib/dates';
import { useMe } from '@/features/auth/api';
import { useInsights } from '../api';
import { forecastPoints, forecastSentence, runwayText, scoreTone, type Insights } from '../lib';
import { AskPanel } from './AskPanel';

const HealthCard = ({ health }: { health: Insights['health'] }) => (
  <Card className="grid gap-5 p-5">
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <p className="text-13 text-muted-foreground">Financial health</p>
      {health.score === null ? null : <p className="ml-auto text-13 text-muted-foreground">{health.label}</p>}
    </div>
    {health.score === null ? (
      <p className="text-sm text-muted-foreground">
        Add a few weeks of income and spending, and your score shows up here.
      </p>
    ) : (
      <>
        <p className="text-4xl font-semibold tracking-tight tabular-nums">
          {health.score}
          <span className="text-base font-normal text-muted-foreground"> / 100</span>
        </p>
        <ul className="grid gap-4">
          {health.parts.map((part) => (
            <li key={part.key} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{part.label}</span>
                <span className="text-13 text-muted-foreground tabular-nums">{part.score}</span>
              </div>
              <ProgressBar
                value={part.score / 100}
                tone={scoreTone(part.score)}
                label={part.label}
                valueText={`${part.score} out of 100`}
              />
              <p className="text-xs text-muted-foreground">
                {part.detail}
                {part.tip ? ` ${part.tip}` : ''}
              </p>
            </li>
          ))}
        </ul>
      </>
    )}
  </Card>
);

export const InsightsPage = () => {
  const insights = useInsights();
  const { timezone } = useMe().settings;

  return (
    <>
      <PageHeader
        title="Insights"
        description="How your money is doing, how long it would last, and where it is heading. Ask anything about it."
      />
      {insights.isPending ? (
        <div className="grid gap-6" aria-busy>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTileSkeleton />
            <StatTileSkeleton />
            <StatTileSkeleton />
          </div>
          <Skeleton className="h-72 rounded-lg" />
        </div>
      ) : insights.isError ? (
        <ErrorState error={insights.error} onRetry={() => void insights.refetch()} />
      ) : (
        <InsightsBody insights={insights.data} timezone={timezone} />
      )}
    </>
  );
};

const InsightsBody = ({ insights, timezone }: { insights: Insights; timezone: string }) => {
  const { currency, forecast, averages } = insights;
  const runway = runwayText(insights.runwayMonths);
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="In your accounts" value={<Money amount={insights.balance} currency={currency} />} />
        <StatTile
          label={averages.months ? `Usual month's spending` : 'Spending this month'}
          value={<Money amount={averages.expense} currency={currency} />}
        />
        <StatTile label="Would last" value={runway ?? 'No spending yet'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section aria-labelledby="forecast-heading" className="grid content-start gap-3">
          <h2 id="forecast-heading" className="text-sm font-medium">
            Next 30 days
          </h2>
          <Card className="grid gap-4 p-5">
            <p className="text-sm">{forecastSentence(insights)}</p>
            <ForecastChart data={forecastPoints(forecast)} currency={currency} />
            {forecast.bills.length ? (
              <div className="grid gap-2 border-t pt-4">
                <p className="text-13 text-muted-foreground">Bills in this time</p>
                <ul className="grid gap-1.5 text-sm">
                  {forecast.bills.map((bill) => (
                    <li key={`${bill.date}-${bill.name}`} className="flex justify-between gap-3">
                      <span>
                        {bill.name}{' '}
                        <span className="text-muted-foreground">
                          · {formatCalendarDate(bill.date, timezone)}
                        </span>
                      </span>
                      <Money amount={bill.amount} currency={currency} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Assumes your usual income and day-to-day spending
              {averages.months
                ? ` (average of the last ${averages.months} ${averages.months === 1 ? 'month' : 'months'})`
                : ''}
              , spread evenly, plus your recurring bills on their due dates.
            </p>
          </Card>
        </section>
        <section aria-labelledby="health-heading" className="grid content-start gap-3">
          <h2 id="health-heading" className="text-sm font-medium">
            Health score
          </h2>
          <HealthCard health={insights.health} />
        </section>
      </div>

      <section aria-labelledby="ask-heading" className="grid gap-3">
        <h2 id="ask-heading" className="text-sm font-medium">
          Ask about your money
        </h2>
        <AskPanel />
      </section>
    </div>
  );
};
