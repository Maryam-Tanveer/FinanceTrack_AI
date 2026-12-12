import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { useCreateAccount, useDeleteAccount, useUpdateAccount } from '../api';
import {
  ACCOUNT_TYPE_LABELS,
  ACCOUNT_TYPES,
  accountFormDefaults,
  accountFormSchema,
  type Account,
  type AccountFormInput,
  type AccountFormOutput,
} from '../lib';

interface AccountFormProps {
  account?: Account;
  currency: string;
  onDone: () => void;
}

export const AccountForm = ({ account, currency, onDone }: AccountFormProps) => {
  const createAccount = useCreateAccount();
  const updateAccount = useUpdateAccount();
  const deleteAccount = useDeleteAccount();
  const { register, handleSubmit, formState } = useForm<AccountFormInput, unknown, AccountFormOutput>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: accountFormDefaults(account),
  });
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || updateAccount.isPending || deleteAccount.isPending;

  const onSubmit = async (values: AccountFormOutput) => {
    try {
      if (account) {
        await updateAccount.mutateAsync({ id: account.id, body: values });
        toast.success('Account updated');
      } else {
        await createAccount.mutateAsync({ ...values, currency });
        toast.success(`${values.name} added`);
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleArchive = (archived: boolean) => {
    if (!account) return;
    updateAccount.mutate(
      { id: account.id, body: { archived } },
      {
        onSuccess: () => {
          toast.success(archived ? `${account.name} archived` : `${account.name} restored`);
          onDone();
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  const handleDelete = () => {
    if (!account) return;
    deleteAccount.mutate(account.id, {
      onSuccess: () => {
        toast.success(`${account.name} deleted`);
        onDone();
      },
      // Accounts with history can't be deleted; the server's message says to archive instead.
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} placeholder="e.g. Meezan Bank" {...register('name')} />}
      </Field>
      <Field label="Type">
        {(control) => (
          <NativeSelect {...control} {...register('type')}>
            {ACCOUNT_TYPES.map((type) => (
              <option key={type} value={type}>
                {ACCOUNT_TYPE_LABELS[type]}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field
        label="Opening balance"
        error={errors.openingBalance?.message}
        hint="What the account held before you started tracking it here."
      >
        {(control) => (
          <MoneyInput {...control} currency={account?.currency ?? currency} {...register('openingBalance')} />
        )}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {account ? (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => handleArchive(!account.archivedAt)}
            >
              {account.archivedAt ? 'Restore' : 'Archive'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={handleDelete}
              className="text-destructive hover:text-destructive"
            >
              Delete
            </Button>
          </div>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={isBusy}>
          {isSubmitting ? <Spinner /> : null}
          {account ? 'Save changes' : 'Add account'}
        </Button>
      </div>
    </form>
  );
};
