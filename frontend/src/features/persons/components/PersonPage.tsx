import { useInfiniteQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, Handshake, Send } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { TransactionActions } from '@/features/transactions/components/TransactionActions';
import { TransactionRow } from '@/features/transactions/components/TransactionRow';
import { transactionsInfiniteOptions } from '@/features/transactions/queries';
import { useTransactionDialog } from '@/features/transactions/transaction-dialog-context';
import { useDeleteTransactionWithUndo } from '@/features/transactions/use-delete-transaction';
import { ApiError } from '@/lib/api-error';
import { byId } from '@/lib/collections';
import { cn } from '@/lib/cn';
import { usePerson } from '../api';
import { balanceIn, balanceSentence, otherBalances, settleEntry, type Person } from '../lib';
import { PersonForm } from './PersonForm';
import { RequestForm } from './RequestForm';

const route = getRouteApi('/_app/people/$personId');

const BackLink = () => (
  <Link
    to="/people"
    className="mb-3 inline-flex items-center gap-1 text-13 text-muted-foreground hover:text-foreground"
  >
    <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
    People
  </Link>
);

export const PersonPage = () => {
  const { personId } = route.useParams();
  const person = usePerson(personId);

  if (person.isPending) {
    return (
      <div className="grid gap-4" aria-busy>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }
  if (person.isError) {
    return (
      <>
        <BackLink />
        {person.error instanceof ApiError && person.error.status === 404 ? (
          <Card>
            <EmptyState title="Person not found" description="They may have been deleted." />
          </Card>
        ) : (
          <ErrorState error={person.error} onRetry={() => void person.refetch()} />
        )}
      </>
    );
  }
  return <PersonDetails person={person.data} />;
};

type Dialog = 'edit' | 'request';

const PersonDetails = ({ person }: { person: Person }) => {
  const me = useMe();
  const { currency, timezone, raastId } = me.settings;
  const navigate = useNavigate();
  const transactionDialog = useTransactionDialog();
  const deleteWithUndo = useDeleteTransactionWithUndo();
  const accounts = useAccounts(true);
  const ledger = useInfiniteQuery(transactionsInfiniteOptions({ personId: person.id }));
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const rows = ledger.data?.pages.flatMap((page) => page.data) ?? [];
  const accountsById = byId(accounts.data?.data ?? []);
  const balance = balanceIn(person, currency);
  const others = otherBalances(person, currency);
  const settle = settleEntry(balance);
  const isArchived = Boolean(person.archivedAt);

  const open = (next: Dialog) => {
    setDialog(next);
    setIsDialogOpen(true);
  };
  const addEntry = (start: { type: 'LEND' | 'BORROW' | 'DEBT_COLLECTED' | 'DEBT_REPAID'; amount?: number }) =>
    transactionDialog.open({ ...start, personId: person.id });

  return (
    <>
      <BackLink />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{person.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              isArchived ? 'Archived' : null,
              person.phone,
              person.aliases.length ? `Also ${person.aliases.join(', ')}` : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Lending and borrowing with this person.'}
          </p>
        </div>
        <Button variant="outline" onClick={() => open('edit')}>
          Edit
        </Button>
      </div>

      <div className="grid gap-6">
        <Card className="grid gap-4 p-5">
          <div>
            <p className="text-xl font-semibold tracking-tight">
              {balanceSentence(person.name, balance, currency)}
            </p>
            {others.length ? (
              <p className="mt-1 text-13 text-muted-foreground">
                Also{' '}
                {others.map((other, index) => (
                  <span key={other.currency}>
                    {index ? ', ' : null}
                    <Money amount={other.amount} currency={other.currency} signed />
                  </span>
                ))}{' '}
                in other currencies (plus means they owe you).
              </p>
            ) : null}
            {person.note ? <p className="mt-2 text-sm text-muted-foreground">{person.note}</p> : null}
          </div>
          {isArchived ? null : (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => addEntry({ type: 'LEND' })}>
                <ArrowUpRight />
                Lent
              </Button>
              <Button variant="outline" onClick={() => addEntry({ type: 'BORROW' })}>
                <ArrowDownLeft />
                Borrowed
              </Button>
              {settle ? (
                <Button variant="outline" onClick={() => addEntry(settle)}>
                  <Handshake />
                  Settle up
                </Button>
              ) : null}
              {balance > 0 ? (
                <Button onClick={() => open('request')}>
                  <Send />
                  Request
                </Button>
              ) : null}
            </div>
          )}
        </Card>

        <section aria-labelledby="ledger-heading" className="grid gap-3">
          <h2 id="ledger-heading" className="text-sm font-medium">
            History
          </h2>
          <Card
            className={cn('overflow-hidden transition-opacity', ledger.isPlaceholderData && 'opacity-60')}
          >
            {ledger.isPending ? (
              <div className="grid gap-3 p-5" aria-busy>
                {[0, 1, 2].map((index) => (
                  <Skeleton key={index} className="h-9" />
                ))}
              </div>
            ) : ledger.isError ? (
              <ErrorState error={ledger.error} onRetry={() => void ledger.refetch()} />
            ) : rows.length === 0 ? (
              <EmptyState
                title="Nothing recorded yet"
                description="Use Lent or Borrowed above to record the first entry."
              />
            ) : (
              <ul className="divide-y">
                {rows.map((transaction) => (
                  <li key={transaction.id} className="flex items-center pr-3">
                    <div className="min-w-0 flex-1">
                      <TransactionRow
                        transaction={transaction}
                        accountName={accountsById.get(transaction.accountId)?.name}
                        personName={person.name}
                        timezone={timezone}
                        onSelect={() => transactionDialog.open({ transaction })}
                      />
                    </div>
                    <TransactionActions
                      onEdit={() => transactionDialog.open({ transaction })}
                      onDelete={() => deleteWithUndo(transaction.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {ledger.hasNextPage ? (
            <Button
              variant="outline"
              className="justify-self-center"
              disabled={ledger.isFetchingNextPage}
              onClick={() => void ledger.fetchNextPage()}
            >
              {ledger.isFetchingNextPage ? <Spinner /> : null}
              Load more
            </Button>
          ) : null}
        </section>
      </div>

      <ResponsiveDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        title={dialog === 'request' ? `Ask ${person.name} to pay back` : 'Edit person'}
      >
        {dialog === 'request' ? (
          <RequestForm person={person} amount={balance} currency={currency} savedRaastId={raastId} />
        ) : dialog === 'edit' ? (
          <PersonForm
            key={person.id}
            person={person}
            onDone={async (saved) => {
              setIsDialogOpen(false);
              if (!saved) await navigate({ to: '/people' });
            }}
          />
        ) : null}
      </ResponsiveDialog>
    </>
  );
};
