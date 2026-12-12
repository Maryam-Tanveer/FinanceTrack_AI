import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth-client';
import { appUrl, authErrorMessage, forgotPasswordSchema, type ForgotPasswordValues } from '../lib';

export const ForgotPasswordForm = () => {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = async ({ email }: ForgotPasswordValues) => {
    setFailure(null);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: appUrl('/reset-password') });
    if (error) {
      setFailure(authErrorMessage(error));
      return;
    }
    // The server answers the same whether or not the account exists, and so do we.
    setSentTo(email);
  };

  if (sentTo) {
    return (
      <Alert variant="success">
        If an account exists for <span className="font-medium">{sentTo}</span>, a reset link is on its way. It
        works for one hour.
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      {failure ? <Alert variant="destructive">{failure}</Alert> : null}
      <Field label="Email" error={errors.email?.message}>
        {(control) => <Input {...control} type="email" autoComplete="email" {...register('email')} />}
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? <Spinner /> : null}
        Send reset link
      </Button>
    </form>
  );
};
