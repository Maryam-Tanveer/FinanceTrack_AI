import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage, MIN_PASSWORD_LENGTH, resetPasswordSchema, type ResetPasswordValues } from '../lib';

export const ResetPasswordForm = ({ token }: { token: string }) => {
  const navigate = useNavigate();
  const [failure, setFailure] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = async ({ password }: ResetPasswordValues) => {
    setFailure(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) {
      setFailure(authErrorMessage(error));
      return;
    }
    toast.success('Password changed. Sign in with your new password.');
    await navigate({ to: '/sign-in' });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      {failure ? (
        <Alert variant="destructive">
          {failure}{' '}
          <Link to="/forgot-password" className="font-medium underline underline-offset-4">
            Get a new link
          </Link>
        </Alert>
      ) : null}
      <Field
        label="New password"
        error={errors.password?.message}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      >
        {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('password')} />}
      </Field>
      <Field label="Confirm new password" error={errors.confirm?.message}>
        {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('confirm')} />}
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? <Spinner /> : null}
        Change password
      </Button>
    </form>
  );
};
