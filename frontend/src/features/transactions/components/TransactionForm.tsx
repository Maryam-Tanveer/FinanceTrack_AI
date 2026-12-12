import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import type { Schemas } from '@/lib/api-types';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/money';
import { useCreateTransaction, useUpdateTransaction } from '../api';
import {
  FORM_TYPES,
  formDefaults,
  toTransactionBody,
  transactionFormSchema,
  TYPE_LABELS,
  type FormType,
  type Transaction,
  type TransactionFormInput,
  type TransactionFormOutput,
} from '../lib';

interface TransactionFormProps {
  accounts: Schemas['Account'][];
  categories: Schemas['Category'][];
  timezone: string;
  currency: string;
  /** Editing this transaction; creating a new one when absent. */
  transaction?: Transaction;
  initialType?: FormType;
  initialAccountId?: string;
  onDone: () => void;
  onCancel: () => void;
}

export const TransactionForm = ({
  accounts,
  categories,
  timezone,
  currency,
  transaction,
  initialType,
  initialAccountId,
  onDone,
  onCancel,
}: TransactionFormProps) => {
  const createTransaction = useCreateTransaction();
  const updateTransaction = useUpdateTransaction();
  const { control, register, handleSubmit, setValue, formState } = useForm<
    TransactionFormInput,
    unknown,
    TransactionFormOutput
  >({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: formDefaults(timezone, {
      transaction,
      type: initialType,
      accountId: initialAccountId ?? accounts[0]?.id,
    }),
  });
  const type = useWatch({ control, name: 'type' });
  const { errors, isSubmitting } = formState;
  const typeCategories = categories.filter((category) => category.type === type && !category.archivedAt);

  const onSubmit = async (values: TransactionFormOutput) => {
    const body = toTransactionBody(values, timezone, transaction);
    try {
      if (transaction) {
        await updateTransaction.mutateAsync({ id: transaction.id, body });
        toast.success('Transaction updated');
      } else {
        await createTransaction.mutateAsync({ ...body, source: 'WEB' });
        toast.success(`${TYPE_LABELS[values.type]} of ${formatMoney(values.amount, currency)} added`);
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <Segmented
            label="Transaction type"
            options={FORM_TYPES}
            value={field.value}
            onValueChange={(value) => {
              field.onChange(value);
              setValue('categoryId', '');
            }}
          />
        )}
      />
      <Field label="Amount" error={errors.amount?.message}>
        {(controlProps) => <MoneyInput {...controlProps} currency={currency} {...register('amount')} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={type === 'TRANSFER' ? 'From' : 'Account'} error={errors.accountId?.message}>
          {(controlProps) => (
            <NativeSelect {...controlProps} {...register('accountId')}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        {type === 'TRANSFER' ? (
          <Field label="To" error={errors.toAccountId?.message}>
            {(controlProps) => (
              <NativeSelect {...controlProps} {...register('toAccountId')}>
                <option value="">Choose an account</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        ) : (
          <Field label="Category">
            {(controlProps) => (
              <NativeSelect {...controlProps} {...register('categoryId')}>
                <option value="">No category</option>
                {typeCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        )}
      </div>
      <Field label="Date" error={errors.date?.message}>
        {(controlProps) => <Input {...controlProps} type="date" {...register('date')} />}
      </Field>
      <Field label="Note" error={errors.note?.message}>
        {(controlProps) => (
          <Textarea {...controlProps} rows={2} placeholder="Optional" {...register('note')} />
        )}
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          {transaction ? 'Save changes' : 'Add transaction'}
        </Button>
      </div>
    </form>
  );
};
