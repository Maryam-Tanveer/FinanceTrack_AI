import { useInfiniteQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useCallback } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { useCategories } from '@/features/categories/api';
import { usePersons } from '@/features/persons/api';
import { useIsMobile } from '@/hooks/use-media-query';
import { byId } from '@/lib/collections';
import { cn } from '@/lib/cn';
import { hasFilters, rangeBounds, type TransactionSearch } from '../lib';
import { transactionsInfiniteOptions } from '../queries';
import { useTransactionDialog } from '../transaction-dialog-context';
import { useDeleteTransactionWithUndo } from '../use-delete-transaction';
import { TransactionFilters } from './TransactionFilters';
import { TransactionRow } from './TransactionRow';
import { TransactionsMenu } from './TransactionsMenu';
import { TransactionTable } from './TransactionTable';

const route = getRouteApi('/_app/transactions');

export const TransactionsPage = () => {
  const me = useMe();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const isMobile = useIsMobile();
  const transactionDialog = useTransactionDialog();
  const deleteWithUndo = useDeleteTransactionWithUndo();
  const accounts = useAccounts(true);
  const categories = useCategories();
  const persons = usePersons();
  const { timezone } = me.settings;

  const filters = {
    ...rangeBounds(search.range, timezone),
    type: search.type,
    accountId: search.accountId,
    categoryId: search.categoryId,
    search: search.q,
  };
  const transactions = useInfiniteQuery(transactionsInfiniteOptions(filters));
  const rows = transactions.data?.pages.flatMap((page) => page.data) ?? [];
  const accountsById = byId(accounts.data?.data ?? []);
  const categoriesById = byId(categories.data ?? []);
  const personsById = byId(persons.data?.data ?? []);

  const handleFilterChange = useCallback(
    (changes: Partial<TransactionSearch>) =>
      void navigate({ search: (previous) => ({ ...previous, ...changes }), replace: true }),
    [navigate],
  );

  return (
    <>
      <PageHeader
        title="Transactions"
        actions={
          <>
            <TransactionsMenu filters={filters} />
            <Button onClick={() => transactionDialog.open()} className="max-md:hidden">
              <Plus />
              Add transaction
            </Button>
          </>
        }
      />
      <div className="grid gap-4">
        <TransactionFilters
          search={search}
          accounts={accounts.data?.data ?? []}
          categories={categories.data ?? []}
          onChange={handleFilterChange}
        />
        <Card
          className={cn('overflow-hidden transition-opacity', transactions.isPlaceholderData && 'opacity-60')}
          aria-busy={transactions.isPlaceholderData}
        >
          {transactions.isPending ? (
            <div className="grid gap-3 p-5" aria-busy>
              {[0, 1, 2, 3, 4].map((index) => (
                <Skeleton key={index} className="h-9" />
              ))}
            </div>
          ) : transactions.isError ? (
            <ErrorState error={transactions.error} onRetry={() => void transactions.refetch()} />
          ) : rows.length === 0 ? (
            hasFilters(search) || search.range !== 'all' ? (
              <EmptyState
                title="No transactions match"
                description="Try a longer date range or clear the filters."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void navigate({ search: { range: 'all' } })}
                  >
                    Show everything
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title="No transactions yet"
                action={<Button onClick={() => transactionDialog.open()}>Add transaction</Button>}
              />
            )
          ) : isMobile ? (
            <ul className="divide-y">
              {rows.map((transaction) => (
                <li key={transaction.id}>
                  <TransactionRow
                    transaction={transaction}
                    category={transaction.categoryId ? categoriesById.get(transaction.categoryId) : undefined}
                    accountName={accountsById.get(transaction.accountId)?.name}
                    toAccountName={
                      transaction.toAccountId ? accountsById.get(transaction.toAccountId)?.name : undefined
                    }
                    personName={
                      transaction.personId ? personsById.get(transaction.personId)?.name : undefined
                    }
                    timezone={timezone}
                    onSelect={() => transactionDialog.open({ transaction })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <TransactionTable
              transactions={rows}
              accountsById={accountsById}
              categoriesById={categoriesById}
              personsById={personsById}
              timezone={timezone}
              onEdit={(transaction) => transactionDialog.open({ transaction })}
              onDelete={(transaction) => deleteWithUndo(transaction.id)}
            />
          )}
        </Card>
        {transactions.hasNextPage ? (
          <Button
            variant="outline"
            className="justify-self-center"
            disabled={transactions.isFetchingNextPage}
            onClick={() => void transactions.fetchNextPage()}
          >
            {transactions.isFetchingNextPage ? <Spinner /> : null}
            Load more
          </Button>
        ) : null}
      </div>
    </>
  );
};
