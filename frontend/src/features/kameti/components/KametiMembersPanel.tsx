import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, Copy, Link2, MessageCircle, MoreHorizontal, Shuffle } from 'lucide-react';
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
  useAddKametiMember,
  useCreateKametiInvite,
  useLeaveKameti,
  useRemoveKametiMember,
  useRenameKametiMember,
  useRevokeKametiInvite,
  useSetKametiOrder,
} from '../api';
import {
  drawLots,
  inviteMessage,
  inviteUrl,
  memberNameSchema,
  moveItem,
  sameOrder,
  whatsappShareLink,
  type Kameti,
  type KametiMember,
  type MemberNameInput,
} from '../lib';

const run = async (action: () => Promise<unknown>, success?: string) => {
  try {
    await action();
    if (success) toast.success(success);
    return true;
  } catch (error) {
    toast.error(errorMessage(error));
    return false;
  }
};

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
          <Input {...field} placeholder="e.g. Sana" autoComplete="off" {...register('displayName')} />
        )}
      </Field>
      <Button type="submit" variant="outline" className="mt-5.5" disabled={formState.isSubmitting}>
        {formState.isSubmitting ? <Spinner /> : null}
        {submitLabel}
      </Button>
    </form>
  );
};

const InviteLink = ({ kameti }: { kameti: Kameti }) => {
  const createInvite = useCreateKametiInvite(kameti.id);
  const revokeInvite = useRevokeKametiInvite(kameti.id);
  const invite = kameti.invites[0];
  const url = invite ? inviteUrl(invite.code, window.location.origin) : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy. Select the link and copy it yourself.');
    }
  };

  if (!invite) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Send a link so everyone can follow the rounds and mark their own payments.
        </p>
        <Button
          variant="outline"
          disabled={createInvite.isPending}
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
          Works until {formatCalendarDate(invite.expiresAt.slice(0, 10), 'UTC')}.
          {kameti.started ? ' People can only pick a name already on the list.' : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <ConfirmButton
            confirmLabel="Turn off?"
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
            <a href={whatsappShareLink(inviteMessage(kameti, url))} target="_blank" rel="noreferrer">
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
  kameti: Kameti;
  member: KametiMember;
  onRename: () => void;
}

