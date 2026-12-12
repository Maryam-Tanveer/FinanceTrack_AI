import { Controller, type Control, type UseFormRegister } from 'react-hook-form';
import { MoneyInput } from '@/components/MoneyInput';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { ACCOUNT_TYPE_LABELS, ACCOUNT_TYPES } from '@/features/accounts/lib';
import type { AccountsStepInput, AccountsStepOutput } from '../lib';

interface AccountDraftRowProps {
  index: number;
  control: Control<AccountsStepInput, unknown, AccountsStepOutput>;
  register: UseFormRegister<AccountsStepInput>;
  currency: string;
  /** Suggested rows have a fixed name and type; added rows are editable. */
  isCustom: boolean;
  name: string;
  error?: string;
}

/** One account in the onboarding list: pick it, and enter what it holds today. */
export const AccountDraftRow = ({
  index,
  control,
  register,
  currency,
  isCustom,
  name,
  error,
}: AccountDraftRowProps) => {
  const checkboxId = `account-${index}-selected`;
  return (
    <li className="grid gap-2 py-3">
      <div className="flex items-center gap-3">
        <Controller
          control={control}
          name={`accounts.${index}.isSelected`}
          render={({ field }) => (
            <Checkbox
              id={checkboxId}
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              aria-label={isCustom ? 'Include this account' : undefined}
            />
          )}
        />
        {isCustom ? (
          <div className="grid flex-1 gap-2 sm:grid-cols-2">
            <Input
              aria-label="Account name"
              placeholder="Account name"
              {...register(`accounts.${index}.name`)}
            />
            <NativeSelect aria-label="Account type" {...register(`accounts.${index}.type`)}>
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ACCOUNT_TYPE_LABELS[type]}
                </option>
              ))}
            </NativeSelect>
          </div>
        ) : (
          <label htmlFor={checkboxId} className="flex-1 text-sm font-medium">
            {name}
          </label>
        )}
        <MoneyInput
          currency={currency}
          aria-label={`Current balance${name ? ` of ${name}` : ''}`}
          aria-invalid={Boolean(error)}
          className="w-32 shrink-0 sm:w-36"
          {...register(`accounts.${index}.openingBalance`)}
        />
      </div>
      {error ? <p className="text-right text-xs text-destructive">{error}</p> : null}
    </li>
  );
};
