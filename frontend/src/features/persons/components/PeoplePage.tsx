import { useNavigate } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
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
import { usePersons } from '../api';
import { splitPersons, type Person } from '../lib';
import { PersonForm } from './PersonForm';
import { PersonRow } from './PersonRow';

export const PeoplePage = () => {
  const me = useMe();
  const { currency } = me.settings;
  const persons = usePersons();
  const navigate = useNavigate();
  const [isAdding, setIsAdding] = useState(false);
  const [isShowingArchived, setIsShowingArchived] = useState(false);
  const { active, archived } = splitPersons(persons.data?.data ?? [], currency);
  const totals = persons.data?.totals;

  const addButton = (
    <Button onClick={() => setIsAdding(true)}>
      <Plus />
      Add person
    </Button>
  );
  const list = (items: Person[]) => (
    <Card className="overflow-hidden">
      <ul className="divide-y">
        {items.map((person) => (
          <li key={person.id}>
            <PersonRow person={person} currency={currency} />
          </li>
        ))}
      </ul>
    </Card>
  );

  return (
    <>
      <PageHeader
        title="People"
        description="Money you have lent or borrowed, and who owes what."
        actions={addButton}
      />
      {persons.isPending ? (
        <div className="grid gap-4" aria-busy>
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-48 rounded-lg" />
        </div>
      ) : persons.isError ? (
        <ErrorState error={persons.error} onRetry={() => void persons.refetch()} />
      ) : active.length === 0 && archived.length === 0 ? (
        <Card>
          <EmptyState
            title="No one here yet"
            description="Add a friend or relative, then record what you lend or borrow. Quick add also picks up names, like “gave Ali 2000”."
            action={addButton}
          />
        </Card>
      ) : (
        <div className="grid gap-6">
          <Card className="p-5">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-13 text-muted-foreground">Owed to you</dt>
                <dd className="mt-1 text-xl font-semibold tracking-tight">
                  <Money amount={totals?.owedToYou[currency] ?? 0} currency={currency} />
                </dd>
              </div>
              <div>
                <dt className="text-13 text-muted-foreground">You owe</dt>
                <dd className="mt-1 text-xl font-semibold tracking-tight">
                  <Money amount={totals?.youOwe[currency] ?? 0} currency={currency} />
                </dd>
              </div>
            </dl>
          </Card>
          {active.length ? (
            list(active)
          ) : (
            <p className="text-sm text-muted-foreground">Everyone is archived.</p>
          )}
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
              {isShowingArchived ? list(archived) : null}
            </div>
          ) : null}
        </div>
      )}

      <ResponsiveDialog open={isAdding} onOpenChange={setIsAdding} title="Add person">
        <PersonForm
          onDone={(person) => {
            setIsAdding(false);
            if (person) void navigate({ to: '/people/$personId', params: { personId: person.id } });
          }}
        />
      </ResponsiveDialog>
    </>
  );
};
