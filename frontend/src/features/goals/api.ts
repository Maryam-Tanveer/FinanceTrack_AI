import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { goalKeys, goalsQueryOptions } from './queries';

export const useGoals = () => useQuery(goalsQueryOptions);

const useGoalMutation = <T>(mutationFn: (input: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
};

export const useCreateGoal = () =>
  useGoalMutation((body: Schemas['CreateSavingsGoal']) => unwrap(api.POST('/goals', { body })));

export const useUpdateGoal = () =>
  useGoalMutation(({ id, body }: { id: string; body: Schemas['UpdateSavingsGoal'] }) =>
    unwrap(api.PATCH('/goals/{id}', { params: { path: { id } }, body })),
  );

export const useDeleteGoal = () =>
  useGoalMutation((id: string) => unwrap(api.DELETE('/goals/{id}', { params: { path: { id } } })));

/** Adds money to a goal, or takes it out with a negative amount. Returns the updated goal. */
export const useContributeToGoal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) =>
      (await unwrap(api.POST('/goals/{id}/contributions', { params: { path: { id } }, body: { amount } })))
        .data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
};
