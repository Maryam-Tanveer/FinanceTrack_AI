import { Link } from '@tanstack/react-router';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useBills } from '../api';
import { upcomingBills } from '../lib';
import { BillDue } from './BillDue';

/** Dashboard card: bills due in the next two weeks. Hidden until the user has bills. */
export const UpcomingBillsCard = ({ currency, timezone }: { currency: string; timezone: string }) => {
  const bills = useBills();
  const all = bills.data?.data.filter((bill) => bill.isActive) ?? [];
  if (!all.length) return null;
  const upcoming = upcomingBills(all);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Upcoming bills</CardTitle>
        <Button asChild variant="link" size="sm" className="text-13">
          <Link to="/bills">All bills</Link>
        </Button>
      </CardHeader>
      {upcoming.length ? (
        <ul className="py-3">
          {upcoming.map((bill) => (
            <li key={bill.id} className="flex items-center gap-3 px-5 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{bill.name}</span>
                <BillDue bill={bill} timezone={timezone} />
              </span>
              <Money amount={bill.amount} currency={currency} className="text-sm" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-5 text-13 text-muted-foreground">Nothing due in the next two weeks.</p>
      )}
    </Card>
  );
};
