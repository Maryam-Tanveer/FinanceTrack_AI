import { CircleAlert, Clock } from 'lucide-react';
import { formatCalendarDate } from '@/lib/dates';
import { cn } from '@/lib/cn';
import { dueLabel, type Bill } from '../lib';

/** "5 Jan · Due in 3 days", with an icon when it needs attention. Color is never the only signal. */
export const BillDue = ({
  bill,
  timezone,
  className,
}: {
  bill: Bill;
  timezone: string;
  className?: string;
}) => (
  <span className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', className)}>
    {bill.status === 'overdue' ? (
      <CircleAlert className="size-3.5 shrink-0 text-destructive" aria-hidden />
    ) : bill.status === 'due-soon' ? (
      <Clock className="size-3.5 shrink-0 text-warning" aria-hidden />
    ) : null}
    <span className={cn(bill.status !== 'upcoming' && 'text-foreground')}>
      {formatCalendarDate(bill.nextDueOn, timezone)} · {dueLabel(bill.daysUntilDue)}
    </span>
  </span>
);
