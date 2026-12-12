import { Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { useGoals } from '../api';
import { splitGoals, type Goal } from '../lib';
import { ContributionForm } from './ContributionForm';
import { GoalCard } from './GoalCard';
import { GoalForm } from './GoalForm';

type Dialog = { kind: 'edit'; goal?: Goal } | { kind: 'contribute'; goal: Goal };

export const GoalsPage = () => {
  const me = useMe();
  const { currency, timezone } = me.settings;
  const goals = useGoals();
  const accounts = useAccounts();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isShowingArchived, setIsShowingArchived] = useState(false);
  const { active, archived } = splitGoals(goals.data ?? []);
  const activeAccounts = accounts.data?.data.filter((account) => !account.archivedAt) ?? [];

  const open = (next: Dialog) => {
    setDialog(next);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const addButton = (
    <Button onClick={() => open({ kind: 'edit' })}>
      <Plus />
      Add goal
    </Button>
  );
  const cards = (items: Goal[]) => (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((goal) => (
        <li key={goal.id}>
          <GoalCard
            goal={goal}
            currency={currency}
            timezone={timezone}
            onContribute={() => open({ kind: 'contribute', goal })}
            onEdit={() => open({ kind: 'edit', goal })}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <PageHeader
        title="Goals"
        description="Save toward something: an emergency fund, Hajj, a car, a wedding."
        actions={addButton}
      />
      {goals.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy>
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : goals.isError ? (
        <ErrorState error={goals.error} onRetry={() => void goals.refetch()} />
      ) : active.length === 0 && archived.length === 0 ? (
        <Card>
          <EmptyState
            title="No goals yet"
            description="Pick a target and a date, and see how much to put aside each month."
            action={addButton}
          />
        </Card>
      ) : (
        <div className="grid gap-6">
          {active.length ? cards(active) : <p className="text-sm text-muted-foreground">No open goals.</p>}
          {archived.length > 0 ? (
            <div className="grid gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="justify-self-start"
                onClick={() => setIsShowingArchived(!isShowingArchived)}
              >
                {isShowingArchived ? 'Hide' : 'Show'} archived ({archived.length})
              </Button>
              {isShowingArchived ? cards(archived) : null}
            </div>
          ) : null}
        </div>
      )}

      <ResponsiveDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={dialog?.kind === 'contribute' ? dialog.goal.name : dialog?.goal ? 'Edit goal' : 'Add goal'}
      >
        {dialog?.kind === 'contribute' ? (
          <ContributionForm key={dialog.goal.id} goal={dialog.goal} currency={currency} onDone={close} />
        ) : dialog ? (
          <GoalForm
            key={dialog.goal?.id ?? 'new'}
            goal={dialog.goal}
            accounts={activeAccounts}
            currency={currency}
            onDone={close}
          />
        ) : null}
      </ResponsiveDialog>
    </>
  );
};
