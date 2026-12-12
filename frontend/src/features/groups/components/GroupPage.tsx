import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeft, Handshake, Plus, Receipt } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { useMe } from '@/features/auth/api';
import { ApiError, errorMessage } from '@/lib/api-error';
import { byId } from '@/lib/collections';
import { formatDay } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useDeleteSettlement, useGroup, useGroupActivity } from '../api';
import {
  balanceTone,
  balanceVerb,
  expenseImpact,
  isManager,
  memberLabel,
  myBalanceSentence,
  transferSentence,
  type Group,
  type GroupExpense,
  type GroupMember,
  type GroupTransfer,
} from '../lib';
import { ExpenseForm } from './ExpenseForm';
import { GroupForm } from './GroupForm';
import { MembersPanel } from './MembersPanel';
import { SettlementForm } from './SettlementForm';

const route = getRouteApi('/_app/groups/$groupId');

const BackLink = () => (
  <Link
    to="/groups"
    className="mb-3 inline-flex items-center gap-1 text-13 text-muted-foreground hover:text-foreground"
  >
    <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
    Groups
  </Link>
);

export const GroupPage = () => {
  const { groupId } = route.useParams();
  const group = useGroup(groupId);

  if (group.isPending) {
    return (
      <div className="grid gap-4" aria-busy>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }
  if (group.isError) {
    return (
      <>
        <BackLink />
        {group.error instanceof ApiError && group.error.status === 404 ? (
          <Card>
            <EmptyState
              title="Group not found"
              description="It may have been deleted, or you are no longer in it."
            />
          </Card>
        ) : (
          <ErrorState error={group.error} onRetry={() => void group.refetch()} />
        )}
      </>
    );
  }
  return <GroupDetails group={group.data} />;
};

type Tab = 'activity' | 'balances' | 'members';
const TABS: readonly { value: Tab; label: string }[] = [
  { value: 'activity', label: 'Activity' },
  { value: 'balances', label: 'Balances' },
  { value: 'members', label: 'Members' },
];

type Dialog =
  | { kind: 'expense'; expense?: GroupExpense }
  | { kind: 'settle'; transfer?: GroupTransfer }
  | { kind: 'edit' };

const dialogTitle = (dialog: Dialog | null): string => {
  if (dialog?.kind === 'expense') return dialog.expense ? 'Edit expense' : 'Add expense';
  if (dialog?.kind === 'settle') return 'Record a payment';
  return 'Edit group';
};

const GroupDetails = ({ group }: { group: Group }) => {
  const { timezone } = useMe().settings;
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('activity');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const me = group.members.find((member) => member.isYou);
  const myBalance = me?.balance ?? 0;
  const isArchived = Boolean(group.archivedAt);
  const membersCount = group.members.filter((member) => !member.leftAt).length;

  const open = (next: Dialog) => {
    setDialog(next);
    setIsDialogOpen(true);
  };
  const close = () => setIsDialogOpen(false);

  return (
    <>
      <BackLink />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{group.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              isArchived ? 'Archived' : null,
              `${membersCount} ${membersCount === 1 ? 'person' : 'people'}`,
              group.description,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {isManager(group.myRole) ? (
          <Button variant="outline" onClick={() => open({ kind: 'edit' })}>
            Edit
          </Button>
        ) : null}
      </div>

      <div className="grid gap-6">
        <Card className="grid gap-4 p-5">
          <div>
            <p className="text-xl font-semibold tracking-tight">
              {myBalanceSentence(myBalance, group.currency)}
            </p>
            <p className="mt-1 text-13 text-muted-foreground">
              {formatMoney(group.totalSpent, group.currency)} spent in this group so far.
            </p>
          </div>
          {isArchived ? (
            <p className="text-sm text-muted-foreground">
              This group is archived. Restore it to add expenses or payments.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => open({ kind: 'expense' })} disabled={membersCount < 2}>
                <Plus />
                Add expense
              </Button>
              <Button variant="outline" onClick={() => open({ kind: 'settle' })} disabled={membersCount < 2}>
                <Handshake />
                Settle up
              </Button>
            </div>
          )}
          {membersCount < 2 && !isArchived ? (
            <p className="text-xs text-muted-foreground">
              Add at least one more person under Members to start splitting.
            </p>
          ) : null}
        </Card>

        <Segmented
          label="Show"
          value={tab}
          onValueChange={setTab}
          options={TABS}
          className="justify-self-start"
        />

        {tab === 'activity' ? (
          <ActivityList
            group={group}
            timezone={timezone}
            onEditExpense={(expense) => open({ kind: 'expense', expense })}
          />
        ) : tab === 'balances' ? (
          <Balances group={group} onSettle={(transfer) => open({ kind: 'settle', transfer })} />
        ) : (
          <MembersPanel group={group} />
        )}
      </div>

      <ResponsiveDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        title={dialogTitle(dialog)}
        className={dialog?.kind === 'expense' ? 'sm:max-w-lg' : undefined}
      >
        {dialog?.kind === 'expense' ? (
          <ExpenseForm
            key={dialog.expense?.id ?? 'new'}
            group={group}
            expense={dialog.expense}
            timezone={timezone}
            onDone={close}
          />
        ) : dialog?.kind === 'settle' ? (
          <SettlementForm group={group} transfer={dialog.transfer} timezone={timezone} onDone={close} />
        ) : dialog?.kind === 'edit' ? (
          <GroupForm
            group={group}
            onDone={async (saved) => {
              close();
              if (!saved) await navigate({ to: '/groups' });
            }}
          />
        ) : null}
      </ResponsiveDialog>
    </>
  );
};

interface ActivityListProps {
  group: Group;
  timezone: string;
  onEditExpense: (expense: GroupExpense) => void;
}

const ActivityList = ({ group, timezone, onEditExpense }: ActivityListProps) => {
  const activity = useGroupActivity(group.id);
  const deleteSettlement = useDeleteSettlement(group.id);
  const membersById = byId(group.members);

  const removeSettlement = async (id: string) => {
    try {
      await deleteSettlement.mutateAsync(id);
      toast.success('Payment deleted');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  if (activity.isPending) {
    return (
      <Card className="grid gap-3 p-5" aria-busy>
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-9" />
        ))}
      </Card>
    );
  }
  if (activity.isError) return <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />;
  if (activity.data.length === 0) {
    return (
      <Card>
        <EmptyState
          title="No expenses yet"
          description="Add the first one: who paid, how much, and who it was for."
        />
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y">
        {activity.data.map((item) =>
          item.kind === 'expense' ? (
            <li key={item.expense.id}>
              <ExpenseRow
                expense={item.expense}
                group={group}
                membersById={membersById}
                timezone={timezone}
                onEdit={
                  item.expense.canEdit && !group.archivedAt ? () => onEditExpense(item.expense) : undefined
                }
              />
            </li>
          ) : (
            <li key={item.settlement.id} className="flex items-center gap-3 px-5 py-3">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
              >
                <Handshake className="size-4" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">
                  {memberLabel(membersById.get(item.settlement.fromMemberId))} paid{' '}
                  {memberLabel(membersById.get(item.settlement.toMemberId))}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[formatDay(item.settlement.occurredAt, timezone), item.settlement.note]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <Money amount={item.settlement.amount} currency={group.currency} className="text-sm" />
              {item.settlement.canEdit && !group.archivedAt ? (
                <ConfirmButton
                  variant="ghost"
                  size="sm"
                  confirmLabel="Delete?"
                  disabled={deleteSettlement.isPending}
                  onConfirm={() => void removeSettlement(item.settlement.id)}
                >
                  Delete
                </ConfirmButton>
              ) : null}
            </li>
          ),
        )}
      </ul>
    </Card>
  );
};

interface ExpenseRowProps {
  expense: GroupExpense;
  group: Group;
  membersById: ReadonlyMap<string, GroupMember>;
  timezone: string;
  onEdit?: () => void;
}

const ExpenseRow = ({ expense, group, membersById, timezone, onEdit }: ExpenseRowProps) => {
  const payer = membersById.get(expense.paidByMemberId);
  const impact = expenseImpact(expense, group.myMemberId);
  const content = (
    <>
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
      >
        <Receipt className="size-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{expense.description}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {memberLabel(payer)} paid {formatMoney(expense.amount, group.currency)} ·{' '}
          {formatDay(expense.occurredAt, timezone)}
        </span>
      </span>
      <span className="text-right">
        <span className="block text-xs text-muted-foreground">{impact.label}</span>
        {impact.amount ? (
          <Money amount={impact.amount} currency={group.currency} tone={impact.tone} className="text-sm" />
        ) : null}
      </span>
    </>
  );
  return onEdit ? (
    <button
      type="button"
      onClick={onEdit}
      className="flex w-full items-center gap-3 px-5 py-3 text-left outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
    >
      {content}
    </button>
  ) : (
    <div className="flex items-center gap-3 px-5 py-3">{content}</div>
  );
};

const Balances = ({ group, onSettle }: { group: Group; onSettle: (transfer: GroupTransfer) => void }) => {
  const membersById = byId(group.members);
  const members = [...group.members].sort((a, b) => b.balance - a.balance);
  return (
    <div className="grid gap-6">
      <section aria-labelledby="settle-heading" className="grid gap-3">
        <h2 id="settle-heading" className="text-sm font-medium">
          Who pays whom
        </h2>
        <Card className="overflow-hidden">
          {group.transfers.length === 0 ? (
            <EmptyState title="Everyone is settled up" description="Nobody owes anybody in this group." />
          ) : (
            <ul className="divide-y">
              {group.transfers.map((transfer) => (
                <li
                  key={`${transfer.fromMemberId}-${transfer.toMemberId}`}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <span className="text-sm">{transferSentence(transfer, membersById, group.currency)}</span>
                  {group.archivedAt ? null : (
                    <Button variant="outline" size="sm" onClick={() => onSettle(transfer)}>
                      Record
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        {group.transfers.length > 1 ? (
          <p className="text-xs text-muted-foreground">
            The fewest payments that settle everyone, so nobody has to pay several people.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="balances-heading" className="grid gap-3">
        <h2 id="balances-heading" className="text-sm font-medium">
          Balances
        </h2>
        <Card className="overflow-hidden">
          <ul className="divide-y">
            {members.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="truncate text-sm">
                  {memberLabel(member)}
                  {member.leftAt ? <span className="text-xs text-muted-foreground"> (left)</span> : null}
                </span>
                <span className="text-13 text-muted-foreground">
                  {member.balance === 0 ? (
                    'settled up'
                  ) : (
                    <>
                      {balanceVerb(member.balance, member.isYou)}{' '}
                      <Money
                        amount={Math.abs(member.balance)}
                        currency={group.currency}
                        tone={balanceTone(member.balance)}
                      />
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  );
};
