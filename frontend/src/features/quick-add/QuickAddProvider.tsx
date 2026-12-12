import { useState, type ReactNode } from 'react';
import { QuickAddDialog } from './components/QuickAddDialog';
import { QuickAddContext } from './quick-add-context';

/** Lets the top bar, the tab bar and ⌘K open Quick add. Needs the TransactionDialogProvider above it. */
export const QuickAddProvider = ({ children }: { children: ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  // A new session each time it opens, so it always starts empty.
  const [session, setSession] = useState(0);
  const open = () => {
    setSession((value) => value + 1);
    setIsOpen(true);
  };
  return (
    <QuickAddContext value={{ open }}>
      {children}
      <QuickAddDialog key={session} open={isOpen} onOpenChange={setIsOpen} />
    </QuickAddContext>
  );
};
