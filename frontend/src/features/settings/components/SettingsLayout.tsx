import { Link, Outlet } from '@tanstack/react-router';
import { PageHeader } from '@/components/PageHeader';
import { cn } from '@/lib/cn';
import { SETTINGS_SECTIONS } from '../sections';

/** Settings: the section list (a scrolling row on phones, a column on desktop) and the open section. */
export const SettingsLayout = () => (
  <>
    <PageHeader title="Settings" />
    <div className="grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
      <nav
        aria-label="Settings"
        className="-mx-4 overflow-x-auto px-4 md:sticky md:top-20 md:mx-0 md:self-start md:overflow-visible md:px-0"
      >
        <ul className="flex gap-1 md:flex-col">
          {SETTINGS_SECTIONS.map(({ to, label, icon: Icon }) => (
            <li key={to} className="shrink-0">
              <Link
                to={to}
                className={cn(
                  'flex h-9 items-center gap-2.5 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring',
                  'data-[status=active]:bg-accent data-[status=active]:font-medium data-[status=active]:text-accent-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid min-w-0 content-start gap-6">
        <Outlet />
      </div>
    </div>
  </>
);
