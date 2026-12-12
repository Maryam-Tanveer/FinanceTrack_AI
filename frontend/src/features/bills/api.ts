import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateMoney } from '@/features/transactions/api';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { billKeys, billsQueryOptions } from './queries';

export const useBills = () => useQuery(billsQueryOptions);

const useBillMutation = <T>(mutationFn: (input: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: billKeys.all }),
  });
};

export const useCreateBill = () =>
  useBillMutation((body: Schemas['CreateRecurringBill']) => unwrap(api.POST('/bills', { body })));

export const useUpdateBill = () =>
  useBillMutation(({ id, body }: { id: string; body: Schemas['UpdateRecurringBill'] }) =>
    unwrap(api.PATCH('/bills/{id}', { params: { path: { id } }, body })),
  );

export const useDeleteBill = () =>
  useBillMutation((id: string) => unwrap(api.DELETE('/bills/{id}', { params: { path: { id } } })));

/** Logs the payment as an expense and moves the bill to its next due date. */
export const usePayBill = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Schemas['PayRecurringBill'] }) =>
      (await unwrap(api.POST('/bills/{id}/pay', { params: { path: { id } }, body }))).data,
    onSettled: () =>
      Promise.all([invalidateMoney(queryClient), queryClient.invalidateQueries({ queryKey: billKeys.all })]),
  });
};
