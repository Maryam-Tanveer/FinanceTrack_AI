import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api-error';
import { useCreatePerson, useDeletePerson, useForgetPerson, useUpdatePerson } from '../api';
import {
  isSettled,
  personFormDefaults,
  personFormSchema,
  type Person,
  type PersonFormInput,
  type PersonFormOutput,
} from '../lib';

interface PersonFormProps {
  person?: Person;
  /** Called with the saved person (the new one when adding), or nothing after a delete. */
  onDone: (person?: Person) => void | Promise<void>;
}

export const PersonForm = ({ person, onDone }: PersonFormProps) => {
  const createPerson = useCreatePerson();
  const updatePerson = useUpdatePerson();
  const deletePerson = useDeletePerson();
  const forgetPerson = useForgetPerson();
  const { register, handleSubmit, formState } = useForm<PersonFormInput, unknown, PersonFormOutput>({
    resolver: zodResolver(personFormSchema),
    defaultValues: personFormDefaults(person),
  });
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || updatePerson.isPending || deletePerson.isPending;

  const onSubmit = async (values: PersonFormOutput) => {
    try {
      if (person) {
        onDone(await updatePerson.mutateAsync({ id: person.id, body: values }));
        toast.success('Saved');
      } else {
        onDone(await createPerson.mutateAsync(values));
        toast.success(`${values.name} added`);
      }
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  // Awaited mutations, not mutate() callbacks: those are dropped if the dialog unmounts meanwhile.
  const handleArchive = async (archived: boolean) => {
    if (!person) return;
    try {
      const saved = await updatePerson.mutateAsync({ id: person.id, body: { archived } });
      toast.success(archived ? `${person.name} archived` : `${person.name} restored`);
      await onDone(saved);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!person) return;
    try {
      await deletePerson.mutateAsync(person.id);
      toast.success(`${person.name} deleted`);
      await onDone();
      forgetPerson(person.id);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} placeholder="e.g. Ali Khan" {...register('name')} />}
      </Field>
      <Field
        label="Other names"
        error={errors.aliases?.message}
        hint="Optional, separated by commas. Helps Quick add recognise them, e.g. Ali bhai."
      >
        {(control) => <Input {...control} {...register('aliases')} />}
      </Field>
      <Field label="Phone" error={errors.phone?.message} hint="Optional. Used to open a WhatsApp chat.">
        {(control) => (
          <Input {...control} type="tel" inputMode="tel" placeholder="0300 1234567" {...register('phone')} />
        )}
      </Field>
      <Field label="Note" error={errors.note?.message}>
        {(control) => <Textarea {...control} rows={2} placeholder="Optional" {...register('note')} />}
      </Field>
      {person && !person.archivedAt && !isSettled(person) ? (
        <p className="text-xs text-muted-foreground">Settle up before archiving, so no balance is hidden.</p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {person ? (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy || (!person.archivedAt && !isSettled(person))}
              onClick={() => void handleArchive(!person.archivedAt)}
            >
              {person.archivedAt ? 'Restore' : 'Archive'}
            </Button>
            <ConfirmButton
              confirmLabel="Delete for good?"
              disabled={isBusy}
              onConfirm={() => void handleDelete()}
            >
              Delete
            </ConfirmButton>
          </div>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={isBusy}>
          {isSubmitting ? <Spinner /> : null}
          {person ? 'Save changes' : 'Add person'}
        </Button>
      </div>
    </form>
  );
};
