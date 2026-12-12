import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Money } from '@/components/Money';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { useMe } from '@/features/auth/api';
import { ApiError } from '@/lib/api-error';
import { formatCalendarDate, toDateInput } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useKameti } from '../api';
import { kametiTerms, memberLabel, roundPayments, type Kameti } from '../lib';
import { KametiForm } from './KametiForm';
import { KametiMembersPanel } from './KametiMembersPanel';
import { MyPaymentButton, RoundPanel } from './RoundPanel';
import { SchedulePanel } from './SchedulePanel';

const route = getRouteApi('/_app/kametis/$kametiId');

const BackLink = () => (
  <Link
    to="/kametis"
    className="mb-3 inline-flex items-center gap-1 text-13 text-muted-foreground hover:text-foreground"
  >
    <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
    Kameti
  </Link>
);

export const KametiPage = () => {
  const { kametiId } = route.useParams();
  const kameti = useKameti(kametiId);

  if (kameti.isPending) {
    return (
      <div className="grid gap-4" aria-busy>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }
  if (kameti.isError) {
    return (
      <>
        <BackLink />
        {kameti.error instanceof ApiError && kameti.error.status === 404 ? (
          <Card>
            <EmptyState
              title="Kameti not found"
              description="It may have been deleted, or you are no longer in it."
            />
          </Card>
        ) : (
          <ErrorState error={kameti.error} onRetry={() => void kameti.refetch()} />
        )}
      </>
    );
  }
  return <KametiDetails kameti={kameti.data} />;
};

type Tab = 'round' | 'schedule' | 'members';
const TABS: readonly { value: Tab; label: string }[] = [
  { value: 'round', label: 'Payments' },
  { value: 'schedule', label: 'Schedule' },
  { value: 'members', label: 'Members' },
];

const KametiDetails = ({ kameti }: { kameti: Kameti }) => {
  const { timezone } = useMe().settings;
  const navigate = useNavigate();
  const today = toDateInput(new Date(), timezone);
  const [tab, setTab] = useState<Tab>(kameti.members.length < 2 ? 'members' : 'round');
  const [isEditing, setIsEditing] = useState(false);
  const isOrganizer = kameti.myRole === 'ORGANIZER';

  return (
    <>
      <BackLink />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{kameti.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              kameti.status === 'CANCELLED' ? 'Cancelled' : kameti.status === 'COMPLETED' ? 'Finished' : null,
              kametiTerms(kameti, kameti.members.length),
              kameti.description,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {isOrganizer ? (
          <Button variant="outline" onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        ) : null}
      </div>

      <div className="grid gap-6">
        <Overview kameti={kameti} timezone={timezone} today={today} />
        <Segmented
          label="Show"
          value={tab}
          onValueChange={setTab}
          options={TABS}
          className="justify-self-start"
        />
        {tab === 'round' ? (
          <RoundPanel kameti={kameti} timezone={timezone} today={today} />
        ) : tab === 'schedule' ? (
          <SchedulePanel kameti={kameti} timezone={timezone} today={today} />
        ) : (
          <KametiMembersPanel kameti={kameti} timezone={timezone} />
        )}
      </div>

      <ResponsiveDialog open={isEditing} onOpenChange={setIsEditing} title="Edit kameti">
        <KametiForm
          kameti={kameti}
          onDone={async (saved) => {
            setIsEditing(false);
            if (!saved) await navigate({ to: '/kametis' });
          }}
        />
      </ResponsiveDialog>
    </>
  );
};

interface OverviewProps {
  kameti: Kameti;
  timezone: string;
  today: string;
}

/** Where the kameti stands now, and where the viewer stands in it. */
const Overview = ({ kameti, timezone, today }: OverviewProps) => {
  const me = kameti.members.find((member) => member.isYou);
  const myRound = kameti.rounds.find((round) => round.round === me?.payoutRound);
  const round = kameti.rounds.find((item) => item.round === kameti.currentRound);
  const recipient = kameti.members.find((member) => member.id === round?.recipientMemberId);
  const myTurn = me?.payoutReceivedAt
    ? `You took the pot on ${formatCalendarDate(toDateInput(me.payoutReceivedAt, timezone), timezone)}.`
    : myRound
      ? `Your turn to take the pot: round ${myRound.round}, ${formatCalendarDate(myRound.dueDate, timezone)}.`
      : null;

  let headline: string;
  let detail: string | null;
  if (kameti.members.length < 2) {
    headline = 'Add the people in this kameti';
    detail =
      kameti.myRole === 'ORGANIZER'
        ? 'Under Members, add everyone by name and set the payout order. Then share the invite link.'
        : 'The organizer is still adding people.';
  } else if (kameti.status === 'COMPLETED') {
    headline = 'Finished';
    detail = `Everyone has taken the pot of ${formatMoney(kameti.pot, kameti.currency)}.`;
  } else if (kameti.status === 'CANCELLED') {
    headline = 'Cancelled';
    detail = 'Nothing more can be recorded unless the organizer restores it.';
  } else {
    const late = round && round.dueDate < today ? ' (late)' : '';
    headline = `Round ${kameti.currentRound} of ${kameti.totalRounds}`;
    detail = round
      ? `Due ${formatCalendarDate(round.dueDate, timezone)}${late}. ${memberLabel(recipient)} ${
          recipient?.isYou ? 'take' : 'takes'
        } the pot of ${formatMoney(kameti.pot, kameti.currency)}.`
      : null;
  }

  const mine = me
    ? roundPayments(kameti, kameti.currentRound).find((item) => item.member.id === me.id)
    : undefined;
  const isRunning = kameti.status === 'ACTIVE' && kameti.members.length >= 2;

  return (
    <Card className="grid gap-4 p-5">
      <div>
        <p className="text-xl font-semibold tracking-tight">{headline}</p>
        {detail ? <p className="mt-1 text-13 text-muted-foreground">{detail}</p> : null}
      </div>
      {isRunning && mine ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-sm">
            Your <Money amount={kameti.contributionAmount} currency={kameti.currency} /> for this round:{' '}
            <span className={mine.status === 'unpaid' ? 'font-medium' : 'text-muted-foreground'}>
              {mine.status === 'paid'
                ? 'paid'
                : mine.status === 'pending'
                  ? 'waiting for the organizer to confirm'
                  : 'not paid yet'}
            </span>
          </p>
          {mine.status === 'unpaid' ? <MyPaymentButton kameti={kameti} round={kameti.currentRound} /> : null}
        </div>
      ) : null}
      {myTurn && kameti.members.length >= 2 ? (
        <p className="text-13 text-muted-foreground">{myTurn}</p>
      ) : null}
    </Card>
  );
};
