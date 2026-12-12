import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const kametiKeys = {
  all: ['kametis'] as const,
  list: () => [...kametiKeys.all, 'list'] as const,
  detail: (id: string) => [...kametiKeys.all, 'detail', id] as const,
  invite: (code: string) => [...kametiKeys.all, 'invite', code] as const,
};

export const kametisQueryOptions = queryOptions({
  queryKey: kametiKeys.list(),
  queryFn: async () => (await unwrap(api.GET('/kametis'))).data,
});

export const kametiQueryOptions = (id: string) =>
  queryOptions({
    queryKey: kametiKeys.detail(id),
    queryFn: async () => (await unwrap(api.GET('/kametis/{id}', { params: { path: { id } } }))).data,
  });

export const kametiInviteQueryOptions = (code: string) =>
  queryOptions({
    queryKey: kametiKeys.invite(code),
    queryFn: async () =>
      (await unwrap(api.GET('/kameti-invites/{code}', { params: { path: { code } } }))).data,
    retry: false,
  });
