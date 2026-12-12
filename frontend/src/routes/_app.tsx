import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { AppShell } from '@/components/layout/AppShell';
import { useMe } from '@/features/auth/api';
import { isOnboarded, requireUser } from '@/features/auth/guards';
import { AppearanceSync } from '@/features/settings/components/AppearanceSync';

/** Every signed-in screen. New users finish onboarding first. */
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context, location }) => {
    const me = await requireUser(context.queryClient, location.href);
    // Deep links (like a group invite) wait until onboarding is done.
    if (!isOnboarded(me)) throw redirect({ to: '/onboarding', search: { redirect: location.href } });
  },
  component: AppLayout,
});

function AppLayout() {
  const me = useMe();
  return (
    <>
      <AppearanceSync settings={me.settings} />
      <AppShell>
        <Outlet />
      </AppShell>
    </>
  );
}
