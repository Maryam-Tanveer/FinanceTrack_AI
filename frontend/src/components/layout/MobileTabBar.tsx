import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { NAV_ITEMS } from '@/config/nav.config';
import { useTransactionDialog } from '@/features/transactions/transaction-dialog-context';

const tabClass =
  'flex flex-1 flex-col items-center justify-center gap-1 text-xs text-muted-foreground outline-none focus-visible:text-foreground data-[status=active]:text-foreground';

/** Phone navigation: the main screens with "Add" in the middle. */
export const MobileTabBar = () => {
  const transactionDialog = useTransactionDialog();
  const [first, ...rest] = NAV_ITEMS;
  const tabs = (items: readonly (typeof NAV_ITEMS)[number][]) =>
    items.map(({ to, label, icon: Icon }) => (
      <Link key={to} to={to} className={tabClass}>
        <Icon className="size-5" strokeWidth={1.75} />
        {label}
      </Link>
    ));

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {first ? tabs([first]) : null}
      <div className="flex flex-1 items-center justify-center">
        <button
          type="button"
          onClick={() => transactionDialog.open()}
          aria-label="Add transaction"
          className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <Plus className="size-5" strokeWidth={2} />
        </button>
      </div>
      {tabs(rest)}
    </nav>
  );
};
