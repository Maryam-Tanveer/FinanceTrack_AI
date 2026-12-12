import { Link } from '@tanstack/react-router';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { useCategories } from '@/features/categories/api';
import { isFormType, TYPE_LABELS } from '../lib';
import type { TransactionDialogOptions } from '../transaction-dialog-context';
import { TransactionForm } from './TransactionForm';

interface TransactionDialogProps extends TransactionDialogOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Add or edit a transaction, as a dialog (desktop) or bottom sheet (phone). */
export const TransactionDialog = ({
  open,
  onOpenChange,
  transaction,
  type,
  accountId,
}: TransactionDialogProps) => {
  const me = useMe();
  const accounts = useAccounts();
  const categories = useCategories();
  const activeAccounts = accounts.data?.data.filter((account) => !account.archivedAt) ?? [];
  const close = () => onOpenChange(false);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={transaction ? 'Edit transaction' : 'Add transaction'}
    >
      {accounts.isPending || categories.isPending ? (
        <div className="grid gap-4" aria-busy>
          <Skeleton className="h-8" />
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      ) : transaction && !isFormType(transaction.type) ? (
        <p className="text-sm text-muted-foreground">
          {TYPE_LABELS[transaction.type]} entries are edited from the People screen, which arrives in the next
          update.
        </p>
      ) : activeAccounts.length === 0 ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">Add an account first, then record its transactions.</p>
          <Button asChild onClick={close}>
            <Link to="/accounts">Go to accounts</Link>
          </Button>
        </div>
      ) : (
        <TransactionForm
          // Remounting resets the form for each transaction.
          key={transaction?.id ?? `new-${type ?? ''}-${accountId ?? ''}`}
          accounts={activeAccounts}
          categories={categories.data ?? []}
          timezone={me.settings.timezone}
          currency={me.settings.currency}
          transaction={transaction}
          initialType={type}
          initialAccountId={accountId}
          onDone={close}
          onCancel={close}
        />
      )}
    </ResponsiveDialog>
  );
};
