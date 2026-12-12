import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useCreateGoal } from '@/features/goals/api';
import { errorMessage } from '@/lib/api-error';
import { goalStepSchema, type GoalStepInput, type GoalStepOutput } from '../lib';

interface GoalStepProps {
  currency: string;
  onBack: () => void;
  /** Finishes onboarding; resolves when the user can enter the app. */
  onFinish: () => Promise<void>;
}

export const GoalStep = ({ currency, onBack, onFinish }: GoalStepProps) => {
  const createGoal = useCreateGoal();
  const { register, handleSubmit, formState } = useForm<GoalStepInput, unknown, GoalStepOutput>({
    resolver: zodResolver(goalStepSchema),
    defaultValues: { name: 'Emergency fund', targetAmount: '' },
  });
  const { errors, isSubmitting } = formState;

  const finish = async (save?: () => Promise<unknown>) => {
    try {
      await save?.();
      await onFinish();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const onSubmit = (values: GoalStepOutput) => finish(() => createGoal.mutateAsync(values));

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      <Field label="Goal" error={errors.name?.message}>
        {(control) => <Input {...control} {...register('name')} />}
      </Field>
      <Field label="Amount to save" error={errors.targetAmount?.message}>
        {(control) => <MoneyInput {...control} currency={currency} {...register('targetAmount')} />}
      </Field>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" disabled={isSubmitting} onClick={() => finish()}>
            Skip
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            Finish setup
          </Button>
        </div>
      </div>
    </form>
  );
};
