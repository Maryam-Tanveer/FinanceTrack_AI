import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { FREQUENCY_OPTIONS, type Bill } from '../lib';
import { BillDue } from './BillDue';

interface BillRowProps {
  bill: Bill;
  currency: string;
  timezone: string;
  onPay: () => void;
  onEdit: () => void;
}

const frequencyLabel = (bill: Bill) =>
  FREQUENCY_OPTIONS.find((option) => option.value === bill.frequency)?.label;

export const BillRow = ({ bill, currency, timezone, onPay, onEdit }: BillRowProps) => (
  <div
    className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3', !bill.isActive && 'opacity-60')}
  >
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium">{bill.name}</p>
      {bill.isActive ? (
        <BillDue bill={bill} timezone={timezone} className="mt-0.5" />
      ) : (
        <p className="mt-0.5 text-xs text-muted-foreground">Paused</p>
      )}
    </div>
    <div className="text-right">
      <Money amount={bill.amount} currency={currency} className="text-sm font-medium" />
      <p className="text-xs text-muted-foreground">
        {frequencyLabel(bill)}
        {bill.autoLog ? ', automatic' : ''}
      </p>
    </div>
    <div className="flex gap-1">
      {bill.isActive ? (
        <Button variant="outline" size="sm" onClick={onPay} aria-label={`Pay ${bill.name}`}>
          Pay
        </Button>
      ) : null}
      <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${bill.name}`}>
        Edit
      </Button>
    </div>
  </div>
);
