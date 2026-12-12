import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { safeRedirect } from '@/features/auth/lib';
import { meQueryOptions } from '@/features/auth/queries';

const searchSchema = z.object({ redirect: z.string().optional() });

/** Sign-in and sign-up: signed-in users are sent on to the app. */
export const Route = createFileRoute('/_auth')({
  validateSearch: searchSchema,
  beforeLoad: async ({ context, search }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions);
    if (me) throw redirect({ to: safeRedirect(search.redirect) });
  },
  component: Outlet,
});
