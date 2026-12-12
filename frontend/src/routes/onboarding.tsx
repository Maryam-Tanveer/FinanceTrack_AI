import { createFileRoute, redirect } from '@tanstack/react-router';
import { useMe } from '@/features/auth/api';
import { isOnboarded, requireUser } from '@/features/auth/guards';
import { OnboardingWizard } from '@/features/onboarding/components/OnboardingWizard';
import { AppearanceSync } from '@/features/settings/components/AppearanceSync';

export const Route = createFileRoute('/onboarding')({
  beforeLoad: async ({ context, location }) => {
    const me = await requireUser(context.queryClient, location.href);
    if (isOnboarded(me)) throw redirect({ to: '/dashboard' });
  },
  head: () => ({ meta: [{ title: 'Set up · FinTrack' }] }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const me = useMe();
  return (
    <>
      <AppearanceSync settings={me.settings} />
      <OnboardingWizard />
    </>
  );
}
