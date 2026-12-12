import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useCreateAccount } from '@/features/accounts/api';
import { ACCOUNT_SUGGESTIONS, withoutExisting } from '@/features/accounts/lib';
import { accountsQueryOptions } from '@/features/accounts/queries';
import { errorMessage } from '@/lib/api-error';
import {
  accountsStepSchema,
  selectedAccounts,
  type AccountsStepInput,
  type AccountsStepOutput,
} from '../lib';
import { AccountDraftRow } from './AccountDraftRow';

interface AccountsStepProps {
  currency: string;
  onBack: () => void;
  onDone: () => void;
}

const SUGGESTED_ROWS: AccountsStepInput['accounts'] = ACCOUNT_SUGGESTIONS.map((suggestion, index) => ({
  ...suggestion,
  isSelected: index === 0,
  openingBalance: '',
}));

export const AccountsStep = ({ currency, onBack, onDone }: AccountsStepProps) => {
  const queryClient = useQueryClient();
  const createAccount = useCreateAccount();
  const { control, register, handleSubmit, formState } = useForm<
    AccountsStepInput,
    unknown,
    AccountsStepOutput
  >({
    resolver: zodResolver(accountsStepSchema),
    defaultValues: { accounts: SUGGESTED_ROWS },
  });
  const { fields, append } = useFieldArray({ control, name: 'accounts' });
  const { errors, isSubmitting } = formState;

  const onSubmit = async (values: AccountsStepOutput) => {
    try {
      // Accounts saved by an earlier attempt are skipped, so "Continue" is safe to press again.
      const existing = (await queryClient.fetchQuery(accountsQueryOptions())).data;
      for (const account of withoutExisting(selectedAccounts(values, currency), existing)) {
        await createAccount.mutateAsync(account);
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      {errors.accounts?.root?.message || errors.accounts?.message ? (
        <Alert variant="destructive">{errors.accounts.root?.message ?? errors.accounts.message}</Alert>
      ) : null}
      <ul className="divide-y rounded-lg border px-4">
        {fields.map((field, index) => (
          <AccountDraftRow
            key={field.id}
            index={index}
            control={control}
            register={register}
            currency={currency}
            isCustom={index >= SUGGESTED_ROWS.length}
            name={field.name}
            error={
              errors.accounts?.[index]?.openingBalance?.message ?? errors.accounts?.[index]?.name?.message
            }
          />
        ))}
      </ul>
      <Button
        variant="ghost"
        size="sm"
        className="justify-self-start"
        onClick={() =>
          append({ isSelected: true, name: '', type: 'BANK', institution: null, openingBalance: '' })
        }
      >
        <Plus />
        Add another account
      </Button>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          Continue
        </Button>
      </div>
    </form>
  );
};
