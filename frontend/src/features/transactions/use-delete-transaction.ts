import { toast } from 'sonner';
import { errorMessage } from '@/lib/api-error';
import { useDeleteTransaction, useRestoreTransaction } from './api';

/** Deletes right away and offers Undo in the toast, instead of asking "Are you sure?". */
export const useDeleteTransactionWithUndo = () => {
  const deleteTransaction = useDeleteTransaction();
  const restoreTransaction = useRestoreTransaction();
  return (id: string) =>
    deleteTransaction.mutate(id, {
      onSuccess: () =>
        toast('Transaction deleted', {
          action: {
            label: 'Undo',
            onClick: () =>
              restoreTransaction.mutate(id, {
                onSuccess: () => toast.success('Transaction restored'),
                onError: (error) => toast.error(errorMessage(error)),
              }),
          },
        }),
      onError: (error) => toast.error(errorMessage(error)),
    });
};