const MemberActions = ({ kameti, member, onRename }: MemberActionsProps) => {
  const removeMember = useRemoveKametiMember(kameti.id);
  const isOrganizer = kameti.myRole === 'ORGANIZER';
  const canRename = isOrganizer || member.isYou;
  const canRemove = isOrganizer && !member.isYou && !kameti.started;
  if (!canRename && !canRemove) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Options for ${member.displayName}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canRename ? <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem> : null}
        {canRemove ? (
          <DropdownMenuItem
            className="text-destructive"
            onSelect={() =>
              void run(() => removeMember.mutateAsync(member.id), `${member.displayName} removed`)
            }
          >
            Remove from kameti
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

interface PayoutOrderProps {
  kameti: Kameti;
  timezone: string;
  onRename: (member: KametiMember) => void;
}

/**
 * Everyone in payout order. The organizer can move turns still to come up and down, or draw lots
 * for them, and then save; turns already taken stay put.
 */
const PayoutOrder = ({ kameti, timezone, onRename }: PayoutOrderProps) => {
  const setOrder = useSetKametiOrder(kameti.id);
  const [order, setLocalOrder] = useState(kameti.members);
  const canReorder = kameti.myRole === 'ORGANIZER' && kameti.status === 'ACTIVE' && kameti.members.length > 1;
  const isChanged = !sameOrder(order, kameti.members);
  const dueDates = new Map(kameti.rounds.map((round) => [round.round, round.dueDate]));

  const save = async () => {
    await run(() => setOrder.mutateAsync(order.map((member) => member.id)), 'Payout order saved');
  };
  const canMove = (index: number, step: -1 | 1) => {
    const target = order[index + step];
    return Boolean(target && !target.payoutReceivedAt && !order[index]?.payoutReceivedAt);
  };

  return (
    <section aria-labelledby="order-heading" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="order-heading" className="text-sm font-medium">
          Payout order
        </h2>
        {canReorder ? (
          <Button variant="ghost" size="sm" onClick={() => setLocalOrder(drawLots(order))}>
            <Shuffle />
            Draw lots
          </Button>
        ) : null}
      </div>
      <Card className="overflow-hidden">
        <ol className="divide-y">
          {order.map((member, index) => {
            const turn = index + 1;
            const dueDate = dueDates.get(turn);
            return (
              <li key={member.id} className="flex items-center gap-3 px-5 py-3">
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums"
                >
                  {turn}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {member.displayName}
                    {member.isYou ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[
                      member.role === 'ORGANIZER' ? 'Organizer' : null,
                      member.hasAccount ? null : 'Not joined yet',
                      member.payoutReceivedAt
                        ? 'Took the pot'
                        : dueDate
                          ? `Takes the pot ${formatCalendarDate(dueDate, timezone)}`
                          : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {canReorder ? (
                  <span className="flex">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${member.displayName} earlier`}
                      disabled={!canMove(index, -1)}
                      onClick={() => setLocalOrder(moveItem(order, index, -1))}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${member.displayName} later`}
                      disabled={!canMove(index, 1)}
                      onClick={() => setLocalOrder(moveItem(order, index, 1))}
                    >
                      <ArrowDown />
                    </Button>
                  </span>
                ) : null}
                <MemberActions kameti={kameti} member={member} onRename={() => onRename(member)} />
              </li>
            );
          })}
        </ol>
      </Card>
      {isChanged ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-xs text-muted-foreground">
            Everyone sees the new order once you save it.
          </p>
          <Button variant="ghost" size="sm" onClick={() => setLocalOrder(kameti.members)}>
            Reset
          </Button>
          <Button size="sm" disabled={setOrder.isPending} onClick={() => void save()}>
            {setOrder.isPending ? <Spinner /> : null}
            Save order
          </Button>
        </div>
      ) : null}
    </section>
  );
};

interface KametiMembersPanelProps {
  kameti: Kameti;
  timezone: string;
}

/** The people in the kameti, their turns, adding people by name or link, and leaving. */
export const KametiMembersPanel = ({ kameti, timezone }: KametiMembersPanelProps) => {
  const addMember = useAddKametiMember(kameti.id);
  const renameMember = useRenameKametiMember(kameti.id);
  const leaveKameti = useLeaveKameti(kameti.id);
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState<KametiMember | null>(null);
  const isOrganizer = kameti.myRole === 'ORGANIZER';
  const isActive = kameti.status === 'ACTIVE';
  // The saved order is the starting point; a fresh one replaces any unsaved local changes.
  const orderKey = kameti.members.map((member) => `${member.id}:${member.payoutReceivedAt ?? ''}`).join();

  const rename = async (displayName: string) => {
    if (!renaming) return;
    const done = await run(
      () => renameMember.mutateAsync({ memberId: renaming.id, displayName }),
      'Name changed',
    );
    if (done) setRenaming(null);
  };
  const leave = async () => {
    if (await run(() => leaveKameti.mutateAsync(kameti.myMemberId), `You left ${kameti.name}`)) {
      await navigate({ to: '/kametis' });
    }
  };

  return (
    <div className="grid gap-6">
      <PayoutOrder key={orderKey} kameti={kameti} timezone={timezone} onRename={setRenaming} />

      {isOrganizer && isActive ? (
        <section aria-labelledby="add-heading" className="grid gap-3">
          <h2 id="add-heading" className="text-sm font-medium">
            Add people
          </h2>
          <Card className="grid gap-5 p-5">
            <InviteLink kameti={kameti} />
            {kameti.started ? (
              <p className="border-t pt-5 text-xs text-muted-foreground">
                Money has been paid in, so nobody can be added or removed: every pot depends on the number of
                people.
              </p>
            ) : (
              <div className="grid gap-1.5 border-t pt-5">
                <NameForm
                  submitLabel="Add"
                  onSubmit={async (displayName) => {
                    await run(() => addMember.mutateAsync({ displayName }), `${displayName} added`);
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  Each person added gets the next turn. When they open the invite link, they pick their name.
                </p>
              </div>
            )}
          </Card>
        </section>
      ) : null}

      {!isOrganizer && !kameti.started ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">You can leave until the first money is paid in.</p>
          <ConfirmButton
            variant="outline"
            confirmLabel={`Leave ${kameti.name}?`}
            disabled={leaveKameti.isPending}
            onConfirm={() => void leave()}
          >
            Leave kameti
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
