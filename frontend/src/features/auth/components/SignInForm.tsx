import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage, signInSchema, type SignInValues } from '../lib';
import { refreshSession } from '../queries';

export const SignInForm = ({ redirectTo }: { redirectTo: string }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<{ message: string; unverifiedEmail?: string } | null>(null);
  const { register, handleSubmit, formState } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = async (values: SignInValues) => {
    setFailure(null);
    const { error } = await authClient.signIn.email(values);
    if (error) {
      setFailure({
        message: authErrorMessage(error),
        unverifiedEmail: error.code === 'EMAIL_NOT_VERIFIED' ? values.email : undefined,
      });
      return;
    }
    await refreshSession(queryClient);
    await navigate({ to: redirectTo });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      {failure ? (
        <Alert variant="destructive">
          {failure.message}{' '}
          {failure.unverifiedEmail ? (
            <Link
              to="/verify-email"
              search={{ email: failure.unverifiedEmail }}
              className="font-medium underline underline-offset-4"
            >
              Resend the link
            </Link>
          ) : null}
        </Alert>
      ) : null}
      <Field label="Email" error={errors.email?.message}>
        {(control) => <Input {...control} type="email" autoComplete="email" {...register('email')} />}
      </Field>
      <Field
        label="Password"
        error={errors.password?.message}
        aside={
          <Link to="/forgot-password" className="text-13 text-muted-foreground hover:text-foreground">
            Forgot password?
          </Link>
        }
      >
        {(control) => (
          <PasswordInput {...control} autoComplete="current-password" {...register('password')} />
        )}
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? <Spinner /> : null}
        Sign in
      </Button>
    </form>
  );
};
