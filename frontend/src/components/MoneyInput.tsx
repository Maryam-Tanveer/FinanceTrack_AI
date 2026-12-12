import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { currencySymbol } from '@/lib/money';

type MoneyInputProps = Omit<ComponentProps<'input'>, 'type'> & { currency: string };

/**
 * Amount field. Holds what the user typed (a string such as "1,250" or "1.5k");
 * forms convert it to paisa with `parseMoneyInput` when they validate.
 */
export const MoneyInput = ({ currency, className, ...props }: MoneyInputProps) => (
  <div
    className={cn(
      'flex h-9 w-full items-center rounded-md border border-input transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40 has-aria-invalid:border-destructive',
      className,
    )}
  >
    <span className="pl-3 text-13 text-muted-foreground select-none">{currencySymbol(currency)}</span>
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      className="h-full w-full min-w-0 bg-transparent px-2 text-sm tabular-nums outline-none placeholder:text-muted-foreground"
      {...props}
    />
  </div>
);
