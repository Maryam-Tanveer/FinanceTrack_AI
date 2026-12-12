import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { budgetKeys, budgetsQueryOptions } from './queries';

export const useBudgets = (month: string) => useQuery(budgetsQueryOptions(month));

const useBudgetMutation = <T>(mutationFn: (input: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
  });
};

export const useCreateBudget = () =>
  useBudgetMutation((body: Schemas['CreateBudget']) => unwrap(api.POST('/budgets', { body })));

export const useUpdateBudget = () =>
  useBudgetMutation(({ id, body }: { id: string; body: Schemas['UpdateBudget'] }) =>
    unwrap(api.PATCH('/budgets/{id}', { params: { path: { id } }, body })),
  );

export const useDeleteBudget = () =>
  useBudgetMutation((id: string) => unwrap(api.DELETE('/budgets/{id}', { params: { path: { id } } })));
