import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { Copy, Link2, MessageCircle, MoreHorizontal, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { formatCalendarDate } from '@/lib/dates';
import {
  useAddMember,
  useCreateInvite,
  useLeaveGroup,
  useRemoveMember,
  useRevokeInvite,
  useUpdateMember,
} from '../api';
import {
  activeMembers,
  inviteMessage,
  inviteUrl,
  isManager,
  memberBalanceText,
  memberNameSchema,
  ROLE_LABELS,
  whatsappShareLink,
  type Group,
  type GroupMember,
  type GroupRole,
  type MemberNameInput,
} from '../lib';

interface NameFormProps {
  initial?: string;
  submitLabel: string;
  onSubmit: (displayName: string) => Promise<void>;
}

const NameForm = ({ initial = '', submitLabel, onSubmit }: NameFormProps) => {
  const { register, handleSubmit, formState, reset, getValues } = useForm<MemberNameInput>({
    resolver: zodResolver(memberNameSchema),
    defaultValues: { displayName: initial },
  });
  const submit = async ({ displayName }: MemberNameInput) => {
    await onSubmit(displayName.trim());
    // Clear the field for the next name, unless they already started typing it.
    if (!initial && getValues('displayName') === displayName) reset({ displayName: '' });
  };
  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex items-start gap-2">
      <Field label="Name" error={formState.errors.displayName?.message} className="flex-1">
        {(field) => (
          <Input {...field} placeholder="e.g. Ahmed" autoComplete="off" {...register('displayName')} />
        )}
      </Field>
      <Button type="submit" variant="outline" className="mt-5.5" disabled={formState.isSubmitting}>
        {formState.isSubmitting ? <Spinner /> : null}
        {submitLabel}
      </Button>
    </form>
  );
};

const InviteLink = ({ group }: { group: Group }) => {
  const createInvite = useCreateInvite(group.id);
  const revokeInvite = useRevokeInvite(group.id);
  const invite = group.invites[0];
  const url = invite ? inviteUrl(invite.code, window.location.origin) : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy. Select the link and copy it yourself.');
    }
  };
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  if (!invite) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Anyone with the link can join and see the group.</p>
        <Button
          variant="outline"
          disabled={createInvite.isPending || Boolean(group.archivedAt)}
          onClick={() => void run(() => createInvite.mutateAsync(undefined))}
        >
          {createInvite.isPending ? <Spinner /> : <Link2 />}
          Create invite link
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      <Input readOnly value={url} aria-label="Invite link" onFocus={(event) => event.target.select()} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Works until {formatCalendarDate(invite.expiresAt.slice(0, 10), 'UTC')}. Anyone with it can join.
        </p>
        <div className="flex flex-wrap gap-2">
          <ConfirmButton
            confirmLabel="Turn off?"
            variant="ghost"
            size="sm"
            disabled={revokeInvite.isPending}
            onConfirm={() => void run(() => revokeInvite.mutateAsync(invite.id))}
          >
            Turn off
          </ConfirmButton>
          <Button variant="outline" size="sm" onClick={() => void copy()}>
            <Copy />
            Copy
          </Button>
          <Button size="sm" asChild>
            <a href={whatsappShareLink(inviteMessage(group.name, url))} target="_blank" rel="noreferrer">
              <MessageCircle />
              WhatsApp
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
};

interface MemberActionsProps {
  group: Group;
  member: GroupMember;
  onRename: () => void;
}

