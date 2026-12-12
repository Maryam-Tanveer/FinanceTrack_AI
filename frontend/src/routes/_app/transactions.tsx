import { createFileRoute } from '@tanstack/react-router';
import { TransactionsPage } from '@/features/transactions/components/TransactionsPage';
import { transactionSearchSchema } from '@/features/transactions/lib';

export const Route = createFileRoute('/_app/transactions')({
  validateSearch: transactionSearchSchema,
  head: () => ({ meta: [{ title: 'Transactions · FinTrack' }] }),
  component: TransactionsPage,
});
