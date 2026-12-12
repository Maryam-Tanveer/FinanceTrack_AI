import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Money } from '@/components/Money';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { byId } from '@/lib/collections';
import { cn } from '@/lib/cn';
import { currencySymbol, formatMoney, parseMoneyInput } from '@/lib/money';
import { useDeleteExpense, useSaveExpense } from '../api';
import {
  activeMembers,
  expenseFormDefaults,
  expenseFormSchema,
  formatPercent,
  memberLabel,
  previewSplit,
  SPLIT_METHOD_OPTIONS,
  toExpenseBody,
  type ExpenseFormInput,
  type ExpenseFormOutput,
  type Group,
  type GroupExpense,
  type SplitMethod,
} from '../lib';

interface ExpenseFormProps {
  group: Group;
  expense?: GroupExpense;
  timezone: string;
  onDone: () => void;
}

const VALUE_PLACEHOLDER: Record<SplitMethod, string> = {
  EQUAL: '',
  EXACT: '0',
  PERCENTAGE: '0',
  SHARES: '1',
};
const VALUE_NAME: Record<SplitMethod, string> = {
  EQUAL: '',
  EXACT: 'amount',
  PERCENTAGE: 'percentage',
  SHARES: 'shares',
};
const VALUE_SUFFIX: Record<SplitMethod, string> = { EQUAL: '', EXACT: '', PERCENTAGE: '%', SHARES: 'x' };

/** What is left to assign, under the split: "Rs 500 left", "20% left", "Rs 200 too much". */
const remainingText = (method: SplitMethod, remaining: number, currency: string): string => {
  const over = remaining < 0;
  const size = Math.abs(remaining);
  const amount = method === 'PERCENTAGE' ? formatPercent(size) : formatMoney(size, currency);
  return over ? `${amount} too much` : `${amount} left to assign`;
};

export const ExpenseForm = ({ group, expense, timezone, onDone }: ExpenseFormProps) => {
  const saveExpense = useSaveExpense(group.id);
  const deleteExpense = useDeleteExpense(group.id);
  const { register, handleSubmit, control, setValue, formState, setError } = useForm<
    ExpenseFormInput,
    unknown,
    ExpenseFormOutput
  >({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: expenseFormDefaults(group, expense, timezone),
  });
  const { fields } = useFieldArray({ control, name: 'rows' });
  const [amountInput, method, rows] = useWatch({ control, name: ['amount', 'splitMethod', 'rows'] });
  const amount = parseMoneyInput(amountInput);
  const preview = previewSplit(amount, method, rows);
  const membersById = byId(group.members);
  const payers = activeMembers(group.members);
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || deleteExpense.isPending;

  const changeMethod = (next: SplitMethod) => {
    setValue('splitMethod', next);
    // Values mean something different per method, so each switch starts fresh.
    rows.forEach((_, index) => setValue(`rows.${index}.value`, next === 'SHARES' ? '1' : ''));
  };

  const onSubmit = async (values: ExpenseFormOutput) => {
    const result = toExpenseBody(values, timezone, expense?.occurredAt);
    if ('error' in result) {
      setError('rows', { message: result.error });
      return;
    }
    try {
      await saveExpense.mutateAsync({ expenseId: expense?.id, body: result.body });
      toast.success(expense ? 'Expense saved' : 'Expense added');
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!expense) return;
    try {
      await deleteExpense.mutateAsync(expense.id);
      toast.success('Expense deleted');
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const splitMessage =
    preview.remaining !== null && preview.remaining !== 0
      ? remainingText(method, preview.remaining, group.currency)
      : formState.isSubmitted
        ? (preview.error ?? errors.rows?.message)
        : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="What for" error={errors.description?.message}>
        {(field) => <Input {...field} placeholder="e.g. Dinner, Hotel, Fuel" {...register('description')} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" error={errors.amount?.message}>
          {(field) => <MoneyInput {...field} currency={group.currency} {...register('amount')} />}
        </Field>
        <Field label="Date" error={errors.date?.message}>
          {(field) => <Input {...field} type="date" {...register('date')} />}
        </Field>
      </div>
      <Field label="Paid by" error={errors.paidByMemberId?.message}>
        {(field) => (
          <NativeSelect {...field} {...register('paidByMemberId')}>
            {payers.map((member) => (
              <option key={member.id} value={member.id}>
                {memberLabel(member)}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>

      <fieldset className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <legend className="text-13 font-medium">Split</legend>
          <Controller
            control={control}
            name="splitMethod"
            render={({ field }) => (
              <Segmented
                label="How to split"
                value={field.value}
                onValueChange={changeMethod}
                options={SPLIT_METHOD_OPTIONS}
              />
            )}
          />
        </div>
        <ul className="divide-y rounded-md border">
          {fields.map((row, index) => {
            const member = membersById.get(row.memberId);
            const isIncluded = rows[index]?.included ?? false;
            const share = preview.shares.get(row.memberId);
            return (
              <li key={row.id} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                <Controller
                  control={control}
                  name={`rows.${index}.included`}
                  render={({ field }) => (
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(checked === true)}
                      aria-label={`Include ${memberLabel(member)}`}
                    />
                  )}
                />
                <span
                  className={cn('min-w-0 flex-1 truncate text-sm', !isIncluded && 'text-muted-foreground')}
                >
                  {memberLabel(member)}
                  {member?.leftAt ? <span className="text-xs text-muted-foreground"> (left)</span> : null}
                </span>
                {method !== 'EQUAL' && isIncluded ? (
                  <div className="flex w-28 items-center gap-1">
                    {method === 'EXACT' ? (
                      <span className="text-13 text-muted-foreground">{currencySymbol(group.currency)}</span>
                    ) : null}
                    <Input
                      aria-label={`${member?.isYou ? 'Your' : `${memberLabel(member)}'s`} ${VALUE_NAME[method]}`}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={VALUE_PLACEHOLDER[method]}
                      className="h-8 text-right tabular-nums"
                      {...register(`rows.${index}.value`)}
                    />
                    {VALUE_SUFFIX[method] ? (
                      <span className="text-13 text-muted-foreground">{VALUE_SUFFIX[method]}</span>
                    ) : null}
                  </div>
                ) : null}
                {method !== 'EXACT' ? (
                  <span className="w-24 text-right text-13 text-muted-foreground">
                    {isIncluded && share !== undefined ? (
                      <Money amount={share} currency={group.currency} />
                    ) : (
                      '-'
                    )}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        {splitMessage ? (
          <p
            role={formState.isSubmitted ? 'alert' : undefined}
            className={cn(
              'text-xs',
              formState.isSubmitted && preview.error ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {splitMessage}
          </p>
        ) : null}
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {expense ? (
          <ConfirmButton
            confirmLabel="Delete for everyone?"
            disabled={isBusy}
            onConfirm={() => void handleDelete()}
          >
            Delete
          </ConfirmButton>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={isBusy}>
          {isSubmitting ? <Spinner /> : null}
          {expense ? 'Save changes' : 'Add expense'}
        </Button>
      </div>
    </form>
  );
};
