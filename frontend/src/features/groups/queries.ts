import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const groupKeys = {
  all: ['groups'] as const,
  list: () => [...groupKeys.all, 'list'] as const,
  group: (id: string) => [...groupKeys.all, 'group', id] as const,
  detail: (id: string) => [...groupKeys.group(id), 'detail'] as const,
  activity: (id: string) => [...groupKeys.group(id), 'activity'] as const,
  invite: (code: string) => [...groupKeys.all, 'invite', code] as const,
};

/** All the user's groups, archived ones included, with where they stand in each. */
export const groupsQueryOptions = queryOptions({
  queryKey: groupKeys.list(),
  queryFn: async () =>
    (await unwrap(api.GET('/groups', { params: { query: { includeArchived: 'true' } } }))).data,
});

export const groupQueryOptions = (id: string) =>
  queryOptions({
    queryKey: groupKeys.detail(id),
    queryFn: async () => (await unwrap(api.GET('/groups/{id}', { params: { path: { id } } }))).data,
  });

export const groupActivityQueryOptions = (id: string) =>
  queryOptions({
    queryKey: groupKeys.activity(id),
    queryFn: async () => (await unwrap(api.GET('/groups/{id}/activity', { params: { path: { id } } }))).data,
  });

export const invitePreviewQueryOptions = (code: string) =>
  queryOptions({
    queryKey: groupKeys.invite(code),
    queryFn: async () => (await unwrap(api.GET('/invites/{code}', { params: { path: { code } } }))).data,
    retry: false,
  });
