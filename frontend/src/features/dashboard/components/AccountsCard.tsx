import { Link } from '@tanstack/react-router';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccounts } from '@/features/accounts/api';
import { AccountIcon } from '@/features/accounts/components/AccountIcon';
import { ACCOUNT_TYPE_LABELS } from '@/features/accounts/lib';

export const AccountsCard = () => {
  const accounts = useAccounts();
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Accounts</CardTitle>
        <Button asChild variant="link" size="sm" className="text-13">
          <Link to="/accounts">Manage</Link>
        </Button>
      </CardHeader>
      <div className="py-3">
        {accounts.isPending ? (
          <div className="grid gap-3 px-5 py-2" aria-busy>
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-9" />
            ))}
          </div>
        ) : accounts.isError ? (
          <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />
        ) : (
          <ul>
            {accounts.data.data.map((account) => (
              <li key={account.id} className="flex items-center gap-3 px-5 py-2.5">
                <AccountIcon type={account.type} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{account.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {ACCOUNT_TYPE_LABELS[account.type]}
                  </span>
                </span>
                <Money amount={account.balance} currency={account.currency} className="text-sm" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
};
