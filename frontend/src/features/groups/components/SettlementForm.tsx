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
import { fromDateInput } from '@/lib/dates';
import { useAddSettlement } from '../api';
import {
  activeMembers,
  memberLabel,
  settlementFormDefaults,
  settlementFormSchema,
  type Group,
  type GroupTransfer,
  type SettlementFormInput,
  type SettlementFormOutput,
} from '../lib';

interface SettlementFormProps {
  group: Group;
  /** A suggested payment to start from. */
  transfer?: GroupTransfer;
  timezone: string;
  onDone: () => void;
}

/** Records money that changed hands outside the app (cash, JazzCash, a bank transfer). */
export const SettlementForm = ({ group, transfer, timezone, onDone }: SettlementFormProps) => {
  const addSettlement = useAddSettlement(group.id);
  const { register, handleSubmit, formState } = useForm<SettlementFormInput, unknown, SettlementFormOutput>({
    resolver: zodResolver(settlementFormSchema),
    defaultValues: settlementFormDefaults(group, transfer, timezone),
  });
  const { errors, isSubmitting } = formState;
  // Paying back someone who has left is allowed, so they stay in the "to" list while owed.
  const members = activeMembers(group.members);
  const recipients = [...members, ...group.members.filter((member) => member.leftAt && member.balance > 0)];

  const onSubmit = async ({ date, ...values }: SettlementFormOutput) => {
    try {
      await addSettlement.mutateAsync({ ...values, occurredAt: fromDateInput(date, timezone) });
      toast.success('Payment recorded');
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Who paid" error={errors.fromMemberId?.message}>
          {(field) => (
            <NativeSelect {...field} {...register('fromMemberId')}>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {memberLabel(member)}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Paid to" error={errors.toMemberId?.message}>
          {(field) => (
            <NativeSelect {...field} {...register('toMemberId')}>
              {recipients.map((member) => (
                <option key={member.id} value={member.id}>
                  {memberLabel(member)}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" error={errors.amount?.message}>
          {(field) => <MoneyInput {...field} currency={group.currency} {...register('amount')} />}
        </Field>
        <Field label="Date" error={errors.date?.message}>
          {(field) => <Input {...field} type="date" {...register('date')} />}
        </Field>
      </div>
      <Field label="Note" error={errors.note?.message}>
        {(field) => <Input {...field} placeholder="Optional, e.g. JazzCash" {...register('note')} />}
      </Field>
      <p className="text-xs text-muted-foreground">
        This only records the payment in the group. Send the money itself the way you usually do.
      </p>
      <div className="flex justify-end pt-1">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          Record payment
        </Button>
      </div>
    </form>
  );
};
