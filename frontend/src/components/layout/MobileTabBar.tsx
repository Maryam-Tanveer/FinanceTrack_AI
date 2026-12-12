import { Link, useRouterState } from '@tanstack/react-router';
import { Ellipsis, Plus } from 'lucide-react';
import { useState } from 'react';
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer';
import { NAV_ITEMS } from '@/config/nav.config';
import { useQuickAdd } from '@/features/quick-add/quick-add-context';
import { cn } from '@/lib/cn';

const tabClass =
  'flex flex-1 flex-col items-center justify-center gap-1 text-xs text-muted-foreground outline-none focus-visible:text-foreground data-[status=active]:text-foreground';

const TAB_ITEMS = NAV_ITEMS.filter((item) => item.onTabBar);
const MORE_ITEMS = NAV_ITEMS.filter((item) => !item.onTabBar);

/** Phone navigation: two tabs, "Add" in the middle, a third tab and "More" for the rest. */
export const MobileTabBar = () => {
  const quickAdd = useQuickAdd();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isOnMorePage = MORE_ITEMS.some((item) => pathname.startsWith(item.to));
  const half = Math.ceil(TAB_ITEMS.length / 2);
  const tabs = (items: typeof TAB_ITEMS) =>
    items.map(({ to, label, icon: Icon }) => (
      <Link key={to} to={to} className={tabClass}>
        <Icon className="size-5" strokeWidth={1.75} />
        {label}
      </Link>
    ));

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tabs(TAB_ITEMS.slice(0, half))}
        <div className="flex flex-1 items-center justify-center">
          <button
            type="button"
            onClick={quickAdd.open}
            aria-label="Add transaction"
            className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Plus className="size-5" strokeWidth={2} />
          </button>
        </div>
        {tabs(TAB_ITEMS.slice(half))}
        <button
          type="button"
          onClick={() => setIsMoreOpen(true)}
          className={cn(tabClass, isOnMorePage && 'text-foreground')}
          aria-haspopup="dialog"
        >
          <Ellipsis className="size-5" strokeWidth={1.75} />
          More
        </button>
      </nav>
      <Drawer open={isMoreOpen} onOpenChange={setIsMoreOpen}>
        <DrawerContent aria-describedby={undefined}>
          <DrawerTitle className="sr-only">More screens</DrawerTitle>
          <ul className="grid gap-1 pb-2">
            {MORE_ITEMS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  onClick={() => setIsMoreOpen(false)}
                  className="flex h-12 items-center gap-3 rounded-md px-3 text-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring data-[status=active]:bg-accent data-[status=active]:font-medium"
                >
                  <Icon className="size-5 text-muted-foreground" strokeWidth={1.75} />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </DrawerContent>
      </Drawer>
    </>
  );
};
