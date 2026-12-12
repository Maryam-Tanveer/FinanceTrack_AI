import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { accountKeys, accountsQueryOptions } from './queries';

export const useAccounts = (includeArchived = false) => useQuery(accountsQueryOptions(includeArchived));

export const useCreateAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['CreateAccount']) =>
      (await unwrap(api.POST('/accounts', { body }))).data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountKeys.all }),
  });
};
