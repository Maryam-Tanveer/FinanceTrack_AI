import { Banknote, CreditCard, Landmark, Smartphone, Wallet } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { AccountType } from '../lib';

const ICONS = { CASH: Banknote, BANK: Landmark, MOBILE_WALLET: Smartphone, CARD: CreditCard, OTHER: Wallet };

export const AccountIcon = ({ type, className }: { type: AccountType; className?: string }) => {
  const Icon = ICONS[type];
  return (
    <span
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground',
        className,
      )}
    >
      <Icon aria-hidden className="size-4" strokeWidth={1.75} />
    </span>
  );
};
