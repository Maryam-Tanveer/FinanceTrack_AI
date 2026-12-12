import { useState, type ReactNode } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QuickAddProvider } from '@/features/quick-add/QuickAddProvider';
import { TransactionDialogProvider } from '@/features/transactions/TransactionDialogProvider';
import { useStoredFlag } from '@/hooks/use-local-storage';
import { CommandPalette } from './CommandPalette';
import { MobileTabBar } from './MobileTabBar';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/** Signed-in layout: sidebar (desktop) or tab bar (phone), top bar, and the page. */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const [isCollapsed, setIsCollapsed] = useStoredFlag('fintrack.sidebar-collapsed', false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  return (
    <TooltipProvider delayDuration={300}>
      <TransactionDialogProvider>
        <QuickAddProvider>
          <div className="flex min-h-dvh">
            <Sidebar isCollapsed={isCollapsed} onToggle={() => setIsCollapsed(!isCollapsed)} />
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar onOpenCommand={() => setIsCommandOpen(true)} />
              <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 pb-24 md:px-6 md:pt-8 md:pb-12">
                {children}
              </main>
            </div>
          </div>
          <MobileTabBar />
          <CommandPalette open={isCommandOpen} onOpenChange={setIsCommandOpen} />
        </QuickAddProvider>
      </TransactionDialogProvider>
    </TooltipProvider>
  );
};
