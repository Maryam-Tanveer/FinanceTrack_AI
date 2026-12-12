import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { ResendVerification } from '@/features/auth/components/ResendVerification';
import { authErrorMessage } from '@/features/auth/lib';
import { meQueryOptions } from '@/features/auth/queries';

// Two visits: right after sign-up (`email`), and from the emailed link (`verified=1` or `error`).
const searchSchema = z.object({
  email: z.string().optional(),
  verified: z.coerce.number().optional(),
  error: z.string().optional(),
});

export const Route = createFileRoute('/verify-email')({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: 'Verify your email · FinTrack' }] }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { email, verified, error } = Route.useSearch();
  const { data: me } = useQuery(meQueryOptions);

  if (error) {
    return (
      <AuthShell title="That link did not work">
        <Alert variant="destructive">{authErrorMessage({ code: error })}</Alert>
        <div className="mt-5 grid gap-3">
          {email ? <ResendVerification email={email} /> : null}
          <Button asChild variant="outline">
            <Link to="/sign-in">Back to sign in</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (verified) {
    return (
      <AuthShell title="Email verified" description="Your account is ready.">
        <Button asChild className="w-full">
          {me ? <Link to="/onboarding">Continue</Link> : <Link to="/sign-in">Sign in</Link>}
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Check your inbox"
      description={
        <>
          We sent a verification link to{' '}
          <span className="font-medium text-foreground">{email ?? 'your email'}</span>. Open it on this device
          to finish creating your account.
        </>
      }
      footer={
        <Link to="/sign-in" className="font-medium text-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      {email ? <ResendVerification email={email} /> : null}
    </AuthShell>
  );
}
