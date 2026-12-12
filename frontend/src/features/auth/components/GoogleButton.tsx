import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth-client';
import { usePublicConfig } from '../api';
import { appUrl, authErrorMessage } from '../lib';

interface GoogleButtonProps {
  /** Where to land after signing in (an in-app path). */
  redirectTo: string;
}

/** "Continue with Google". Hidden when the server has no Google credentials. */
export const GoogleButton = ({ redirectTo }: GoogleButtonProps) => {
  const { data: config } = usePublicConfig();
  const [isPending, setIsPending] = useState(false);
  if (!config?.googleSignIn) return null;

  const handleClick = async () => {
    setIsPending(true);
    const { error } = await authClient.signIn.social({
      provider: 'google',
      callbackURL: appUrl(redirectTo),
      newUserCallbackURL: appUrl('/onboarding'),
      errorCallbackURL: appUrl('/sign-in'),
    });
    // On success the browser is already leaving for Google.
    if (error) {
      setIsPending(false);
      toast.error(authErrorMessage(error));
    }
  };

  return (
    <>
      <Button variant="outline" className="w-full" onClick={handleClick} disabled={isPending}>
        {isPending ? <Spinner /> : <img src="/google.svg" alt="" className="size-4" />}
        Continue with Google
      </Button>
      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
    </>
  );
};
