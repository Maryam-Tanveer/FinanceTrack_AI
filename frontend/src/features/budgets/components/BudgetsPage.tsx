import { getRouteApi, Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { PageHeader } from '@/components/PageHeader';
import { ProgressBar } from '@/components/ProgressBar';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useMe } from '@/features/auth/api';
import { useCategories } from '@/features/categories/api';
import { formatMoney } from '@/lib/money';
import { useBudgets } from '../api';
import {
  budgetableCategories,
  canGoForward,
  monthKey,
  monthLabel,
  shiftMonth,
  sortBudgets,
  type Budget,
} from '../lib';
import { BudgetForm } from './BudgetForm';
import { BudgetRow } from './BudgetRow';

const route = getRouteApi('/_app/budgets');

export const BudgetsPage = () => {
  const me = useMe();
  const { currency, timezone } = me.settings;
  const search = route.useSearch();
  const currentMonth = monthKey(new Date(), timezone);
  const month = search.month ?? currentMonth;
  const budgets = useBudgets(month);
  const categories = useCategories();
  const [editing, setEditing] = useState<{ open: boolean; budget?: Budget }>({ open: false });

  const list = budgets.data?.data ?? [];
  const available = budgetableCategories(categories.data ?? [], list);
  const totals = budgets.data?.totals;
  const monthSearch = (value: string) => ({ month: value === currentMonth ? undefined : value });
  const addButton = (
    <Button
      onClick={() => setEditing({ open: true })}
      disabled={available.length === 0 || categories.isPending}
    >
      <Plus />
      Add budget
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Budgets"
        description="Monthly limits for the categories you want to keep an eye on."
        actions={addButton}
      />
      <div className="mb-4 flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" asChild>
          <Link to="/budgets" search={monthSearch(shiftMonth(month, -1))} aria-label="Previous month">
            <ChevronLeft />
          </Link>
        </Button>
        <h2 className="min-w-36 text-center text-sm font-medium" aria-live="polite">
          {monthLabel(month)}
        </h2>
        {canGoForward(month, currentMonth) ? (
          <Button variant="ghost" size="icon-sm" asChild>
            <Link to="/budgets" search={monthSearch(shiftMonth(month, 1))} aria-label="Next month">
              <ChevronRight />
            </Link>
          </Button>
        ) : (
          <Button variant="ghost" size="icon-sm" disabled aria-label="Next month">
            <ChevronRight />
          </Button>
        )}
        {month !== currentMonth ? (
          <Button variant="link" size="sm" className="ml-2" asChild>
            <Link to="/budgets" search={{}}>
              This month
            </Link>
          </Button>
        ) : null}
      </div>

      {budgets.isPending ? (
        <div className="grid gap-3" aria-busy>
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      ) : budgets.isError ? (
        <ErrorState error={budgets.error} onRetry={() => void budgets.refetch()} />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            title="No budgets yet"
            description="Set a monthly limit for a category, like Rs 15,000 for groceries, and see how close you are."
            action={addButton}
          />
        </Card>
      ) : (
        <div className="grid gap-4" aria-busy={budgets.isFetching}>
          {totals ? (
            <Card>
              <CardContent className="grid gap-3 p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-13 text-muted-foreground">
                    Spent{' '}
                    <Money
                      amount={totals.spent}
                      currency={currency}
                      className="text-xl font-semibold text-foreground"
                    />{' '}
                    of <Money amount={totals.amount} currency={currency} />
                  </p>
                  <p className="text-13 text-muted-foreground">
                    {totals.remaining >= 0
                      ? `${formatMoney(totals.remaining, currency)} left`
                      : `${formatMoney(-totals.remaining, currency)} over in total`}
                  </p>
                </div>
                <ProgressBar
                  value={totals.amount ? totals.spent / totals.amount : 0}
                  tone={totals.remaining < 0 ? 'destructive' : 'default'}
                  label="All budgets used"
                  valueText={`${formatMoney(totals.spent, currency)} of ${formatMoney(totals.amount, currency)}`}
                />
              </CardContent>
            </Card>
          ) : null}
          <Card>
            <ul className="grid gap-1 p-2">
              {sortBudgets(list).map((budget) => (
                <li key={budget.id}>
                  <BudgetRow
                    budget={budget}
                    currency={currency}
                    onEdit={() => setEditing({ open: true, budget })}
                  />
                </li>
              ))}
            </ul>
          </Card>
          {available.length === 0 ? (
            <p className="text-xs text-muted-foreground">Every expense category has a budget.</p>
          ) : null}
        </div>
      )}

      <ResponsiveDialog
        open={editing.open}
        onOpenChange={(open) => setEditing((current) => ({ ...current, open }))}
        title={editing.budget ? `${editing.budget.category.name} budget` : 'Add budget'}
      >
        <BudgetForm
          key={editing.budget?.id ?? 'new'}
          budget={editing.budget}
          categories={available}
          currency={currency}
          onDone={() => setEditing((current) => ({ ...current, open: false }))}
        />
      </ResponsiveDialog>
    </>
  );
};
