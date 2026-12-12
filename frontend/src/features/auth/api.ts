import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Me, Schemas } from '@/lib/api-types';
import { authClient } from '@/lib/auth-client';
import { authKeys, configQueryOptions, meQueryOptions } from './queries';

/** The signed-in user inside the app layout, where the route guard guarantees a session. */
export const useMe = (): Me => {
  const { data } = useSuspenseQuery(meQueryOptions);
  if (!data) throw new Error('useMe is used outside a signed-in route.');
  return data;
};

export const usePublicConfig = () => useQuery(configQueryOptions);

/** Saves settings and updates the cached user right away, so appearance changes feel instant. */
export const useUpdateSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['UpdateSettingsBody']) =>
      (await unwrap(api.PATCH('/me/settings', { body }))).data,
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: authKeys.me });
      const previous = queryClient.getQueryData<Me | null>(authKeys.me);
      if (previous) {
        const { onboardingCompleted: _ignored, ...changes } = body;
        queryClient.setQueryData<Me>(authKeys.me, {
          ...previous,
          settings: { ...previous.settings, ...changes },
        });
      }
      return { previous };
    },
    onError: (_error, _body, context) => {
      if (context?.previous !== undefined) queryClient.setQueryData(authKeys.me, context.previous);
    },
    onSuccess: (settings) => {
      queryClient.setQueryData<Me | null>(authKeys.me, (me) => (me ? { ...me, settings } : me));
    },
  });
};

export const useSignOut = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => authClient.signOut(),
    onSettled: () => {
      // Nothing from the previous user may stay in memory.
      queryClient.clear();
    },
  });
};
