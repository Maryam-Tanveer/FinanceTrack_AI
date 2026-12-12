import { Check } from 'lucide-react';
import { Money } from '@/components/Money';
import { ProgressBar } from '@/components/ProgressBar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { goalPlan, type Goal } from '../lib';

interface GoalCardProps {
  goal: Goal;
  currency: string;
  timezone: string;
  onContribute: () => void;
  onEdit: () => void;
}

export const GoalCard = ({ goal, currency, timezone, onContribute, onEdit }: GoalCardProps) => {
  const isReached = Boolean(goal.achievedAt);
  return (
    <Card className={cn('flex h-full flex-col gap-4 p-5', goal.archivedAt && 'opacity-60')}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="truncate text-sm font-medium">{goal.name}</h3>
        {isReached ? (
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <Check className="size-3.5 text-success" aria-hidden />
            Reached
          </span>
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {Math.floor(goal.progress * 100)}%
          </span>
        )}
      </div>
      <p className="text-13 text-muted-foreground">
        <Money
          amount={goal.savedAmount}
          currency={currency}
          className="text-xl font-semibold tracking-tight text-foreground"
        />{' '}
        of <Money amount={goal.targetAmount} currency={currency} />
      </p>
      <ProgressBar
        value={goal.progress}
        tone={isReached ? 'success' : 'default'}
        label={`${goal.name} progress`}
        valueText={`${formatMoney(goal.savedAmount, currency)} of ${formatMoney(goal.targetAmount, currency)}`}
      />
      <p className="text-xs text-muted-foreground">
        {goal.archivedAt ? 'Archived' : goalPlan(goal, currency, timezone)}
      </p>
      <div className="mt-auto flex gap-2">
        {goal.archivedAt ? null : (
          <Button variant="outline" size="sm" onClick={onContribute}>
            Add money
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${goal.name}`}>
          Edit
        </Button>
      </div>
    </Card>
  );
};
