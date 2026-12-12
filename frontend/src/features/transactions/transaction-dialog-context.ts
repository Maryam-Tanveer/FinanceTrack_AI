import { createContext, use } from 'react';
import type { FormType, PersonType, Transaction } from './lib';

export interface TransactionDialogOptions {
  /** Edit this transaction; without it the dialog adds a new one. */
  transaction?: Transaction;
  /** Start a new transaction as this type (e.g. a transfer, or money lent to someone). */
  type?: FormType | PersonType;
  /** Start a new transaction on this account. */
  accountId?: string;
  /** Start a person entry with this person. */
  personId?: string;
  /** Start with this amount in minor units, e.g. the open balance when settling up. */
  amount?: number;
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
