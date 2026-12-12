import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { UserAvatar } from '@/components/UserAvatar';
import { useMe } from '@/features/auth/api';
import { changePasswordSchema, type ChangePasswordValues } from '@/features/auth/lib';
import { errorMessage } from '@/lib/api-error';
import { useChangePassword, useSignInMethods, useSignOutOtherDevices, useUpdateProfile } from '../api';
import { hasPasswordSignIn, profileSchema, providerName, type ProfileValues } from '../lib';
import { SettingsCard } from './SettingsCard';

const NameForm = ({ name }: { name: string }) => {
  const updateProfile = useUpdateProfile();
  const { register, handleSubmit, formState, reset } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: { name },
  });
  const onSubmit = async (values: ProfileValues) => {
    try {
      await updateProfile.mutateAsync(values);
      reset(values);
      toast.success('Name saved');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex items-end gap-2">
      <Field label="Name" error={formState.errors.name?.message} className="flex-1">
        {(control) => <Input {...control} {...register('name')} autoComplete="name" />}
      </Field>
      {formState.isDirty ? (
        <Button type="submit" variant="outline" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Spinner /> : null}
          Save
        </Button>
      ) : null}
    </form>
  );
};

const PasswordForm = () => {
  const changePassword = useChangePassword();
  const { register, handleSubmit, formState, reset } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  const onSubmit = async ({ currentPassword, newPassword }: ChangePasswordValues) => {
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      reset();
      toast.success('Password changed. Other devices were signed out.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const { errors } = formState;
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <Field label="Current password" error={errors.currentPassword?.message}>
        {(control) => (
          <PasswordInput {...control} {...register('currentPassword')} autoComplete="current-password" />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" error={errors.newPassword?.message}>
          {(control) => (
            <PasswordInput {...control} {...register('newPassword')} autoComplete="new-password" />
          )}
        </Field>
        <Field label="Repeat new password" error={errors.confirm?.message}>
          {(control) => <PasswordInput {...control} {...register('confirm')} autoComplete="new-password" />}
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="outline" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Spinner /> : null}
          Change password
        </Button>
      </div>
    </form>
  );
};

const SignInMethods = () => {
  const methods = useSignInMethods();
  const signOutOthers = useSignOutOtherDevices();
  const providers = methods.data ?? [];

  const handleSignOutOthers = async () => {
    try {
      await signOutOthers.mutateAsync();
      toast.success('Signed out everywhere else');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <SettingsCard title="Signing in" description="How you get into your account.">
      {methods.isPending ? (
        <Skeleton className="h-10" />
      ) : methods.isError ? (
        <p className="text-sm text-muted-foreground">Could not load your sign-in methods.</p>
      ) : (
        <>
          <ul className="grid gap-1 text-sm">
            {providers.map((provider) => (
              <li key={provider} className="flex items-center gap-2">
                <CircleCheck className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                {providerName(provider)}
              </li>
            ))}
          </ul>
          {hasPasswordSignIn(providers) ? (
            <PasswordForm />
          ) : (
            <p className="text-13 text-muted-foreground">
              You sign in with Google. To add a password as well, use "Forgot password" on the sign-in page
              with this email address.
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className="text-13 text-muted-foreground">Lost a phone or used a shared computer?</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleSignOutOthers()}
          disabled={signOutOthers.isPending}
        >
          {signOutOthers.isPending ? <Spinner /> : null}
          Sign out other devices
        </Button>
      </div>
    </SettingsCard>
  );
};

export const ProfileSettings = () => {
  const me = useMe();
  return (
    <>
      <SettingsCard title="Profile">
        <div className="flex items-center gap-4">
          <UserAvatar name={me.name} image={me.image} className="size-12 text-sm" />
          <div className="min-w-0">
            <p className="truncate font-medium">{me.name}</p>
            <p className="truncate text-13 text-muted-foreground">{me.email}</p>
          </div>
        </div>
        <NameForm name={me.name} />
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Email</p>
          <p className="text-sm">{me.email}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {me.emailVerified ? (
              <>
                <CircleCheck className="size-3.5" strokeWidth={1.75} aria-hidden />
                Verified
              </>
            ) : (
              <>
                <TriangleAlert className="size-3.5 text-warning" strokeWidth={1.75} aria-hidden />
                Not verified yet. Check your inbox for the link.
              </>
            )}
          </p>
        </div>
      </SettingsCard>
      <SignInMethods />
    </>
  );
};
