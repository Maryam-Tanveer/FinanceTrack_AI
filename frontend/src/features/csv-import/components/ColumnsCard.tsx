import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Segmented } from '@/components/ui/segmented';
import { AMOUNT_STYLES, DATE_ORDERS, type ColumnMapping, type ImportOptions } from '../lib';

interface ColumnsCardProps {
  headers: string[];
  options: ImportOptions;
  onChange: (options: ImportOptions) => void;
}

/** Which column is which. Filled in from the header names; the user corrects what was missed. */
export const ColumnsCard = ({ headers, options, onChange }: ColumnsCardProps) => {
  const { mapping, amountStyle } = options;
  const setColumn = (field: keyof ColumnMapping, value: string) =>
    onChange({ ...options, mapping: { ...mapping, [field]: value === '' ? null : Number(value) } });

  const columnSelect = (field: keyof ColumnMapping, label: string, optional = false) => (
    <Field label={label}>
      {(control) => (
        <NativeSelect
          {...control}
          value={mapping[field] ?? ''}
          onChange={(event) => setColumn(field, event.target.value)}
        >
          <option value="">{optional ? 'None' : 'Choose a column'}</option>
          {headers.map((header, index) => (
            <option key={index} value={index}>
              {header || `Column ${index + 1}`}
            </option>
          ))}
        </NativeSelect>
      )}
    </Field>
  );

  return (
    <Card className="grid gap-5 p-5">
      <div>
        <h2 className="text-sm font-medium">Match the columns</h2>
        <p className="mt-1 text-13 text-muted-foreground">
          Filled in from the file&apos;s headings. Check them before going on.
        </p>
      </div>
      <div className="grid gap-1.5">
        <p className="text-13 font-medium" id="amount-style-label">
          Amounts are in
        </p>
        <Segmented
          label="Amounts are in"
          options={AMOUNT_STYLES}
          value={amountStyle}
          onValueChange={(value) => onChange({ ...options, amountStyle: value })}
          className="justify-self-start max-sm:w-full"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {columnSelect('date', 'Date')}
        <Field label="Date format">
          {(control) => (
            <NativeSelect
              {...control}
              value={options.dateOrder}
              onChange={(event) =>
                onChange({ ...options, dateOrder: event.target.value === 'MDY' ? 'MDY' : 'DMY' })
              }
            >
              {DATE_ORDERS.map((order) => (
                <option key={order.value} value={order.value}>
                  {order.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        {columnSelect('description', 'Description', true)}
        {amountStyle === 'debit-credit' ? (
          <>
            {columnSelect('debit', 'Debit (money out)')}
            {columnSelect('credit', 'Credit (money in)')}
          </>
        ) : (
          columnSelect('amount', 'Amount')
        )}
        {amountStyle === 'with-type' ? columnSelect('type', 'Type (expense or income)') : null}
        {columnSelect('category', 'Category', true)}
      </div>
      {amountStyle === 'signed' ? (
        <div className="flex items-start gap-2">
          <Checkbox
            id="positive-is-expense"
            checked={options.positiveIsExpense}
            onCheckedChange={(checked) => onChange({ ...options, positiveIsExpense: checked === true })}
            className="mt-0.5"
          />
          <Label htmlFor="positive-is-expense" className="grid gap-0.5 font-normal">
            <span className="text-sm">Positive amounts are spending</span>
            <span className="text-xs text-muted-foreground">
              Usual on credit card statements. Otherwise negative amounts are spending.
            </span>
          </Label>
        </div>
      ) : null}
    </Card>
  );
};