const MemberActions = ({ group, member, onRename }: MemberActionsProps) => {
  const updateMember = useUpdateMember(group.id);
  const removeMember = useRemoveMember(group.id);
  const amOwner = group.myRole === 'OWNER';
  const canManage = isManager(group.myRole);
  const canRename = member.isYou || !member.hasAccount || canManage;
  const canChangeRole = amOwner && member.hasAccount && !member.isYou;
  const canRemove = canManage && !member.isYou && member.role !== 'OWNER';

  const setRole = async (role: GroupRole) => {
    try {
      await updateMember.mutateAsync({ memberId: member.id, body: { role } });
      toast.success(role === 'OWNER' ? `${member.displayName} is now the owner` : 'Role changed');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const remove = async () => {
    try {
      await removeMember.mutateAsync(member.id);
      toast.success(`${member.displayName} removed`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  if (!canRename && !canChangeRole && !canRemove) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Options for ${member.displayName}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canRename ? <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem> : null}
        {canChangeRole && member.role === 'MEMBER' ? (
          <DropdownMenuItem onSelect={() => void setRole('ADMIN')}>Make admin</DropdownMenuItem>
        ) : null}
        {canChangeRole && member.role === 'ADMIN' ? (
          <DropdownMenuItem onSelect={() => void setRole('MEMBER')}>Remove as admin</DropdownMenuItem>
        ) : null}
        {canChangeRole ? (
          <DropdownMenuItem onSelect={() => void setRole('OWNER')}>Make owner</DropdownMenuItem>
        ) : null}
        {canRemove ? (
          <DropdownMenuItem
            disabled={member.balance !== 0}
            onSelect={() => void remove()}
            className="text-destructive"
          >
            {member.balance !== 0 ? 'Remove (settle up first)' : 'Remove from group'}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/** Who is in the group, adding people by name or link, roles, and leaving. */
export const MembersPanel = ({ group }: { group: Group }) => {
  const addMember = useAddMember(group.id);
  const updateMember = useUpdateMember(group.id);
  const leaveGroup = useLeaveGroup(group.id);
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState<GroupMember | null>(null);
  const members = activeMembers(group.members);
  const me = members.find((member) => member.isYou);
  const isArchived = Boolean(group.archivedAt);

  const add = async (displayName: string) => {
    try {
      await addMember.mutateAsync({ displayName });
      toast.success(`${displayName} added`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const rename = async (displayName: string) => {
    if (!renaming) return;
    try {
      await updateMember.mutateAsync({ memberId: renaming.id, body: { displayName } });
      toast.success('Name changed');
      setRenaming(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const leave = async () => {
    try {
      await leaveGroup.mutateAsync(group.myMemberId);
      toast.success(`You left ${group.name}`);
      await navigate({ to: '/groups' });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="grid gap-6">
      <Card className="overflow-hidden">
        <ul className="divide-y">
          {members.map((member) => (
            <li key={member.id} className="flex items-center gap-3 px-5 py-3">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
              >
                {member.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {member.displayName}
                  {member.isYou ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[
                    member.role === 'MEMBER' ? null : ROLE_LABELS[member.role],
                    member.hasAccount ? null : 'Not joined yet',
                    memberBalanceText(member.balance, group.currency),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <MemberActions group={group} member={member} onRename={() => setRenaming(member)} />
            </li>
          ))}
        </ul>
      </Card>

      {isArchived ? null : (
        <section aria-labelledby="add-heading" className="grid gap-3">
          <h2 id="add-heading" className="text-sm font-medium">
            Add people
          </h2>
          <Card className="grid gap-5 p-5">
            <InviteLink group={group} />
            <div className="grid gap-1.5 border-t pt-5">
              <NameForm submitLabel="Add" onSubmit={add} />
              <p className="text-xs text-muted-foreground">
                <UserPlus aria-hidden className="mr-1 inline size-3.5 align-[-2px]" strokeWidth={1.75} />
                Not on FinTrack? Add them by name and split with them anyway. When they join with the link,
                they pick their name and keep their history.
              </p>
            </div>
          </Card>
        </section>
      )}

      {me && me.role !== 'OWNER' ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {me.balance === 0
              ? 'You can leave once you are settled up.'
              : 'Settle up before you leave the group.'}
          </p>
          <ConfirmButton
            variant="outline"
            confirmLabel={`Leave ${group.name}?`}
            disabled={me.balance !== 0 || leaveGroup.isPending}
            onConfirm={() => void leave()}
          >
            Leave group
          </ConfirmButton>
        </div>
      ) : null}

      <ResponsiveDialog
        open={renaming !== null}
        onOpenChange={(open) => (open ? null : setRenaming(null))}
        title={`Rename ${renaming?.displayName ?? ''}`}
      >
        {renaming ? (
          <NameForm key={renaming.id} initial={renaming.displayName} submitLabel="Save" onSubmit={rename} />
        ) : null}
      </ResponsiveDialog>
    </div>
  );
};
