import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { useMe } from '@/features/auth/api';
import { isOnboarded, requireUser } from '@/features/auth/guards';
import { safeRedirect } from '@/features/auth/lib';
import { OnboardingWizard } from '@/features/onboarding/components/OnboardingWizard';
import { AppearanceSync } from '@/features/settings/components/AppearanceSync';

/** Where to go once set up, e.g. the invite link that brought a new user here. */
const searchSchema = z.object({ redirect: z.string().optional() });

export const Route = createFileRoute('/onboarding')({
  validateSearch: searchSchema,
  beforeLoad: async ({ context, location, search }) => {
    const me = await requireUser(context.queryClient, location.href);
    if (isOnboarded(me)) throw redirect({ to: safeRedirect(search.redirect) });
  },
  head: () => ({ meta: [{ title: 'Set up · FinTrack' }] }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const me = useMe();
  const search = Route.useSearch();
  return (
    <>
      <AppearanceSync settings={me.settings} />
      <OnboardingWizard redirectTo={safeRedirect(search.redirect)} />
    </>
  );
}
