import { createFileRoute, Link } from '@tanstack/react-router';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { GoogleButton } from '@/features/auth/components/GoogleButton';
import { SignUpForm } from '@/features/auth/components/SignUpForm';

export const Route = createFileRoute('/_auth/sign-up')({
  head: () => ({ meta: [{ title: 'Create account · FinTrack' }] }),
  component: SignUpPage,
});

function SignUpPage() {
  const search = Route.useSearch();
  return (
    <AuthShell
      title="Create your account"
      description="Track spending, budgets and goals in rupees. Free, and your data stays yours."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/sign-in" search={search} className="font-medium text-foreground hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <GoogleButton
        redirectTo={
          search.redirect ? `/onboarding?redirect=${encodeURIComponent(search.redirect)}` : '/onboarding'
        }
      />
      <SignUpForm redirectTo={search.redirect} />
    </AuthShell>
  );
}
