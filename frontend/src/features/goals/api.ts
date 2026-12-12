import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';

export const goalKeys = { all: ['goals'] as const };

export const useCreateGoal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['CreateSavingsGoal']) =>
      (await unwrap(api.POST('/goals', { body }))).data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
};
