import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import { isApiError } from '@/lib/api-error';
import type { Me } from '@/lib/api-types';

export const authKeys = {
  me: ['me'] as const,
  config: ['config'] as const,
};

/** The signed-in user, or null when there is no session. */
export const meQueryOptions = queryOptions({
  queryKey: authKeys.me,
  queryFn: async (): Promise<Me | null> => {
    try {
      return (await unwrap(api.GET('/me'))).data;
    } catch (error) {
      if (isApiError(error) && error.status === 401) return null;
      throw error;
    }
  },
  staleTime: 5 * 60 * 1000,
});

/** Which sign-in options this deployment offers. Rarely changes. */
export const configQueryOptions = queryOptions({
  queryKey: authKeys.config,
  queryFn: () => unwrap(api.GET('/config')),
  staleTime: Infinity,
});

/**
 * Loads the session again right after signing in or up. Route guards read the cache, and a
 * cached "no session" would otherwise bounce the user back to sign-in.
 */
export const refreshSession = (queryClient: QueryClient): Promise<Me | null> =>
  queryClient.fetchQuery({ ...meQueryOptions, staleTime: 0 });
