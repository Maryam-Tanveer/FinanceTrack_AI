import { createContext, use } from 'react';
import type { FormType, Transaction } from './lib';

export interface TransactionDialogOptions {
  /** Edit this transaction; without it the dialog adds a new one. */
  transaction?: Transaction;
  /** Start a new transaction as this type (e.g. a transfer). */
  type?: FormType;
  /** Start a new transaction on this account. */
  accountId?: string;
}

interface TransactionDialogApi {
  open: (options?: TransactionDialogOptions) => void;
}

export const TransactionDialogContext = createContext<TransactionDialogApi | null>(null);

export const useTransactionDialog = (): TransactionDialogApi => {
  const context = use(TransactionDialogContext);
  if (!context) throw new Error('useTransactionDialog needs a TransactionDialogProvider.');
  return context;
};
