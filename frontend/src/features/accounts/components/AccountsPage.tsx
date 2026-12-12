import { ArrowLeftRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { PageHeader } from '@/components/PageHeader';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMe } from '@/features/auth/api';
import { useTransactionDialog } from '@/features/transactions/transaction-dialog-context';
import { useAccounts } from '../api';
import { splitArchived, type Account } from '../lib';
import { AccountCard } from './AccountCard';
import { AccountForm } from './AccountForm';

export const AccountsPage = () => {
  const me = useMe();
  const accounts = useAccounts(true);
  const transactionDialog = useTransactionDialog();
  const [editing, setEditing] = useState<{ open: boolean; account?: Account }>({ open: false });
  const [isShowingArchived, setIsShowingArchived] = useState(false);
  const { active, archived } = splitArchived(accounts.data?.data ?? []);
  const totals = Object.entries(accounts.data?.totals ?? {});

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Cash, wallets, banks and cards. Balances update with every transaction."
        actions={
          <>
            <Button
              variant="outline"
              disabled={active.length < 2}
              onClick={() => transactionDialog.open({ type: 'TRANSFER' })}
            >
              <ArrowLeftRight />
              Transfer
            </Button>
            <Button onClick={() => setEditing({ open: true })}>
              <Plus />
              Add account
            </Button>
          </>
        }
      />
      {accounts.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy>
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : accounts.isError ? (
        <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />
      ) : active.length === 0 && archived.length === 0 ? (
        <EmptyState
          title="No accounts yet"
          action={<Button onClick={() => setEditing({ open: true })}>Add account</Button>}
        />
      ) : (
        <div className="grid gap-6">
          <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-13 text-muted-foreground">
            {totals.map(([currency, total]) => (
              <span key={currency}>
                Total{totals.length > 1 ? ` (${currency})` : ''}{' '}
                <Money
                  amount={total}
                  currency={currency}
                  className="ml-1 text-base font-semibold text-foreground"
                />
              </span>
            ))}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {active.map((account) => (
              <li key={account.id}>
                <AccountCard account={account} onEdit={() => setEditing({ open: true, account })} />
              </li>
            ))}
          </ul>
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
              {isShowingArchived ? (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {archived.map((account) => (
                    <li key={account.id}>
                      <AccountCard account={account} onEdit={() => setEditing({ open: true, account })} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
      <ResponsiveDialog
        open={editing.open}
        onOpenChange={(open) => setEditing((current) => ({ ...current, open }))}
        title={editing.account ? 'Edit account' : 'Add account'}
      >
        <AccountForm
          key={editing.account?.id ?? 'new'}
          account={editing.account}
          currency={me.settings.currency}
          onDone={() => setEditing((current) => ({ ...current, open: false }))}
        />
      </ResponsiveDialog>
    </>
  );
};
