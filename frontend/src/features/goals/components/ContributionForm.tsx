import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/money';
import { useContributeToGoal } from '../api';
import {
  contributionAmount,
  CONTRIBUTION_DIRECTIONS,
  contributionSchema,
  type ContributionInput,
  type ContributionOutput,
  type Goal,
} from '../lib';

interface ContributionFormProps {
  goal: Goal;
  currency: string;
  onDone: () => void;
}

/** Add money to a goal or take some out. This only tracks the goal; balances don't change. */
export const ContributionForm = ({ goal, currency, onDone }: ContributionFormProps) => {
  const contribute = useContributeToGoal();
  const { control, register, handleSubmit, formState } = useForm<
    ContributionInput,
    unknown,
    ContributionOutput
  >({
    resolver: zodResolver(contributionSchema),
    defaultValues: { direction: 'add', amount: '' },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = async (values: ContributionOutput) => {
    try {
      const updated = await contribute.mutateAsync({ id: goal.id, amount: contributionAmount(values) });
      const money = formatMoney(values.amount, currency);
      if (updated.achievedAt && !goal.achievedAt) toast.success(`${goal.name} reached. Well done.`);
      else
        toast.success(
          values.direction === 'add' ? `Added ${money} to ${goal.name}` : `Took ${money} out of ${goal.name}`,
        );
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Controller
        control={control}
        name="direction"
        render={({ field }) => (
          <Segmented
            label="Add or take out"
            options={CONTRIBUTION_DIRECTIONS}
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
      <Field
        label="Amount"
        error={errors.amount?.message}
        hint={`Saved so far: ${formatMoney(goal.savedAmount, currency)} of ${formatMoney(goal.targetAmount, currency)}`}
      >
        {(controlProps) => <MoneyInput {...controlProps} currency={currency} {...register('amount')} />}
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          Save
        </Button>
      </div>
    </form>
  );
};
