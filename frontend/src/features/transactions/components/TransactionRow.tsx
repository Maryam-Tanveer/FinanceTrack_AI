import { ArrowLeftRight } from 'lucide-react';
import { Money } from '@/components/Money';
import { cn } from '@/lib/cn';
import { CategoryIcon } from '@/features/categories/CategoryIcon';
import type { Schemas } from '@/lib/api-types';
import { formatDay } from '@/lib/dates';
import { amountTone, signedAmount, transactionTitle, type Transaction } from '../lib';

interface TransactionRowProps {
  transaction: Transaction;
  category?: Schemas['Category'];
  accountName?: string;
  toAccountName?: string;
  personName?: string;
  timezone: string;
  onSelect?: () => void;
}

/** One transaction as a compact list row: icon, title, account and date, amount. */
export const TransactionRow = ({
  transaction,
  category,
  accountName,
  toAccountName,
  personName,
  timezone,
  onSelect,
}: TransactionRowProps) => {
  const isTransfer = transaction.type === 'TRANSFER';
  const title =
    transaction.note || transactionTitle(transaction, { category: category?.name, person: personName });
  const where = isTransfer ? `${accountName ?? 'Account'} → ${toAccountName ?? 'Account'}` : accountName;
  const content = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        {isTransfer ? (
          <ArrowLeftRight aria-hidden className="size-4" strokeWidth={1.75} />
        ) : (
          <CategoryIcon icon={category?.icon} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {[where, formatDay(transaction.occurredAt, timezone)].filter(Boolean).join(' · ')}
        </span>
      </span>
      <Money
        amount={signedAmount(transaction)}
        currency={transaction.currency}
        tone={amountTone(transaction.type)}
        signed={transaction.type !== 'TRANSFER'}
        className="text-sm"
      />
    </>
  );
  const className = 'flex w-full items-center gap-3 px-5 py-2.5 text-left';
  return onSelect ? (
    <button
      type="button"
      onClick={onSelect}
      className={cn(className, 'outline-none hover:bg-muted/50 focus-visible:bg-muted/50')}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
};
