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
import { useCreateTransaction, useUpdateTransaction } from '@/features/transactions/api';
import { PERSON_TYPES, personEntryLabel, type Transaction } from '@/features/transactions/lib';
import { errorMessage } from '@/lib/api-error';
import type { Schemas } from '@/lib/api-types';
import { formatMoney } from '@/lib/money';
import {
  PERSON_TYPE_HINTS,
  personEntryDefaults,
  personEntrySchema,
  toPersonEntryBody,
  type Person,
  type PersonEntryInput,
  type PersonEntryOutput,
  type PersonEntryStart,
} from '../lib';

interface PersonEntryFormProps {
  persons: Person[];
  accounts: Schemas['Account'][];
  timezone: string;
  currency: string;
  /** Editing this entry; a new one when absent. */
  transaction?: Transaction;
  start?: PersonEntryStart;
  onDone: () => void;
  onCancel: () => void;
}

/** Money lent, borrowed, collected or repaid: one entry in a person's ledger. */
export const PersonEntryForm = ({
  persons,
  accounts,
  timezone,
  currency,
  transaction,
  start,
  onDone,
  onCancel,
}: PersonEntryFormProps) => {
  const createTransaction = useCreateTransaction();
  const updateTransaction = useUpdateTransaction();
  const { control, register, handleSubmit, formState } = useForm<
    PersonEntryInput,
    unknown,
    PersonEntryOutput
  >({
    resolver: zodResolver(personEntrySchema),
    defaultValues: personEntryDefaults(timezone, {
      transaction,
      ...start,
      personId: start?.personId ?? (persons.length === 1 ? persons[0]?.id : undefined),
      accountId: start?.accountId ?? accounts[0]?.id,
    }),
  });
  const type = useWatch({ control, name: 'type' });
  const { errors, isSubmitting } = formState;
  const isIncoming = type === 'BORROW' || type === 'DEBT_COLLECTED';

  const onSubmit = async (values: PersonEntryOutput) => {
    const body = toPersonEntryBody(values, timezone, transaction);
    const name = persons.find((person) => person.id === values.personId)?.name ?? 'them';
    try {
      if (transaction) {
        await updateTransaction.mutateAsync({ id: transaction.id, body });
        toast.success('Entry updated');
      } else {
        await createTransaction.mutateAsync({ ...body, source: 'WEB' });
        toast.success(`${personEntryLabel(values.type, name)}: ${formatMoney(values.amount, currency)}`);
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <div className="grid gap-1.5">
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <Segmented
              label="Entry type"
              options={PERSON_TYPES}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
        <p className="text-xs text-muted-foreground">{PERSON_TYPE_HINTS[type]}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Person" error={errors.personId?.message}>
          {(controlProps) => (
            <NativeSelect {...controlProps} {...register('personId')}>
              <option value="">Choose a person</option>
              {persons.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Amount" error={errors.amount?.message}>
          {(controlProps) => <MoneyInput {...controlProps} currency={currency} {...register('amount')} />}
        </Field>
        <Field label={isIncoming ? 'Into account' : 'From account'} error={errors.accountId?.message}>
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
        <Field label="Date" error={errors.date?.message}>
          {(controlProps) => <Input {...controlProps} type="date" {...register('date')} />}
        </Field>
      </div>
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
          {transaction ? 'Save changes' : 'Add entry'}
        </Button>
      </div>
    </form>
  );
};
