import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import type { Schemas } from '@/lib/api-types';
import { hasFilters, RANGE_OPTIONS, TYPE_LABELS, type TransactionSearch } from '../lib';

interface TransactionFiltersProps {
  search: TransactionSearch;
  accounts: Schemas['Account'][];
  categories: Schemas['Category'][];
  onChange: (changes: Partial<TransactionSearch>) => void;
}

const TYPES = Object.entries(TYPE_LABELS) as [keyof typeof TYPE_LABELS, string][];

/** One row of filters above the list. Every filter lives in the URL, so views can be shared. */
export const TransactionFilters = ({ search, accounts, categories, onChange }: TransactionFiltersProps) => {
  const [text, setText] = useState(search.q ?? '');
  const debounced = useDebouncedValue(text.trim());
  useEffect(() => {
    if (debounced !== (search.q ?? '')) onChange({ q: debounced || undefined });
  }, [debounced, search.q, onChange]);

  const clear = () => {
    setText('');
    onChange({ type: undefined, accountId: undefined, categoryId: undefined, q: undefined });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-56">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.75}
        />
        <Input
          type="search"
          aria-label="Search notes"
          placeholder="Search notes"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="pl-9"
        />
      </div>
      <NativeSelect
        aria-label="Date range"
        value={search.range}
        onChange={(event) => onChange({ range: event.target.value as TransactionSearch['range'] })}
        className="w-36"
      >
        {RANGE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Type"
        value={search.type ?? ''}
        onChange={(event) =>
          onChange({ type: (event.target.value || undefined) as TransactionSearch['type'] })
        }
        className="w-36"
      >
        <option value="">All types</option>
        {TYPES.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Account"
        value={search.accountId ?? ''}
        onChange={(event) => onChange({ accountId: event.target.value || undefined })}
        className="w-40"
      >
        <option value="">All accounts</option>
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.name}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Category"
        value={search.categoryId ?? ''}
        onChange={(event) => onChange({ categoryId: event.target.value || undefined })}
        className="w-44"
      >
        <option value="">All categories</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </NativeSelect>
      {hasFilters(search) ? (
        <Button variant="ghost" size="sm" onClick={clear}>
          <X />
          Clear
        </Button>
      ) : null}
    </div>
  );
};
