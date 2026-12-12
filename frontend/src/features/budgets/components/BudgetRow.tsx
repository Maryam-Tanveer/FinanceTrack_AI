import { CircleAlert, TriangleAlert } from 'lucide-react';
import { Money } from '@/components/Money';
import { ProgressBar } from '@/components/ProgressBar';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import { formatMoney } from '@/lib/money';
import { barShare, STATUS_LABELS, type Budget } from '../lib';

const TONE = { ok: 'default', warning: 'warning', over: 'destructive' } as const;

interface BudgetRowProps {
  budget: Budget;
  currency: string;
  onEdit: () => void;
}

/** One category's month: spent of the limit, a bar, and what is left (or how much over). */
export const BudgetRow = ({ budget, currency, onEdit }: BudgetRowProps) => {
  const { category, spent, amount, remaining, status } = budget;
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`Edit ${category.name} budget`}
      className="grid w-full gap-2 rounded-md px-3 py-3 text-left outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <span className="flex items-center gap-2 text-sm">
        <CategoryIcon icon={category.icon} className="text-muted-foreground" />
        <span className="truncate font-medium">{category.name}</span>
        <span className="ml-auto text-13 text-muted-foreground tabular-nums">
          <Money amount={spent} currency={currency} className="text-foreground" /> of{' '}
          <Money amount={amount} currency={currency} />
        </span>
      </span>
      <ProgressBar
        value={barShare(budget.progress)}
        tone={TONE[status]}
        label={`${category.name} budget used`}
        valueText={`${formatMoney(spent, currency)} of ${formatMoney(amount, currency)}`}
      />
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {status === 'over' ? (
          <CircleAlert className="size-3.5 text-destructive" aria-hidden />
        ) : status === 'warning' ? (
          <TriangleAlert className="size-3.5 text-warning" aria-hidden />
        ) : null}
        {status === 'over' ? (
          <span className="text-foreground">{formatMoney(-remaining, currency)} over budget</span>
        ) : (
          <span>
            {formatMoney(remaining, currency)} left
            {status === 'warning' ? ` · ${STATUS_LABELS.warning.toLowerCase()}` : ''}
          </span>
        )}
      </span>
    </button>
  );
};
