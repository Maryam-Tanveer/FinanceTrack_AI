import { Link } from '@tanstack/react-router';
import { Plus, Search } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { modifierKeyLabel } from '@/lib/platform';
import { useTransactionDialog } from '@/features/transactions/transaction-dialog-context';
import { UserMenu } from './UserMenu';

/** Search (⌘K), quick add and the account menu. On phones it also carries the logo. */
export const TopBar = ({ onOpenCommand }: { onOpenCommand: () => void }) => {
  const transactionDialog = useTransactionDialog();
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 md:px-6">
        <Link
          to="/dashboard"
          className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring md:hidden"
        >
          <Logo />
        </Link>
        <button
          type="button"
          onClick={onOpenCommand}
          className="ml-auto flex h-9 items-center gap-2 rounded-md text-13 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring max-md:w-9 max-md:justify-center md:mr-auto md:ml-0 md:w-72 md:border md:px-3"
          aria-label="Search and commands"
        >
          <Search className="size-4 shrink-0" strokeWidth={1.75} />
          <span className="hidden md:inline">Search or jump to...</span>
          <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-sans text-xs md:inline">
            {modifierKeyLabel()} K
          </kbd>
        </button>
        <Button className="hidden md:inline-flex" onClick={() => transactionDialog.open()}>
          <Plus />
          Add transaction
        </Button>
        <UserMenu />
      </div>
    </header>
  );
};
