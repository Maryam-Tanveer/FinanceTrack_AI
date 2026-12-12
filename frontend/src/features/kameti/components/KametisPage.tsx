import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { PageHeader } from '@/components/PageHeader';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useMe } from '@/features/auth/api';
import { formatCalendarDate } from '@/lib/dates';
import { useKametis } from '../api';
import { PAYMENT_STATUS_LABELS, sortKametis, summaryLine, type KametiSummary } from '../lib';
import { KametiForm } from './KametiForm';

const KametiRow = ({ kameti, timezone }: { kameti: KametiSummary; timezone: string }) => (
  <Link
    to="/kametis/$kametiId"
    params={{ kametiId: kameti.id }}
    className="flex items-center gap-3 px-5 py-3 outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
  >
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-medium text-muted-foreground"
    >
      {kameti.name.slice(0, 1).toUpperCase()}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium">{kameti.name}</span>
      <span className="block truncate text-xs text-muted-foreground">{summaryLine(kameti)}</span>
    </span>
    <span className="hidden text-right sm:block">
      <Money amount={kameti.pot} currency={kameti.currency} className="block text-sm" />
      <span className="block text-xs text-muted-foreground">pot</span>
    </span>
    {kameti.myPaymentStatus && kameti.nextDueDate ? (
      <span className="w-36 text-right text-xs text-muted-foreground">
        <span className="block">Due {formatCalendarDate(kameti.nextDueDate, timezone)}</span>
        <span className={kameti.myPaymentStatus === 'UNPAID' ? 'text-foreground' : undefined}>
          {PAYMENT_STATUS_LABELS[kameti.myPaymentStatus]}
        </span>
      </span>
    ) : null}
    <ChevronRight aria-hidden className="size-4 text-muted-foreground" strokeWidth={1.75} />
  </Link>
);

export const KametisPage = () => {
  const kametis = useKametis();
  const { timezone } = useMe().settings;
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const sorted = sortKametis(kametis.data ?? []);

  const createButton = (
    <Button onClick={() => setIsCreating(true)}>
      <Plus />
      New kameti
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Kameti"
        description="Run a committee with friends or family: who pays each round, and whose turn it is to take the pot."
        actions={createButton}
      />
      {kametis.isPending ? (
        <div className="grid gap-3" aria-busy>
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </div>
      ) : kametis.isError ? (
        <ErrorState error={kametis.error} onRetry={() => void kametis.refetch()} />
      ) : sorted.length === 0 ? (
        <Card>
          <EmptyState
            title="No kametis yet"
            description="Start one, add the people in it and set the payout order. Everyone sees the same rounds, and who has paid."
            action={createButton}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y">
            {sorted.map((kameti) => (
              <li key={kameti.id}>
                <KametiRow kameti={kameti} timezone={timezone} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ResponsiveDialog open={isCreating} onOpenChange={setIsCreating} title="New kameti">
        <KametiForm
          onDone={async (kameti) => {
            setIsCreating(false);
            if (kameti) await navigate({ to: '/kametis/$kametiId', params: { kametiId: kameti.id } });
          }}
        />
      </ResponsiveDialog>
    </>
  );
};
