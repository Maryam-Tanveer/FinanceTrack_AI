import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import type { Schemas } from '@/lib/api-types';
import { useCreateBudget, useDeleteBudget, useUpdateBudget } from '../api';
import {
  ALERT_OPTIONS,
  budgetFormDefaults,
  budgetFormSchema,
  type Budget,
  type BudgetFormInput,
  type BudgetFormOutput,
} from '../lib';

interface BudgetFormProps {
  budget?: Budget;
  /** Categories that can get a new budget. */
  categories: Schemas['Category'][];
  currency: string;
  onDone: () => void;
}

export const BudgetForm = ({ budget, categories, currency, onDone }: BudgetFormProps) => {
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();
  const deleteBudget = useDeleteBudget();
  const { register, handleSubmit, formState } = useForm<BudgetFormInput, unknown, BudgetFormOutput>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: budgetFormDefaults(budget, categories[0]?.id),
  });
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || deleteBudget.isPending;

  const onSubmit = async ({ categoryId, amount, alertThresholdPct }: BudgetFormOutput) => {
    try {
      if (budget) {
        await updateBudget.mutateAsync({ id: budget.id, body: { amount, alertThresholdPct } });
        toast.success(`${budget.category.name} budget updated`);
      } else {
        await createBudget.mutateAsync({ categoryId, amount, alertThresholdPct });
        const name = categories.find((category) => category.id === categoryId)?.name ?? 'Budget';
        toast.success(`${name} budget added`);
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleDelete = () => {
    if (!budget) return;
    deleteBudget.mutate(budget.id, {
      onSuccess: () => {
        toast.success(`${budget.category.name} budget removed`);
        onDone();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Category" error={errors.categoryId?.message}>
        {(control) =>
          budget ? (
            <NativeSelect {...control} disabled value={budget.categoryId}>
              <option value={budget.categoryId}>{budget.category.name}</option>
            </NativeSelect>
          ) : (
            <NativeSelect {...control} {...register('categoryId')}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
          )
        }
      </Field>
      <Field label="Monthly limit" error={errors.amount?.message}>
        {(control) => <MoneyInput {...control} currency={currency} {...register('amount')} />}
      </Field>
      <Field label="Warn me at" hint="The budget shows as close to the limit from this point.">
        {(control) => (
          <NativeSelect {...control} {...register('alertThresholdPct')}>
            {ALERT_OPTIONS.map((pct) => (
              <option key={pct} value={pct}>
                {pct}% of the limit
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {budget ? (
          <ConfirmButton confirmLabel="Remove for good?" disabled={isBusy} onConfirm={handleDelete}>
            Remove budget
          </ConfirmButton>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={isBusy}>
          {isSubmitting ? <Spinner /> : null}
          {budget ? 'Save changes' : 'Add budget'}
        </Button>
      </div>
    </form>
  );
};
