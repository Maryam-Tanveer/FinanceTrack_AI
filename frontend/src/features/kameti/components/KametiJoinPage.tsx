import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useMe } from '@/features/auth/api';
import { ApiError, errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';
import { formatCalendarDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useAcceptKametiInvite, useKametiInvite } from '../api';
import { kametiTerms } from '../lib';

const route = getRouteApi('/_app/kametis/join/$code');

const NEW_PLACE = 'new';

/** Opening a kameti invite link: see the kameti, say which name is you, and join. */
export const KametiJoinPage = () => {
  const { code } = route.useParams();
  const { timezone } = useMe().settings;
  const preview = useKametiInvite(code);
  const accept = useAcceptKametiInvite(code);
  const navigate = useNavigate();
  const [choice, setChoice] = useState<string | null>(null);

  const open = (kametiId: string) =>
    navigate({ to: '/kametis/$kametiId', params: { kametiId }, replace: true });

  const join = async (memberId: string | null) => {
    try {
      const kameti = await accept.mutateAsync(memberId && memberId !== NEW_PLACE ? { memberId } : {});
      toast.success(`You joined ${kameti.name}`);
      await open(kameti.id);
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
              description="It may have expired or been turned off. Ask the organizer for a new one."
              action={
                <Button variant="outline" asChild>
                  <Link to="/kametis">Go to your kametis</Link>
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

  const { kameti, memberCount, pot, openPlaces, canJoinAsNew, alreadyMember } = preview.data;
  const places = [
    ...openPlaces.map((place) => ({ id: place.id, label: place.displayName, turn: place.payoutRound })),
    ...(canJoinAsNew ? [{ id: NEW_PLACE, label: "I'm not on the list", turn: null }] : []),
  ];
  const selected = choice ?? places[0]?.id ?? null;
  const canJoin = alreadyMember || selected !== null;

  return (
    <div className="mx-auto grid w-full max-w-md gap-6">
      <div>
        <p className="text-13 text-muted-foreground">You're invited to the kameti</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{kameti.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {kametiTerms(kameti, memberCount)} · pot {formatMoney(pot, kameti.currency)}
        </p>
        <p className="mt-1 text-13 text-muted-foreground">
          First round due {formatCalendarDate(kameti.startDate, timezone)}
        </p>
      </div>
      <Card className="grid gap-5 p-5">
        {alreadyMember ? (
          <p className="text-sm">You are already in this kameti.</p>
        ) : places.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            This kameti has started and every place is taken. Ask the organizer to check the names.
          </p>
        ) : (
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Which one is you?</legend>
            {places.map((place) => (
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
                  checked={selected === place.id}
                  onChange={() => setChoice(place.id)}
                  className="accent-primary"
                />
                <span className="flex-1">{place.label}</span>
                {place.turn ? <span className="text-xs text-muted-foreground">turn {place.turn}</span> : null}
              </label>
            ))}
          </fieldset>
        )}
        <Button
          onClick={() => (alreadyMember ? void open(kameti.id) : void join(selected))}
          disabled={accept.isPending || !canJoin}
        >
          {accept.isPending ? <Spinner /> : null}
          {alreadyMember ? 'Open the kameti' : 'Join kameti'}
        </Button>
      </Card>
    </div>
  );
};
