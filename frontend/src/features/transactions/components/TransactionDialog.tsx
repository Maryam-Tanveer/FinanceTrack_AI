import { Link } from '@tanstack/react-router';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { useCategories } from '@/features/categories/api';
import { usePersons } from '@/features/persons/api';
import { PersonEntryForm } from '@/features/persons/components/PersonEntryForm';
import { isFormType, isPersonType } from '../lib';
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
  personId,
  amount,
}: TransactionDialogProps) => {
  const me = useMe();
  const accounts = useAccounts();
  const categories = useCategories();
  const persons = usePersons();
  const activeAccounts = accounts.data?.data.filter((account) => !account.archivedAt) ?? [];
  const close = () => onOpenChange(false);
  const personType = transaction ? transaction.type : type;
  const isPersonEntry = personType !== undefined && isPersonType(personType);
  // An archived person stays selectable on their own old entries.
  const pickablePersons =
    persons.data?.data.filter((person) => !person.archivedAt || person.id === transaction?.personId) ?? [];
  const noun = isPersonEntry ? 'entry' : 'transaction';

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={transaction ? `Edit ${noun}` : `Add ${noun}`}
    >
      {accounts.isPending || categories.isPending || persons.isPending ? (
        <div className="grid gap-4" aria-busy>
          <Skeleton className="h-8" />
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      ) : activeAccounts.length === 0 ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">Add an account first, then record its transactions.</p>
          <Button asChild onClick={close}>
            <Link to="/accounts">Go to accounts</Link>
          </Button>
        </div>
      ) : isPersonEntry ? (
        <PersonEntryForm
          key={transaction?.id ?? `new-${personType}-${personId ?? ''}-${amount ?? ''}`}
          persons={pickablePersons}
          accounts={activeAccounts}
          timezone={me.settings.timezone}
          currency={me.settings.currency}
          transaction={transaction}
          start={{ type: personType, personId, accountId, amount }}
          onDone={close}
          onCancel={close}
        />
      ) : (
        <TransactionForm
          // Remounting resets the form for each transaction.
          key={transaction?.id ?? `new-${type ?? ''}-${accountId ?? ''}`}
          accounts={activeAccounts}
          categories={categories.data ?? []}
          timezone={me.settings.timezone}
          currency={me.settings.currency}
          transaction={transaction}
          initialType={type && isFormType(type) ? type : undefined}
          initialAccountId={accountId}
          onDone={close}
          onCancel={close}
        />
      )}
    </ResponsiveDialog>
  );
};
