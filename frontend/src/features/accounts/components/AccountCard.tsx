import { Money } from '@/components/Money';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { ACCOUNT_TYPE_LABELS, type Account } from '../lib';
import { AccountIcon } from './AccountIcon';

interface AccountCardProps {
  account: Account;
  onEdit: () => void;
}

export const AccountCard = ({ account, onEdit }: AccountCardProps) => (
  <Card className={cn('transition-colors hover:border-input', account.archivedAt && 'opacity-60')}>
    <button
      type="button"
      onClick={onEdit}
      aria-label={`Edit ${account.name}`}
      className="flex w-full flex-col gap-4 rounded-lg p-5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <span className="flex items-center gap-3">
        <AccountIcon type={account.type} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{account.name}</span>
          <span className="block text-xs text-muted-foreground">
            {account.archivedAt ? 'Archived' : ACCOUNT_TYPE_LABELS[account.type]}
          </span>
        </span>
      </span>
      <Money
        amount={account.balance}
        currency={account.currency}
        className="text-xl font-semibold tracking-tight"
      />
    </button>
  </Card>
);
