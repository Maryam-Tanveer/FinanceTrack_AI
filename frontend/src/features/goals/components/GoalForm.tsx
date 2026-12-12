import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import type { Schemas } from '@/lib/api-types';
import { useCreateGoal, useDeleteGoal, useUpdateGoal } from '../api';
import {
  goalFormDefaults,
  goalFormSchema,
  toCreateGoalBody,
  toUpdateGoalBody,
  type Goal,
  type GoalFormInput,
  type GoalFormOutput,
} from '../lib';

interface GoalFormProps {
  goal?: Goal;
  accounts: Schemas['Account'][];
  currency: string;
  onDone: () => void;
}

export const GoalForm = ({ goal, accounts, currency, onDone }: GoalFormProps) => {
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();
  const { register, handleSubmit, formState } = useForm<GoalFormInput, unknown, GoalFormOutput>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: goalFormDefaults(goal),
  });
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || updateGoal.isPending || deleteGoal.isPending;

  const onSubmit = async (values: GoalFormOutput) => {
    try {
      if (goal) {
        await updateGoal.mutateAsync({ id: goal.id, body: toUpdateGoalBody(values) });
        toast.success('Goal updated');
      } else {
        await createGoal.mutateAsync(toCreateGoalBody(values));
        toast.success(`${values.name} added`);
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleArchive = (archived: boolean) => {
    if (!goal) return;
    updateGoal.mutate(
      { id: goal.id, body: { archived } },
      {
        onSuccess: () => {
          toast.success(archived ? `${goal.name} archived` : `${goal.name} restored`);
          onDone();
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  const handleDelete = () => {
    if (!goal) return;
    deleteGoal.mutate(goal.id, {
      onSuccess: () => {
        toast.success(`${goal.name} deleted`);
        onDone();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} placeholder="e.g. Emergency fund" {...register('name')} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Target" error={errors.targetAmount?.message}>
          {(control) => <MoneyInput {...control} currency={currency} {...register('targetAmount')} />}
        </Field>
        {goal ? null : (
          <Field label="Already saved" error={errors.savedAmount?.message}>
            {(control) => (
              <MoneyInput {...control} currency={currency} placeholder="0" {...register('savedAmount')} />
            )}
          </Field>
        )}
        <Field
          label="Target date"
          error={errors.targetDate?.message}
          hint="Optional. Shows how much to save each month."
        >
          {(control) => <Input {...control} type="date" {...register('targetDate')} />}
        </Field>
        <Field label="Kept in" hint="Optional. The account you save it in.">
          {(control) => (
            <NativeSelect {...control} {...register('accountId')}>
              <option value="">Not set</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {goal ? (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => handleArchive(!goal.archivedAt)}
            >
              {goal.archivedAt ? 'Restore' : 'Archive'}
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
          {goal ? 'Save changes' : 'Add goal'}
        </Button>
      </div>
    </form>
  );
};
