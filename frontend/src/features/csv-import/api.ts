import { useMutation, useQueryClient } from '@tanstack/react-query';
import { invalidateMoney } from '@/features/transactions/api';
import { api, unwrap } from '@/lib/api';
import { inBatches, type ImportDraft } from './lib';

export interface CheckedDraft extends ImportDraft {
  /** The account already has this type and amount on that day. */
  duplicate: boolean;
}

const toRow = ({ date, type, amount, note, categoryId }: ImportDraft) => ({
  date,
  type,
  amount,
  note,
  categoryId,
});

/** Dry run: the server suggests categories and flags likely duplicates. Nothing is saved. */
export const useCheckImport = () =>
  useMutation({
    mutationFn: async ({ accountId, drafts }: { accountId: string; drafts: ImportDraft[] }) => {
      const checked: CheckedDraft[] = [];
      for (const batch of inBatches(drafts)) {
        const { data } = await unwrap(
          api.POST('/transactions/import', { body: { accountId, dryRun: true, rows: batch.map(toRow) } }),
        );
        checked.push(
          ...batch.map((draft, index) => ({
            ...draft,
            categoryId: data.rows[index]?.categoryId ?? draft.categoryId,
            duplicate: data.rows[index]?.duplicate ?? false,
          })),
        );
      }
      return checked;
    },
  });

/**
 * Saves the chosen rows, a batch at a time. Each batch is all or nothing; if a later one fails,
 * the error says how many were already saved so nothing is imported twice by retrying blindly.
 */
export const useSaveImport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ accountId, drafts }: { accountId: string; drafts: ImportDraft[] }) => {
      let created = 0;
      for (const batch of inBatches(drafts)) {
        try {
          const { data } = await unwrap(
            api.POST('/transactions/import', { body: { accountId, dryRun: false, rows: batch.map(toRow) } }),
          );
          created += data.created;
        } catch (error) {
          throw Object.assign(error instanceof Error ? error : new Error(String(error)), { created });
        }
      }
      return created;
    },
    onSettled: () => invalidateMoney(queryClient),
  });
};
