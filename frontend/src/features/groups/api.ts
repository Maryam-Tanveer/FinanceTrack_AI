import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import type { Group } from './lib';
import {
  groupActivityQueryOptions,
  groupKeys,
  groupQueryOptions,
  groupsQueryOptions,
  invitePreviewQueryOptions,
} from './queries';

export const useGroups = () => useQuery(groupsQueryOptions);
export const useGroup = (id: string) => useQuery(groupQueryOptions(id));
export const useGroupActivity = (id: string) => useQuery(groupActivityQueryOptions(id));
export const useInvitePreview = (code: string) => useQuery(invitePreviewQueryOptions(code));

/**
 * After any change in a group, its page, its activity and the list (balances, member counts) are
 * refreshed. A change that answers with the whole group puts it straight into the cache.
 */
const useGroupMutation = <T, R>(groupId: string, mutationFn: (input: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (result) => {
      if (result && typeof result === 'object' && 'members' in result) {
        queryClient.setQueryData(groupKeys.detail(groupId), result as unknown as Group);
      }
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: groupKeys.group(groupId) }),
        queryClient.invalidateQueries({ queryKey: groupKeys.list() }),
      ]),
  });
};

const path = (id: string) => ({ params: { path: { id } } });

export const useCreateGroup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['CreateGroup']) => (await unwrap(api.POST('/groups', { body }))).data,
    onSuccess: (group) => queryClient.setQueryData(groupKeys.detail(group.id), group),
    onSettled: () => queryClient.invalidateQueries({ queryKey: groupKeys.list() }),
  });
};

export const useUpdateGroup = (groupId: string) =>
  useGroupMutation(
    groupId,
    async (body: Schemas['UpdateGroup']) =>
      (await unwrap(api.PATCH('/groups/{id}', { ...path(groupId), body }))).data,
  );

/** Leaving or deleting: the group's cached page goes, and the list is refreshed. */
const useLeaveMutation = <T>(groupId: string, mutationFn: (input: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: groupKeys.list() });
      queryClient.removeQueries({ queryKey: groupKeys.group(groupId) });
    },
  });
};

export const useDeleteGroup = (groupId: string) =>
  useLeaveMutation(groupId, () => unwrap(api.DELETE('/groups/{id}', path(groupId))));

export const useLeaveGroup = (groupId: string) =>
  useLeaveMutation(groupId, (memberId: string) =>
    unwrap(api.DELETE('/groups/{id}/members/{memberId}', { params: { path: { id: groupId, memberId } } })),
  );

export const useAddMember = (groupId: string) =>
  useGroupMutation(
    groupId,
    async (body: Schemas['AddGroupMember']) =>
      (await unwrap(api.POST('/groups/{id}/members', { ...path(groupId), body }))).data,
  );

export const useUpdateMember = (groupId: string) =>
  useGroupMutation(
    groupId,
    async ({ memberId, body }: { memberId: string; body: Schemas['UpdateGroupMember'] }) =>
      (
        await unwrap(
          api.PATCH('/groups/{id}/members/{memberId}', { params: { path: { id: groupId, memberId } }, body }),
        )
      ).data,
  );

export const useRemoveMember = (groupId: string) =>
  useGroupMutation(groupId, (memberId: string) =>
    unwrap(api.DELETE('/groups/{id}/members/{memberId}', { params: { path: { id: groupId, memberId } } })),
  );

export const useSaveExpense = (groupId: string) =>
  useGroupMutation(
    groupId,
    async ({ expenseId, body }: { expenseId?: string; body: Schemas['GroupExpenseInput'] }) =>
      (
        await unwrap(
          expenseId
            ? api.PUT('/groups/{id}/expenses/{expenseId}', {
                params: { path: { id: groupId, expenseId } },
                body,
              })
            : api.POST('/groups/{id}/expenses', { ...path(groupId), body }),
        )
      ).data,
  );

export const useDeleteExpense = (groupId: string) =>
  useGroupMutation(groupId, (expenseId: string) =>
    unwrap(api.DELETE('/groups/{id}/expenses/{expenseId}', { params: { path: { id: groupId, expenseId } } })),
  );

export const useAddSettlement = (groupId: string) =>
  useGroupMutation(
    groupId,
    async (body: Schemas['GroupSettlementInput']) =>
      (await unwrap(api.POST('/groups/{id}/settlements', { ...path(groupId), body }))).data,
  );

export const useDeleteSettlement = (groupId: string) =>
  useGroupMutation(groupId, (settlementId: string) =>
    unwrap(
      api.DELETE('/groups/{id}/settlements/{settlementId}', {
        params: { path: { id: groupId, settlementId } },
      }),
    ),
  );

export const useCreateInvite = (groupId: string) =>
  useGroupMutation(groupId, async () => (await unwrap(api.POST('/groups/{id}/invites', path(groupId)))).data);

export const useRevokeInvite = (groupId: string) =>
  useGroupMutation(groupId, (inviteId: string) =>
    unwrap(api.DELETE('/groups/{id}/invites/{inviteId}', { params: { path: { id: groupId, inviteId } } })),
  );

export const useAcceptInvite = (code: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['AcceptInvite']) =>
      (await unwrap(api.POST('/invites/{code}/accept', { params: { path: { code } }, body }))).data,
    onSuccess: async (group) => {
      queryClient.setQueryData(groupKeys.detail(group.id), group);
      await queryClient.invalidateQueries({ queryKey: groupKeys.list() });
    },
  });
};
