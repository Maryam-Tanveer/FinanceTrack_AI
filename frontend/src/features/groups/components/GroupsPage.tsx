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
import { useGroups } from '../api';
import { balanceTone, myBalanceStatus, sortGroups, type GroupSummary } from '../lib';
import { GroupForm } from './GroupForm';

const GroupRow = ({ group }: { group: GroupSummary }) => (
  <Link
    to="/groups/$groupId"
    params={{ groupId: group.id }}
    className="flex items-center gap-3 px-5 py-3 outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
  >
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-medium text-muted-foreground"
    >
      {group.name.slice(0, 1).toUpperCase()}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium">{group.name}</span>
      <span className="block truncate text-xs text-muted-foreground">
        {group.memberCount} {group.memberCount === 1 ? 'person' : 'people'} ·{' '}
        {myBalanceStatus(group.myBalance)}
      </span>
    </span>
    {group.myBalance !== 0 ? (
      <Money
        amount={Math.abs(group.myBalance)}
        currency={group.currency}
        tone={balanceTone(group.myBalance)}
        className="text-sm"
      />
    ) : null}
    <ChevronRight aria-hidden className="size-4 text-muted-foreground" strokeWidth={1.75} />
  </Link>
);

const GroupList = ({ groups }: { groups: GroupSummary[] }) => (
  <Card className="overflow-hidden">
    <ul className="divide-y">
      {groups.map((group) => (
        <li key={group.id}>
          <GroupRow group={group} />
        </li>
      ))}
    </ul>
  </Card>
);

export const GroupsPage = () => {
  const groups = useGroups();
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [isShowingArchived, setIsShowingArchived] = useState(false);
  const { active, archived } = sortGroups(groups.data ?? []);

  const createButton = (
    <Button onClick={() => setIsCreating(true)}>
      <Plus />
      New group
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Groups"
        description="Split trips, flat bills and dinners with friends, and see who owes whom."
        actions={createButton}
      />
      {groups.isPending ? (
        <div className="grid gap-3" aria-busy>
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </div>
      ) : groups.isError ? (
        <ErrorState error={groups.error} onRetry={() => void groups.refetch()} />
      ) : active.length === 0 && archived.length === 0 ? (
        <Card>
          <EmptyState
            title="No groups yet"
            description="Create a group for a trip or your flat, add your friends, and log shared expenses. Everyone sees the same balances."
            action={createButton}
          />
        </Card>
      ) : (
        <div className="grid gap-6">
          {active.length ? (
            <GroupList groups={active} />
          ) : (
            <p className="text-sm text-muted-foreground">All your groups are archived.</p>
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
              {isShowingArchived ? <GroupList groups={archived} /> : null}
            </div>
          ) : null}
        </div>
      )}

      <ResponsiveDialog open={isCreating} onOpenChange={setIsCreating} title="New group">
        <GroupForm
          onDone={async (group) => {
            setIsCreating(false);
            if (group) await navigate({ to: '/groups/$groupId', params: { groupId: group.id } });
          }}
        />
      </ResponsiveDialog>
    </>
  );
};
