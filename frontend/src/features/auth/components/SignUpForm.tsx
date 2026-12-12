import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth-client';
import { appUrl, authErrorMessage, MIN_PASSWORD_LENGTH, signUpSchema, type SignUpValues } from '../lib';
import { refreshSession } from '../queries';

/** `redirectTo`: where to continue after onboarding, e.g. the invite link that led here. */
export const SignUpForm = ({ redirectTo }: { redirectTo?: string }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = async (values: SignUpValues) => {
    setFailure(null);
    const { data, error } = await authClient.signUp.email({
      ...values,
      // The verification email links back here; the page then continues to onboarding.
      callbackURL: appUrl('/verify-email?verified=1'),
    });
    if (error) {
      setFailure(authErrorMessage(error));
      return;
    }
    // Without a session token the server wants the email verified before the first sign-in.
    if (!data.token) {
      await navigate({ to: '/verify-email', search: { email: values.email } });
      return;
    }
    await refreshSession(queryClient);
    await navigate({ to: '/onboarding', search: { redirect: redirectTo } });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      {failure ? <Alert variant="destructive">{failure}</Alert> : null}
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} autoComplete="name" {...register('name')} />}
      </Field>
      <Field label="Email" error={errors.email?.message}>
        {(control) => <Input {...control} type="email" autoComplete="email" {...register('email')} />}
      </Field>
      <Field
        label="Password"
        error={errors.password?.message}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      >
        {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('password')} />}
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? <Spinner /> : null}
        Create account
      </Button>
    </form>
  );
};
