import { Link, useNavigate } from '@tanstack/react-router';
import { Download, FileUp, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { useDeleteAccount, useDownloadBackup, useSignInMethods } from '../api';
import { DELETE_CONFIRMATION, hasPasswordSignIn, isDeleteConfirmed } from '../lib';
import { SettingsCard } from './SettingsCard';

const DeleteAccountForm = ({ needsPassword }: { needsPassword: boolean }) => {
  const deleteAccount = useDeleteAccount();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const canDelete = isDeleteConfirmed(typed) && (!needsPassword || password.length > 0);

  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canDelete) return;
    try {
      await deleteAccount.mutateAsync(needsPassword ? password : undefined);
      toast.success('Your account and all its data were deleted.');
      await navigate({ to: '/sign-in', replace: true });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={(event) => void handleDelete(event)} className="grid gap-4">
      <p className="text-sm">
        This removes your accounts, transactions, budgets, goals, bills, people and settings, and disconnects
        Telegram. It cannot be undone. Download a backup first if you may want it later.
      </p>
      {needsPassword ? (
        <Field label="Your password">
          {(control) => (
            <PasswordInput
              {...control}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          )}
        </Field>
      ) : null}
      <Field label={`Type ${DELETE_CONFIRMATION} to confirm`}>
        {(control) => (
          <Input
            {...control}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
          />
        )}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="destructive" disabled={!canDelete || deleteAccount.isPending}>
          {deleteAccount.isPending ? <Spinner /> : null}
          Delete my account
        </Button>
      </div>
    </form>
  );
};

export const DataSettings = () => {
  const backup = useDownloadBackup();
  const methods = useSignInMethods();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleBackup = async () => {
    try {
      await backup.mutateAsync();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <>
      <SettingsCard title="Your data" description="Everything you store here is yours to take with you.">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-0.5">
            <p className="text-sm font-medium">Full backup</p>
            <p className="text-13 text-muted-foreground">
              One JSON file with everything: accounts, transactions, budgets, goals, bills, people and
              settings.
            </p>
          </div>
          <Button variant="outline" onClick={() => void handleBackup()} disabled={backup.isPending}>
            {backup.isPending ? <Spinner /> : <Download />}
            Download backup
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div className="grid gap-0.5">
            <p className="text-sm font-medium">Spreadsheets</p>
            <p className="text-13 text-muted-foreground">
              Export transactions as CSV from the Transactions menu, or bring in a bank statement.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link to="/import">
              <FileUp />
              Import CSV
            </Link>
          </Button>
        </div>
      </SettingsCard>

      <SettingsCard title="Delete account" className="border-destructive/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-start gap-2 text-sm">
            <TriangleAlert
              className="mt-0.5 size-4 shrink-0 text-destructive"
              strokeWidth={1.75}
              aria-hidden
            />
            Permanently delete your account and everything in it.
          </p>
          <Button variant="outline" className="text-destructive" onClick={() => setIsDeleting(true)}>
            Delete account
          </Button>
        </div>
      </SettingsCard>

      <ResponsiveDialog open={isDeleting} onOpenChange={setIsDeleting} title="Delete your account?">
        {methods.isPending ? (
          <Spinner />
        ) : (
          <DeleteAccountForm needsPassword={hasPasswordSignIn(methods.data ?? [])} />
        )}
      </ResponsiveDialog>
    </>
  );
};
