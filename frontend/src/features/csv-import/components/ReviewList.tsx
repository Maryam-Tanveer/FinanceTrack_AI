import { TriangleAlert } from 'lucide-react';
import { Money } from '@/components/Money';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect } from '@/components/ui/native-select';
import { formatCalendarDate } from '@/lib/dates';
import type { Schemas } from '@/lib/api-types';
import { cn } from '@/lib/cn';
import type { CheckedDraft } from '../api';

interface ReviewListProps {
  drafts: CheckedDraft[];
  included: ReadonlySet<number>;
  categories: Schemas['Category'][];
  currency: string;
  timezone: string;
  onToggle: (line: number, include: boolean) => void;
  onCategoryChange: (line: number, categoryId: string | null) => void;
}

/** One line per row to import: tick it in or out, and fix the category. */
export const ReviewList = ({
  drafts,
  included,
  categories,
  currency,
  timezone,
  onToggle,
  onCategoryChange,
}: ReviewListProps) => (
  <ul className="divide-y">
    {drafts.map((draft) => {
      const isIncluded = included.has(draft.line);
      const description = draft.note ?? (draft.type === 'EXPENSE' ? 'Expense' : 'Income');
      const options = categories.filter((category) => category.type === draft.type && !category.archivedAt);
      return (
        <li key={draft.line} className={cn('flex items-start gap-3 px-5 py-3', !isIncluded && 'bg-muted/30')}>
          <Checkbox
            checked={isIncluded}
            onCheckedChange={(checked) => onToggle(draft.line, checked === true)}
            aria-label={`Import row ${draft.line}: ${description}`}
            className="mt-1"
          />
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center">
            <div className={cn('min-w-0', !isIncluded && 'opacity-60')}>
              <p className="truncate text-sm">{description}</p>
              <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                <span>
                  {formatCalendarDate(draft.date, timezone)} · Row {draft.line}
                </span>
                {draft.duplicate ? (
                  <span className="inline-flex items-center gap-1">
                    <TriangleAlert aria-hidden className="size-3.5 text-warning" />
                    Looks already recorded
                  </span>
                ) : null}
              </p>
            </div>
            <NativeSelect
              aria-label={`Category for row ${draft.line}`}
              value={draft.categoryId ?? ''}
              onChange={(event) => onCategoryChange(draft.line, event.target.value || null)}
              disabled={!isIncluded}
              className="h-8 text-13"
            >
              <option value="">No category</option>
              {options.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Money
            amount={draft.type === 'EXPENSE' ? -draft.amount : draft.amount}
            currency={currency}
            tone={draft.type === 'EXPENSE' ? 'expense' : 'income'}
            signed
            className={cn('mt-0.5 text-sm', !isIncluded && 'opacity-60')}
          />
        </li>
      );
    })}
  </ul>
);
