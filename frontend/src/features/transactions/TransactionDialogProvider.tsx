import { useState, type ReactNode } from 'react';
import { TransactionDialog } from './components/TransactionDialog';
import { TransactionDialogContext, type TransactionDialogOptions } from './transaction-dialog-context';

/** Lets any screen (top bar, ⌘K, tables) open the add/edit transaction dialog. */
export const TransactionDialogProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<{ open: boolean; options: TransactionDialogOptions }>({
    open: false,
    options: {},
  });
  return (
    <TransactionDialogContext value={{ open: (options = {}) => setState({ open: true, options }) }}>
      {children}
      <TransactionDialog
        open={state.open}
        {...state.options}
        onOpenChange={(open) => setState((current) => ({ ...current, open }))}
      />
    </TransactionDialogContext>
  );
};
