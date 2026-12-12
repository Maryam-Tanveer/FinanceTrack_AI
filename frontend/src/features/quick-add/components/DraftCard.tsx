import { MoneyInput } from '@/components/MoneyInput';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { Schemas } from '@/lib/api-types';
import { cn } from '@/lib/cn';
import type { TransactionType } from '@/features/transactions/lib';
import {
  CATEGORY_TYPES,
  DRAFT_TYPE_OPTIONS,
  NEW_PERSON,
  PERSON_TYPES,
  rowIssues,
  withType,
  type DraftRow,
} from '../lib';

interface DraftCardProps {
  row: DraftRow;
  index: number;
  total: number;
  accounts: Schemas['Account'][];
  categories: Schemas['Category'][];
  persons: Schemas['Person'][];
  currency: string;
  /** Show what is missing (after the user tried to save). */
  showIssues: boolean;
  onChange: (row: DraftRow) => void;
}

/** One understood transaction, with every field editable before saving. */
export const DraftCard = ({
  row,
  index,
  total,
  accounts,
  categories,
  persons,
  currency,
  showIssues,
  onChange,
}: DraftCardProps) => {
  const issues = showIssues && row.include ? rowIssues(row) : {};
  const set = (patch: Partial<DraftRow>) => onChange({ ...row, ...patch });
  const typeCategories = categories.filter((category) => category.type === row.type && !category.archivedAt);
  const accountOptions = accounts.map((account) => (
    <option key={account.id} value={account.id}>
      {account.name}
    </option>
  ));

  return (
    <fieldset
      className={cn('grid gap-3 rounded-lg border p-3', !row.include && 'opacity-60')}
      aria-label={`Transaction ${index + 1} of ${total}`}
    >
      {total > 1 ? (
        <label className="flex items-center gap-2 text-13 font-medium">
          <Checkbox checked={row.include} onCheckedChange={(checked) => set({ include: checked === true })} />
          Save transaction {index + 1}
        </label>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type">
          {(controlProps) => (
            <NativeSelect
              {...controlProps}
              value={row.type}
              onChange={(event) => onChange(withType(row, event.target.value as TransactionType, categories))}
            >
              {DRAFT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field
          label="Amount"
          error={issues.amount}
          hint={row.writtenAs ? `Written as ${row.writtenAs}. Enter it in ${currency}.` : undefined}
        >
          {(controlProps) => (
            <MoneyInput
              {...controlProps}
              currency={currency}
              value={row.amount}
              onChange={(event) => set({ amount: event.target.value })}
            />
          )}
        </Field>
        <Field label={row.type === 'TRANSFER' ? 'From' : 'Account'} error={issues.accountId}>
          {(controlProps) => (
            <NativeSelect
              {...controlProps}
              value={row.accountId}
              onChange={(event) => set({ accountId: event.target.value })}
            >
              <option value="">Choose an account</option>
              {accountOptions}
            </NativeSelect>
          )}
        </Field>
        {row.type === 'TRANSFER' ? (
          <Field label="To" error={issues.toAccountId}>
            {(controlProps) => (
              <NativeSelect
                {...controlProps}
                value={row.toAccountId}
                onChange={(event) => set({ toAccountId: event.target.value })}
              >
                <option value="">Choose an account</option>
                {accountOptions}
              </NativeSelect>
            )}
          </Field>
        ) : CATEGORY_TYPES.includes(row.type) ? (
          <Field label="Category">
            {(controlProps) => (
              <NativeSelect
                {...controlProps}
                value={row.categoryId}
                onChange={(event) => set({ categoryId: event.target.value })}
              >
                <option value="">No category</option>
                {typeCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        ) : PERSON_TYPES.includes(row.type) ? (
          <Field label="Person" error={issues.personId}>
            {(controlProps) => (
              <NativeSelect
                {...controlProps}
                value={row.personId}
                onChange={(event) => set({ personId: event.target.value })}
              >
                <option value="">Choose a person</option>
                {row.newPersonName.trim() ? (
                  <option value={NEW_PERSON}>Add &quot;{row.newPersonName.trim()}&quot;</option>
                ) : null}
                {persons.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        ) : null}
        <Field label="Date" error={issues.date}>
          {(controlProps) => (
            <Input
              {...controlProps}
              type="date"
              value={row.date}
              onChange={(event) => set({ date: event.target.value })}
            />
          )}
        </Field>
        <Field label="Note">
          {(controlProps) => (
            <Input
              {...controlProps}
              maxLength={500}
              placeholder="Optional"
              value={row.note}
              onChange={(event) => set({ note: event.target.value })}
            />
          )}
        </Field>
      </div>
    </fieldset>
  );
};
