import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import type { Kameti } from './lib';
import { kametiInviteQueryOptions, kametiKeys, kametiQueryOptions, kametisQueryOptions } from './queries';

export const useKametis = () => useQuery(kametisQueryOptions);
export const useKameti = (id: string) => useQuery(kametiQueryOptions(id));
export const useKametiInvite = (code: string) => useQuery(kametiInviteQueryOptions(code));

/**
 * Almost every change answers with the whole kameti, which goes straight into the cache, so the
 * buttons are free again at once; anything else refetches it. The list (turns, paid this round) is
 * refreshed in the background after any change.
 */
const useKametiMutation = <T, R>(kametiId: string, mutationFn: (input: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  const refetch = () => void queryClient.invalidateQueries({ queryKey: kametiKeys.detail(kametiId) });
  return useMutation({
    mutationFn,
    onSuccess: (result) => {
      if (result && typeof result === 'object' && 'rounds' in result) {
        queryClient.setQueryData(kametiKeys.detail(kametiId), result as unknown as Kameti);
      } else {
        refetch();
      }
    },
    onError: refetch,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: kametiKeys.list() }),
  });
};

const path = (id: string) => ({ params: { path: { id } } });

export const useCreateKameti = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['CreateKameti']) => (await unwrap(api.POST('/kametis', { body }))).data,
    onSuccess: (kameti) => queryClient.setQueryData(kametiKeys.detail(kameti.id), kameti),
    onSettled: () => queryClient.invalidateQueries({ queryKey: kametiKeys.list() }),
  });
};

export const useUpdateKameti = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async (body: Schemas['UpdateKameti']) =>
      (await unwrap(api.PATCH('/kametis/{id}', { ...path(kametiId), body }))).data,
  );

/** Deleting or leaving: the cached kameti goes, and the list is refreshed. */
const useLeaveMutation = <T>(kametiId: string, mutationFn: (input: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: kametiKeys.list() });
      queryClient.removeQueries({ queryKey: kametiKeys.detail(kametiId) });
    },
  });
};

export const useDeleteKameti = (kametiId: string) =>
  useLeaveMutation(kametiId, () => unwrap(api.DELETE('/kametis/{id}', path(kametiId))));

export const useLeaveKameti = (kametiId: string) =>
  useLeaveMutation(kametiId, (memberId: string) =>
    unwrap(api.DELETE('/kametis/{id}/members/{memberId}', { params: { path: { id: kametiId, memberId } } })),
  );

export const useAddKametiMember = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async (body: Schemas['AddKametiMember']) =>
      (await unwrap(api.POST('/kametis/{id}/members', { ...path(kametiId), body }))).data,
  );

export const useRenameKametiMember = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async ({ memberId, displayName }: { memberId: string; displayName: string }) =>
      (
        await unwrap(
          api.PATCH('/kametis/{id}/members/{memberId}', {
            params: { path: { id: kametiId, memberId } },
            body: { displayName },
          }),
        )
      ).data,
  );

export const useRemoveKametiMember = (kametiId: string) =>
  useKametiMutation(kametiId, (memberId: string) =>
    unwrap(api.DELETE('/kametis/{id}/members/{memberId}', { params: { path: { id: kametiId, memberId } } })),
  );

export const useSetKametiOrder = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async (memberIds: string[]) =>
      (await unwrap(api.PUT('/kametis/{id}/order', { ...path(kametiId), body: { memberIds } }))).data,
  );

export const useRecordKametiPayment = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async (body: Schemas['KametiPaymentInput']) =>
      (await unwrap(api.POST('/kametis/{id}/payments', { ...path(kametiId), body }))).data,
  );

const paymentPath = (id: string, paymentId: string) => ({ params: { path: { id, paymentId } } });

export const useConfirmKametiPayment = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async (paymentId: string) =>
      (await unwrap(api.POST('/kametis/{id}/payments/{paymentId}/confirm', paymentPath(kametiId, paymentId))))
        .data,
  );

export const useUndoKametiPayment = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async (paymentId: string) =>
      (await unwrap(api.DELETE('/kametis/{id}/payments/{paymentId}', paymentPath(kametiId, paymentId)))).data,
  );

export const useSetKametiPayout = (kametiId: string) =>
  useKametiMutation(
    kametiId,
    async ({ round, received }: { round: number; received: boolean }) =>
      (
        await unwrap(
          api.PUT('/kametis/{id}/rounds/{round}/payout', {
            params: { path: { id: kametiId, round } },
            body: { received },
          }),
        )
      ).data,
  );

export const useCreateKametiInvite = (kametiId: string) =>
  useKametiMutation(kametiId, async () => unwrap(api.POST('/kametis/{id}/invites', path(kametiId))));

export const useRevokeKametiInvite = (kametiId: string) =>
  useKametiMutation(kametiId, (inviteId: string) =>
    unwrap(api.DELETE('/kametis/{id}/invites/{inviteId}', { params: { path: { id: kametiId, inviteId } } })),
  );

export const useAcceptKametiInvite = (code: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['AcceptKametiInvite']) =>
      (await unwrap(api.POST('/kameti-invites/{code}/accept', { params: { path: { code } }, body }))).data,
    onSuccess: (kameti) => queryClient.setQueryData(kametiKeys.detail(kameti.id), kameti),
    onSettled: () => queryClient.invalidateQueries({ queryKey: kametiKeys.list() }),
  });
};
