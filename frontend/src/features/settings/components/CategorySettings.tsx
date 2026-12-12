import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { useAllCategories } from '@/features/categories/api';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import type { Schemas } from '@/lib/api-types';
import { splitArchived } from '../lib';
import { CategoryForm } from './CategoryForm';

type Category = Schemas['Category'];
type CategoryType = Category['type'];

const TYPES = [
  { value: 'EXPENSE', label: 'Spending' },
  { value: 'INCOME', label: 'Income' },
] as const satisfies readonly { value: CategoryType; label: string }[];

type Editing = { kind: 'new' } | { kind: 'edit'; category: Category } | null;

const CategoryList = ({ items, onEdit }: { items: Category[]; onEdit: (category: Category) => void }) => (
  <Card className="overflow-hidden">
    <ul className="divide-y">
      {items.map((category) => (
        <li key={category.id}>
          <button
            type="button"
            onClick={() => onEdit(category)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <CategoryIcon icon={category.icon} />
            </span>
            <span className="min-w-0 flex-1 truncate">{category.name}</span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  </Card>
);

export const CategorySettings = () => {
  const categories = useAllCategories();
  const [type, setType] = useState<CategoryType>('EXPENSE');
  const [editing, setEditing] = useState<Editing>(null);
  const [isShowingArchived, setIsShowingArchived] = useState(false);
  const { active, archived } = splitArchived(
    (categories.data ?? []).filter((category) => category.type === type),
  );
  const close = () => setEditing(null);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Categories</h2>
          <p className="text-13 text-muted-foreground">
            Used to group transactions, set budgets and suggest a category in Quick add.
          </p>
        </div>
        <Button onClick={() => setEditing({ kind: 'new' })}>
          <Plus />
          Add category
        </Button>
      </div>
      <Segmented
        label="Category type"
        value={type}
        onValueChange={setType}
        options={TYPES}
        className="justify-self-start"
      />
      {categories.isPending ? (
        <Skeleton className="h-64 rounded-lg" />
      ) : categories.isError ? (
        <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />
      ) : (
        <div className="grid gap-4">
          {active.length ? (
            <CategoryList items={active} onEdit={(category) => setEditing({ kind: 'edit', category })} />
          ) : (
            <p className="text-sm text-muted-foreground">No categories of this kind yet.</p>
          )}
          {archived.length ? (
            <div className="grid gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="justify-self-start"
                onClick={() => setIsShowingArchived(!isShowingArchived)}
              >
                {isShowingArchived ? 'Hide' : 'Show'} archived ({archived.length})
              </Button>
              {isShowingArchived ? (
                <CategoryList
                  items={archived}
                  onEdit={(category) => setEditing({ kind: 'edit', category })}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      )}
      <ResponsiveDialog
        open={editing !== null}
        onOpenChange={(open) => (open ? undefined : close())}
        title={
          editing?.kind === 'edit'
            ? 'Edit category'
            : type === 'INCOME'
              ? 'New income category'
              : 'New spending category'
        }
      >
        {editing ? (
          <CategoryForm
            key={editing.kind === 'edit' ? editing.category.id : 'new'}
            category={editing.kind === 'edit' ? editing.category : undefined}
            type={type}
            onDone={close}
          />
        ) : null}
      </ResponsiveDialog>
    </>
  );
};
