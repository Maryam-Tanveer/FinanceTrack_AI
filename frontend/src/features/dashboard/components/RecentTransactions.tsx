import { Link } from '@tanstack/react-router';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccounts } from '@/features/accounts/api';
import { useCategories } from '@/features/categories/api';
import { usePersons } from '@/features/persons/api';
import { useRecentTransactions } from '@/features/transactions/api';
import { TransactionRow } from '@/features/transactions/components/TransactionRow';
import { byId } from '@/lib/collections';
import { useTransactionDialog } from '@/features/transactions/transaction-dialog-context';

export const RecentTransactions = ({ timezone }: { timezone: string }) => {
  const transactions = useRecentTransactions(6);
  const accounts = useAccounts(true);
  const categories = useCategories();
  const persons = usePersons();
  const transactionDialog = useTransactionDialog();
  const accountsById = byId(accounts.data?.data ?? []);
  const categoriesById = byId(categories.data ?? []);
  const personsById = byId(persons.data?.data ?? []);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Recent transactions</CardTitle>
        <Button asChild variant="link" size="sm" className="text-13">
          <Link to="/transactions">View all</Link>
        </Button>
      </CardHeader>
      <div className="py-3">
        {transactions.isPending ? (
          <div className="grid gap-3 px-5 py-2" aria-busy>
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-9" />
            ))}
          </div>
        ) : transactions.isError ? (
          <ErrorState error={transactions.error} onRetry={() => void transactions.refetch()} />
        ) : transactions.data.length === 0 ? (
          <EmptyState
            title="No transactions yet"
            action={
              <Button size="sm" onClick={() => transactionDialog.open()}>
                Add transaction
              </Button>
            }
          />
        ) : (
          <ul>
            {transactions.data.map((transaction) => (
              <li key={transaction.id}>
                <TransactionRow
                  transaction={transaction}
                  category={transaction.categoryId ? categoriesById.get(transaction.categoryId) : undefined}
                  accountName={accountsById.get(transaction.accountId)?.name}
                  toAccountName={
                    transaction.toAccountId ? accountsById.get(transaction.toAccountId)?.name : undefined
                  }
                  personName={transaction.personId ? personsById.get(transaction.personId)?.name : undefined}
                  timezone={timezone}
                  onSelect={() => transactionDialog.open({ transaction })}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
};
