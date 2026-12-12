import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth-client';
import { appUrl, authErrorMessage } from '../lib';

export const ResendVerification = ({ email }: { email: string }) => {
  const [isPending, setIsPending] = useState(false);

  const handleClick = async () => {
    setIsPending(true);
    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: appUrl('/verify-email?verified=1'),
    });
    setIsPending(false);
    if (error) toast.error(authErrorMessage(error));
    else toast.success(`Sent a new link to ${email}.`);
  };

  return (
    <Button variant="outline" onClick={handleClick} disabled={isPending} className="w-full">
      {isPending ? <Spinner /> : null}
      Resend verification email
    </Button>
  );
};
