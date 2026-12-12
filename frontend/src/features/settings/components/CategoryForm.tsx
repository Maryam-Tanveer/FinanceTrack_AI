import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useCreateCategory, useDeleteCategory, useUpdateCategory } from '@/features/categories/api';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import { CATEGORY_ICON_NAMES } from '@/features/categories/icons';
import type { Schemas } from '@/lib/api-types';
import { errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';
import { categoryFormSchema, type CategoryFormValues } from '../lib';

type Category = Schemas['Category'];

interface CategoryFormProps {
  /** Editing this category; without it, a new one of `type` is created. */
  category?: Category;
  type: Category['type'];
  onDone: () => void;
}

export const CategoryForm = ({ category, type, onDone }: CategoryFormProps) => {
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const {
    register,
    handleSubmit,
    formState,
    control: formControl,
    setValue,
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: category?.name ?? '', icon: category?.icon ?? 'circle' },
  });
  const selectedIcon = useWatch({ control: formControl, name: 'icon' });

  const onSubmit = async (values: CategoryFormValues) => {
    try {
      if (category) await updateCategory.mutateAsync({ id: category.id, ...values });
      else await createCategory.mutateAsync({ ...values, type });
      toast.success(category ? 'Category saved' : 'Category added');
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const setArchived = async (archived: boolean) => {
    if (!category) return;
    try {
      await updateCategory.mutateAsync({ id: category.id, archived });
      toast.success(archived ? 'Category archived' : 'Category restored');
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const remove = async () => {
    if (!category) return;
    try {
      await deleteCategory.mutateAsync(category.id);
      toast.success('Category deleted');
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const isBusy = formState.isSubmitting || updateCategory.isPending || deleteCategory.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5">
      <Field label="Name" error={formState.errors.name?.message}>
        {(control) => <Input {...control} {...register('name')} autoComplete="off" />}
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Icon</legend>
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9">
          {CATEGORY_ICON_NAMES.map((icon) => (
            <button
              key={icon}
              type="button"
              aria-label={icon.replaceAll('-', ' ')}
              aria-pressed={selectedIcon === icon}
              onClick={() => setValue('icon', icon, { shouldDirty: true })}
              className={cn(
                'flex aspect-square items-center justify-center rounded-md border text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring',
                selectedIcon === icon && 'border-primary bg-accent text-foreground',
              )}
            >
              <CategoryIcon icon={icon} className="size-5" />
            </button>
          ))}
        </div>
      </fieldset>
      {category ? (
        <p className="text-xs text-muted-foreground">
          Archived categories keep their history but are not offered for new transactions. Only a category
          that was never used can be deleted.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1">
          {category ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void setArchived(!category.archivedAt)}
                disabled={isBusy}
              >
                {category.archivedAt ? 'Restore' : 'Archive'}
              </Button>
              <ConfirmButton
                confirmLabel="Delete for good?"
                onConfirm={() => void remove()}
                disabled={isBusy}
              >
                Delete
              </ConfirmButton>
            </>
          ) : null}
        </div>
        <Button type="submit" disabled={isBusy}>
          {formState.isSubmitting ? <Spinner /> : null}
          {category ? 'Save' : 'Add category'}
        </Button>
      </div>
    </form>
  );
};
