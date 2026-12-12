import { cva } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';

const moneyVariants = cva('whitespace-nowrap tabular-nums', {
  variants: {
    tone: {
      plain: '',
      income: 'text-income',
      expense: 'text-expense',
      transfer: 'text-transfer',
      muted: 'text-muted-foreground',
    },
  },
  defaultVariants: { tone: 'plain' },
});

export type MoneyTone = 'plain' | 'income' | 'expense' | 'transfer' | 'muted';

interface MoneyProps {
  /** Amount in minor units (paisa). */
  amount: number;
  currency?: string;
  tone?: MoneyTone;
  /** Prefix positive amounts with "+". */
  signed?: boolean;
  /** "Rs 45k" style. */
  compact?: boolean;
  className?: string;
}

/** The only way money is shown in the UI: tabular figures, the user's currency, paisa → rupees. */
export const Money = ({ amount, currency = 'PKR', tone, signed, compact, className }: MoneyProps) => (
  <span className={cn(moneyVariants({ tone }), className)}>
    {formatMoney(amount, currency, { signed, compact })}
  </span>
);
