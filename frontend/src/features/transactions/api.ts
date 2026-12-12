import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { accountKeys } from '@/features/accounts/queries';
import { budgetKeys } from '@/features/budgets/queries';
import { personKeys } from '@/features/persons/queries';
import { statsKeys } from '@/features/stats/queries';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { recentTransactionsOptions, transactionKeys } from './queries';

/** A transaction changes balances, stats, budget spending and debts too, so all of them are refreshed. */
export const invalidateMoney = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
    queryClient.invalidateQueries({ queryKey: accountKeys.all }),
    queryClient.invalidateQueries({ queryKey: statsKeys.all }),
    queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
    queryClient.invalidateQueries({ queryKey: personKeys.all }),
  ]);

export const useRecentTransactions = (limit = 6) => useQuery(recentTransactionsOptions(limit));

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['CreateTransaction']) =>
      (await unwrap(api.POST('/transactions', { body }))).data,
    onSettled: () => invalidateMoney(queryClient),
  });
};

export const useUpdateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Schemas['UpdateTransaction'] }) =>
      (await unwrap(api.PATCH('/transactions/{id}', { params: { path: { id } }, body }))).data,
    onSettled: () => invalidateMoney(queryClient),
  });
};

export const useDeleteTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/transactions/{id}', { params: { path: { id } } })),
    onSettled: () => invalidateMoney(queryClient),
  });
};

export const useRestoreTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/transactions/{id}/restore', { params: { path: { id } } })),
    onSettled: () => invalidateMoney(queryClient),
  });
};
