import { Link } from '@tanstack/react-router';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Tooltip } from '@/components/ui/tooltip';
import { NAV_ITEMS } from '@/config/nav.config';
import { cn } from '@/lib/cn';

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

/** Desktop navigation. Collapses to icons; the choice is remembered. */
export const Sidebar = ({ isCollapsed, onToggle }: SidebarProps) => {
  const ToggleIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex',
        isCollapsed ? 'w-14' : 'w-60',
      )}
    >
      <div className={cn('flex h-14 items-center', isCollapsed ? 'justify-center' : 'px-4')}>
        <Link
          to="/dashboard"
          className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring"
        >
          <Logo showName={!isCollapsed} />
        </Link>
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 p-2">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <Tooltip key={to} label={label} disabled={!isCollapsed}>
            <Link
              to={to}
              aria-label={isCollapsed ? label : undefined}
              className={cn(
                'flex h-9 items-center gap-3 rounded-md px-2.5 text-sm text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-[3px] focus-visible:ring-sidebar-ring',
                'data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground',
                isCollapsed && 'justify-center px-0',
              )}
            >
              <Icon className="size-5 shrink-0" strokeWidth={1.75} />
              {isCollapsed ? null : label}
            </Link>
          </Tooltip>
        ))}
      </nav>
      <div className="border-t p-2">
        <Tooltip label="Expand sidebar" disabled={!isCollapsed}>
          <button
            type="button"
            onClick={onToggle}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-13 text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-[3px] focus-visible:ring-sidebar-ring',
              isCollapsed && 'justify-center px-0',
            )}
          >
            <ToggleIcon className="size-5 shrink-0" strokeWidth={1.75} />
            {isCollapsed ? null : 'Collapse'}
          </button>
        </Tooltip>
      </div>
    </aside>
  );
};
