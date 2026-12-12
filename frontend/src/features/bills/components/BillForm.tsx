import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import type { Schemas } from '@/lib/api-types';
import { useCreateBill, useDeleteBill, useUpdateBill } from '../api';
import {
  billFormDefaults,
  billFormSchema,
  defaultBillCategoryId,
  FREQUENCY_OPTIONS,
  REMIND_LABELS,
  REMIND_OPTIONS,
  type Bill,
  type BillFormInput,
  type BillFormOutput,
} from '../lib';

interface BillFormProps {
  bill?: Bill;
  accounts: Schemas['Account'][];
  categories: Schemas['Category'][];
  currency: string;
  /** Today in the user's timezone (yyyy-MM-dd), the default due date. */
  today: string;
  onDone: () => void;
}

export const BillForm = ({ bill, accounts, categories, currency, today, onDone }: BillFormProps) => {
  const autoLogId = useId();
  const createBill = useCreateBill();
  const updateBill = useUpdateBill();
  const deleteBill = useDeleteBill();
  const expenseCategories = categories.filter(
    (category) => category.type === 'EXPENSE' && !category.archivedAt,
  );
  const { register, handleSubmit, formState, control } = useForm<BillFormInput, unknown, BillFormOutput>({
    resolver: zodResolver(billFormSchema),
    defaultValues: {
      ...billFormDefaults(bill, today),
      ...(bill ? {} : { categoryId: defaultBillCategoryId(categories) }),
    },
  });
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || updateBill.isPending || deleteBill.isPending;

  const onSubmit = async (values: BillFormOutput) => {
    try {
      if (bill) {
        await updateBill.mutateAsync({ id: bill.id, body: values });
        toast.success('Bill updated');
      } else {
        await createBill.mutateAsync(values);
        toast.success(`${values.name} added`);
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handlePause = (isActive: boolean) => {
    if (!bill) return;
    updateBill.mutate(
      { id: bill.id, body: { isActive } },
      {
        onSuccess: () => {
          toast.success(isActive ? `${bill.name} resumed` : `${bill.name} paused`);
          onDone();
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  const handleDelete = () => {
    if (!bill) return;
    deleteBill.mutate(bill.id, {
      onSuccess: () => {
        toast.success(`${bill.name} deleted. Payments already logged are kept.`);
        onDone();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name?.message}>
        {(control) => (
          <Input {...control} placeholder="e.g. K-Electric, rent, PTCL internet" {...register('name')} />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Usual amount" error={errors.amount?.message}>
          {(control) => <MoneyInput {...control} currency={currency} {...register('amount')} />}
        </Field>
        <Field label="Repeats">
          {(control) => (
            <NativeSelect {...control} {...register('frequency')}>
              {FREQUENCY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Next due" error={errors.nextDueOn?.message}>
          {(control) => <Input {...control} type="date" {...register('nextDueOn')} />}
        </Field>
        <Field label="Remind me">
          {(control) => (
            <NativeSelect {...control} {...register('remindDaysBefore')}>
              {REMIND_OPTIONS.map((days) => (
                <option key={days} value={days}>
                  {REMIND_LABELS[days]}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Usually paid from" error={errors.accountId?.message}>
          {(control) => (
            <NativeSelect {...control} {...register('accountId')}>
              <option value="">Ask each time</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Category">
          {(control) => (
            <NativeSelect {...control} {...register('categoryId')}>
              <option value="">No category</option>
              {expenseCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>
      <Controller
        control={control}
        name="autoLog"
        render={({ field }) => (
          <div className="flex items-start gap-3 rounded-md border p-3">
            <Checkbox
              id={autoLogId}
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              aria-describedby={`${autoLogId}-hint`}
              className="mt-0.5"
            />
            <div className="grid gap-0.5">
              <label htmlFor={autoLogId} className="text-sm font-medium">
                Log it automatically
              </label>
              <p id={`${autoLogId}-hint`} className="text-xs text-muted-foreground">
                On the morning it is due, from the account above. You get a message when it is logged, and can
                still edit or delete it.
              </p>
            </div>
          </div>
        )}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {bill ? (
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" disabled={isBusy} onClick={() => handlePause(!bill.isActive)}>
              {bill.isActive ? 'Pause' : 'Resume'}
            </Button>
            <ConfirmButton confirmLabel="Delete for good?" disabled={isBusy} onConfirm={handleDelete}>
              Delete
            </ConfirmButton>
          </div>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={isBusy}>
          {isSubmitting ? <Spinner /> : null}
          {bill ? 'Save changes' : 'Add bill'}
        </Button>
      </div>
    </form>
  );
};
