import type { QueryClient } from '@tanstack/react-query';
import { redirect } from '@tanstack/react-router';
import type { Me } from '@/lib/api-types';
import { meQueryOptions } from './queries';

/** Route guard: the signed-in user, or a redirect to sign-in that returns here afterwards. */
export const requireUser = async (queryClient: QueryClient, returnTo: string): Promise<Me> => {
  const me = await queryClient.ensureQueryData(meQueryOptions);
  if (!me) throw redirect({ to: '/sign-in', search: { redirect: returnTo } });
  return me;
};

export const isOnboarded = (me: Me): boolean => me.settings.onboardingCompletedAt !== null;
