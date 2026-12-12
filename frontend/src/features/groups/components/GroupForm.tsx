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
import { useCreateGroup, useDeleteGroup, useUpdateGroup } from '../api';
import { groupFormSchema, type Group, type GroupFormInput, type GroupFormOutput } from '../lib';

interface GroupFormProps {
  group?: Group;
  /** Called with the saved group, or nothing after it was deleted. */
  onDone: (group?: Group) => void | Promise<void>;
}

/** Creating a group, or (owner and admins) renaming, archiving and deleting one. */
export const GroupForm = ({ group, onDone }: GroupFormProps) => {
  const createGroup = useCreateGroup();
  const updateGroup = useUpdateGroup(group?.id ?? '');
  const deleteGroup = useDeleteGroup(group?.id ?? '');
  const { register, handleSubmit, formState } = useForm<GroupFormInput, unknown, GroupFormOutput>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: { name: group?.name ?? '', description: group?.description ?? '' },
  });
  const { errors, isSubmitting } = formState;
  const isBusy = isSubmitting || updateGroup.isPending || deleteGroup.isPending;
  const isSettled = group ? group.transfers.length === 0 : true;

  const onSubmit = async (values: GroupFormOutput) => {
    try {
      if (group) {
        await onDone(await updateGroup.mutateAsync(values));
        toast.success('Saved');
      } else {
        await onDone(await createGroup.mutateAsync(values));
        toast.success(`${values.name} created`);
      }
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleArchive = async (archived: boolean) => {
    if (!group) return;
    try {
      const saved = await updateGroup.mutateAsync({ archived });
      toast.success(archived ? `${group.name} archived` : `${group.name} restored`);
      await onDone(saved);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!group) return;
    try {
      await deleteGroup.mutateAsync(undefined);
      toast.success(`${group.name} deleted`);
      await onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} placeholder="e.g. Hunza trip, Flat 4B" {...register('name')} />}
      </Field>
      <Field label="Description" error={errors.description?.message}>
        {(control) => <Textarea {...control} rows={2} placeholder="Optional" {...register('description')} />}
      </Field>
      {group && group.myRole === 'OWNER' && !isSettled ? (
        <p className="text-xs text-muted-foreground">
          A group can be deleted once everyone is settled up. Until then, archive it.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {group ? (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => void handleArchive(!group.archivedAt)}
            >
              {group.archivedAt ? 'Restore' : 'Archive'}
            </Button>
            {group.myRole === 'OWNER' ? (
              <ConfirmButton
                confirmLabel="Delete for everyone?"
                disabled={isBusy || !isSettled}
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
          {group ? 'Save changes' : 'Create group'}
        </Button>
      </div>
    </form>
  );
};
