import { createFileRoute, Link } from '@tanstack/react-router';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { ResetPasswordForm } from '@/features/auth/components/ResetPasswordForm';
import { authErrorMessage } from '@/features/auth/lib';

// The emailed link goes through the backend, which redirects here with `token` (or `error`).
const searchSchema = z.object({ token: z.string().optional(), error: z.string().optional() });

export const Route = createFileRoute('/reset-password')({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: 'Choose a new password · FinTrack' }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token, error } = Route.useSearch();
  return (
    <AuthShell title="Choose a new password">
      {token && !error ? (
        <ResetPasswordForm token={token} />
      ) : (
        <Alert variant="destructive">
          {authErrorMessage({ code: error ?? 'INVALID_TOKEN' })}{' '}
          <Link to="/forgot-password" className="font-medium underline underline-offset-4">
            Get a new link
          </Link>
        </Alert>
      )}
    </AuthShell>
  );
}
