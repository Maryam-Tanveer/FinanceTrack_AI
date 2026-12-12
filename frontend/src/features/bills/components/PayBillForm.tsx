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
import type { Schemas } from '@/lib/api-types';
import { formatCalendarDate, fromDateInput } from '@/lib/dates';
import { toAmountInput } from '@/lib/money';
import { usePayBill } from '../api';
import { payFormSchema, type Bill, type PayFormInput, type PayFormOutput } from '../lib';

interface PayBillFormProps {
  bill: Bill;
  accounts: Schemas['Account'][];
  currency: string;
  timezone: string;
  today: string;
  onDone: () => void;
}

/** Logs a payment as an expense and moves the bill to its next due date. */
export const PayBillForm = ({ bill, accounts, currency, timezone, today, onDone }: PayBillFormProps) => {
  const payBill = usePayBill();
  const defaultAccount = accounts.some((account) => account.id === bill.accountId)
    ? bill.accountId
    : accounts[0]?.id;
  const { register, handleSubmit, formState } = useForm<PayFormInput, unknown, PayFormOutput>({
    resolver: zodResolver(payFormSchema),
    defaultValues: { amount: toAmountInput(bill.amount), accountId: defaultAccount ?? '', date: today },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = async ({ amount, accountId, date }: PayFormOutput) => {
    try {
      const result = await payBill.mutateAsync({
        id: bill.id,
        body: { amount, accountId, occurredAt: fromDateInput(date, timezone) },
      });
      toast.success(`${bill.name} paid. Next due ${formatCalendarDate(result.bill.nextDueOn, timezone)}`);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <p className="text-13 text-muted-foreground">
        This adds an expense and moves {bill.name} to its next due date.
      </p>
      <Field label="Amount paid" error={errors.amount?.message}>
        {(control) => <MoneyInput {...control} currency={currency} {...register('amount')} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Paid from" error={errors.accountId?.message}>
          {(control) => (
            <NativeSelect {...control} {...register('accountId')}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Date" error={errors.date?.message}>
          {(control) => <Input {...control} type="date" {...register('date')} />}
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          Log payment
        </Button>
      </div>
    </form>
  );
};
