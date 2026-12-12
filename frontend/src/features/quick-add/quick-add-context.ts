import { createContext, use } from 'react';

interface QuickAddApi {
  /** Opens Quick add: type, say or snap a transaction, then confirm. */
  open: () => void;
}

export const QuickAddContext = createContext<QuickAddApi | null>(null);

export const useQuickAdd = (): QuickAddApi => {
  const context = use(QuickAddContext);
  if (!context) throw new Error('useQuickAdd needs a QuickAddProvider.');
  return context;
};
