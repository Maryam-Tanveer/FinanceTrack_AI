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
import { Textarea } from '@/components/ui/textarea';
import { useMe } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';
import { toDateInput } from '@/lib/dates';
import { useCreateKameti, useDeleteKameti, useUpdateKameti } from '../api';
import {
  kametiChanges,
  kametiFormDefaults,
  kametiFormSchema,
  type Kameti,
  type KametiFormInput,
  type KametiFormOutput,
} from '../lib';

interface KametiFormProps {
  kameti?: Kameti;
  /** Called with the saved kameti, or nothing after it was deleted. */
  onDone: (kameti?: Kameti) => void | Promise<void>;
}

/** Starting a kameti, or (organizer) changing, cancelling and deleting one. */
export const KametiForm = ({ kameti, onDone }: KametiFormProps) => {
  const { currency: myCurrency, timezone } = useMe().settings;
  const createKameti = useCreateKameti();
  const updateKameti = useUpdateKameti(kameti?.id ?? '');
  const deleteKameti = useDeleteKameti(kameti?.id ?? '');
  const { register, handleSubmit, formState } = useForm<KametiFormInput, unknown, KametiFormOutput>({
    resolver: zodResolver(kametiFormSchema),
    defaultValues: kametiFormDefaults(kameti, toDateInput(new Date(), timezone)),
  });
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || updateKameti.isPending || deleteKameti.isPending;
  const isLocked = Boolean(kameti?.started);
  const currency = kameti?.currency ?? myCurrency;
  // A running kameti that has started must be cancelled before it can be deleted.
  const canDelete = kameti ? !kameti.started || kameti.status !== 'ACTIVE' : false;

  const onSubmit = async (values: KametiFormOutput) => {
    try {
      if (kameti) {
        await onDone(await updateKameti.mutateAsync(kametiChanges(kameti, values)));
        toast.success('Saved');
      } else {
        await onDone(await createKameti.mutateAsync(values));
        toast.success(`${values.name} created`);
      }
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const setCancelled = async (cancelled: boolean) => {
    if (!kameti) return;
    try {
      const saved = await updateKameti.mutateAsync({ cancelled });
      toast.success(cancelled ? `${kameti.name} cancelled` : `${kameti.name} restored`);
      await onDone(saved);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!kameti) return;
    try {
      await deleteKameti.mutateAsync(undefined);
      toast.success(`${kameti.name} deleted`);
      await onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name?.message}>
        {(control) => (
          <Input {...control} placeholder="e.g. Office kameti, Family committee" {...register('name')} />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Each person pays" error={errors.contributionAmount?.message}>
          {(control) => (
            <MoneyInput
              {...control}
              currency={currency}
              disabled={isLocked}
              {...register('contributionAmount')}
            />
          )}
        </Field>
        <Field label="Every" error={errors.frequency?.message}>
          {(control) => (
            <NativeSelect {...control} disabled={isLocked} {...register('frequency')}>
              <option value="MONTHLY">Month</option>
              <option value="WEEKLY">Week</option>
            </NativeSelect>
          )}
        </Field>
      </div>
      <Field
        label="First due date"
        hint="Each round is due on the same day every month (or week) after this."
        error={errors.startDate?.message}
      >
        {(control) => <Input {...control} type="date" disabled={isLocked} {...register('startDate')} />}
      </Field>
      <Field label="Description" error={errors.description?.message}>
        {(control) => <Textarea {...control} rows={2} placeholder="Optional" {...register('description')} />}
      </Field>
      {isLocked ? (
        <p className="text-xs text-muted-foreground">
          Money has been paid in, so the amount and dates are fixed: every pot depends on them.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {kameti ? (
          <div className="flex gap-1">
            {kameti.status === 'ACTIVE' && kameti.started ? (
              <ConfirmButton
                confirmLabel="Cancel for everyone?"
                disabled={isBusy}
                onConfirm={() => void setCancelled(true)}
              >
                Cancel kameti
              </ConfirmButton>
            ) : null}
            {kameti.status === 'CANCELLED' ? (
              <Button variant="ghost" size="sm" disabled={isBusy} onClick={() => void setCancelled(false)}>
                Restore
              </Button>
            ) : null}
            {canDelete ? (
              <ConfirmButton
                confirmLabel="Delete for everyone?"
                disabled={isBusy}
                onConfirm={() => void handleDelete()}
              >
                Delete
              </ConfirmButton>
            ) : null}
          </div>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={isBusy}>
          {isSubmitting ? <Spinner /> : null}
          {kameti ? 'Save changes' : 'Create kameti'}
        </Button>
      </div>
    </form>
  );
};
