import { Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { PageHeader } from '@/components/PageHeader';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccounts } from '@/features/accounts/api';
import { useMe } from '@/features/auth/api';
import { useCategories } from '@/features/categories/api';
import { toDateInput } from '@/lib/dates';
import { useBills } from '../api';
import { splitBills, type Bill } from '../lib';
import { BillForm } from './BillForm';
import { BillRow } from './BillRow';
import { PayBillForm } from './PayBillForm';

type Dialog = { kind: 'edit'; bill?: Bill } | { kind: 'pay'; bill: Bill };

export const BillsPage = () => {
  const me = useMe();
  const { currency, timezone } = me.settings;
  const bills = useBills();
  const accounts = useAccounts();
  const categories = useCategories();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { active, paused } = splitBills(bills.data?.data ?? []);
  const totals = bills.data?.totals;
  const activeAccounts = accounts.data?.data.filter((account) => !account.archivedAt) ?? [];
  const today = toDateInput(new Date(), timezone);

  const open = (next: Dialog) => {
    setDialog(next);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const addButton = (
    <Button onClick={() => open({ kind: 'edit' })}>
      <Plus />
      Add bill
    </Button>
  );
  const rows = (items: Bill[]) => (
    <Card>
      <ul className="divide-y">
        {items.map((bill) => (
          <li key={bill.id}>
            <BillRow
              bill={bill}
              currency={currency}
              timezone={timezone}
              onPay={() => open({ kind: 'pay', bill })}
              onEdit={() => open({ kind: 'edit', bill })}
            />
          </li>
        ))}
      </ul>
    </Card>
  );

  return (
    <>
      <PageHeader
        title="Bills"
        description="Rent, electricity, internet and fees. See what is due and log a payment in one step."
        actions={addButton}
      />
      {bills.isPending ? (
        <div className="grid gap-4" aria-busy>
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-48 rounded-lg" />
        </div>
      ) : bills.isError ? (
        <ErrorState error={bills.error} onRetry={() => void bills.refetch()} />
      ) : active.length === 0 && paused.length === 0 ? (
        <Card>
          <EmptyState
            title="No bills yet"
            description="Add the bills you pay every month, week or year to see them coming."
            action={addButton}
          />
        </Card>
      ) : (
        <div className="grid gap-6">
          {totals ? (
            <Card>
              <dl className="grid grid-cols-3 divide-x">
                {[
                  { label: 'Per month', value: <Money amount={totals.monthlyCost} currency={currency} /> },
                  { label: 'Due soon', value: totals.dueSoon },
                  { label: 'Overdue', value: totals.overdue },
                ].map(({ label, value }) => (
                  <div key={label} className="grid gap-1 px-4 py-4 sm:px-5">
                    <dt className="text-13 text-muted-foreground">{label}</dt>
                    <dd className="text-lg font-semibold tracking-tight sm:text-2xl">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}
          {active.length ? (
            rows(active)
          ) : (
            <p className="text-sm text-muted-foreground">All bills are paused.</p>
          )}
          {paused.length ? (
            <section className="grid gap-3" aria-labelledby="paused-bills">
              <h2 id="paused-bills" className="text-sm font-medium text-muted-foreground">
                Paused
              </h2>
              {rows(paused)}
            </section>
          ) : null}
        </div>
      )}

      <ResponsiveDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={dialog?.kind === 'pay' ? `Pay ${dialog.bill.name}` : dialog?.bill ? 'Edit bill' : 'Add bill'}
      >
        {dialog?.kind === 'pay' ? (
          activeAccounts.length ? (
            <PayBillForm
              key={dialog.bill.id}
              bill={dialog.bill}
              accounts={activeAccounts}
              currency={currency}
              timezone={timezone}
              today={today}
              onDone={close}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Add an account first, then log payments from it.</p>
          )
        ) : dialog ? (
          <BillForm
            key={dialog.bill?.id ?? 'new'}
            bill={dialog.bill}
            accounts={activeAccounts}
            categories={categories.data ?? []}
            currency={currency}
            today={today}
            onDone={close}
          />
        ) : null}
      </ResponsiveDialog>
    </>
  );
};
