import { createFileRoute, Link } from '@tanstack/react-router';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { GoogleButton } from '@/features/auth/components/GoogleButton';
import { SignInForm } from '@/features/auth/components/SignInForm';
import { safeRedirect } from '@/features/auth/lib';

export const Route = createFileRoute('/_auth/sign-in')({
  head: () => ({ meta: [{ title: 'Sign in · FinTrack' }] }),
  component: SignInPage,
});

function SignInPage() {
  const search = Route.useSearch();
  const redirectTo = safeRedirect(search.redirect);
  return (
    <AuthShell
      title="Sign in"
      description="Welcome back. Pick up where you left off."
      footer={
        <>
          No account yet?{' '}
          <Link to="/sign-up" search={search} className="font-medium text-foreground hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <GoogleButton redirectTo={redirectTo} />
      <SignInForm redirectTo={redirectTo} />
    </AuthShell>
  );
}
