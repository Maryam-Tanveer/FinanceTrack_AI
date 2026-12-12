import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { ApiError, errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';
import { useAcceptInvite, useInvitePreview } from '../api';

const route = getRouteApi('/_app/join/$code');

const NEW_PLACE = 'new';

/** Opening an invite link: see the group, say which name is you (if one was added), and join. */
export const JoinPage = () => {
  const { code } = route.useParams();
  const preview = useInvitePreview(code);
  const accept = useAcceptInvite(code);
  const navigate = useNavigate();
  const [choice, setChoice] = useState<string>(NEW_PLACE);

  const join = async () => {
    try {
      const group = await accept.mutateAsync(choice === NEW_PLACE ? {} : { memberId: choice });
      toast.success(`You joined ${group.name}`);
      await navigate({ to: '/groups/$groupId', params: { groupId: group.id }, replace: true });
    } catch (error) {
      toast.error(errorMessage(error));
      void preview.refetch();
    }
  };

  if (preview.isPending) {
    return (
      <div className="mx-auto grid w-full max-w-md gap-4" aria-busy>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 rounded-lg" />
      </div>
    );
  }
  if (preview.isError) {
    const isGone = preview.error instanceof ApiError && [400, 404].includes(preview.error.status);
    return (
      <div className="mx-auto w-full max-w-md">
        {isGone ? (
          <Card>
            <EmptyState
              title="This invite link doesn't work"
              description="It may have expired or been turned off. Ask whoever sent it for a new one."
              action={
                <Button variant="outline" asChild>
                  <Link to="/groups">Go to your groups</Link>
                </Button>
              }
            />
          </Card>
        ) : (
          <ErrorState error={preview.error} onRetry={() => void preview.refetch()} />
        )}
      </div>
    );
  }

  const { group, memberCount, openPlaces, alreadyMember } = preview.data;
  return (
    <div className="mx-auto grid w-full max-w-md gap-6">
      <div>
        <p className="text-13 text-muted-foreground">You're invited to</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{group.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {[`${memberCount} ${memberCount === 1 ? 'person' : 'people'}`, group.description]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <Card className="grid gap-5 p-5">
        {alreadyMember ? (
          <p className="text-sm">You are already in this group.</p>
        ) : openPlaces.length ? (
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Which one is you?</legend>
            {[...openPlaces, { id: NEW_PLACE, displayName: "I'm not on the list" }].map((place) => (
              <label
                key={place.id}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm has-checked:border-primary',
                  place.id === NEW_PLACE && 'text-muted-foreground',
                )}
              >
                <input
                  type="radio"
                  name="place"
                  value={place.id}
                  checked={choice === place.id}
                  onChange={() => setChoice(place.id)}
                  className="accent-primary"
                />
                {place.displayName}
              </label>
            ))}
            <p className="text-xs text-muted-foreground">
              Picking your name keeps the expenses already split with you.
            </p>
          </fieldset>
        ) : (
          <p className="text-sm text-muted-foreground">
            You'll see the group's expenses and balances, and can add your own.
          </p>
        )}
        <Button
          onClick={() =>
            alreadyMember
              ? void navigate({ to: '/groups/$groupId', params: { groupId: group.id } })
              : void join()
          }
          disabled={accept.isPending}
        >
          {accept.isPending ? <Spinner /> : null}
          {alreadyMember ? 'Open the group' : 'Join group'}
        </Button>
      </Card>
    </div>
  );
};
