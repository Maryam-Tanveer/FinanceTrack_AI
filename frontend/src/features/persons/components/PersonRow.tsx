import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Money } from '@/components/Money';
import { formatMoney } from '@/lib/money';
import { balanceIn, balanceStatus, balanceTone, otherBalances, type Person } from '../lib';

interface PersonRowProps {
  person: Person;
  currency: string;
}

/** A person in the list: name and where things stand, linking to their ledger. */
export const PersonRow = ({ person, currency }: PersonRowProps) => {
  const balance = balanceIn(person, currency);
  const others = otherBalances(person, currency);
  return (
    <Link
      to="/people/$personId"
      params={{ personId: person.id }}
      className="flex items-center gap-3 px-5 py-3 outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
    >
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
      >
        {person.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{person.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {[
            balanceStatus(balance),
            ...others.map((other) => `${formatMoney(other.amount, other.currency, { signed: true })}`),
          ].join(' · ')}
        </span>
      </span>
      {balance !== 0 ? (
        <Money
          amount={Math.abs(balance)}
          currency={currency}
          tone={balanceTone(balance)}
          className="text-sm"
        />
      ) : null}
      <ChevronRight aria-hidden className="size-4 text-muted-foreground" strokeWidth={1.75} />
    </Link>
  );
};
