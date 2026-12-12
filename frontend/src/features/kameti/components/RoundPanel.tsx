import { Check } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { EmptyState } from '@/components/EmptyState';
import { Money } from '@/components/Money';
import { ProgressBar } from '@/components/ProgressBar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { formatCalendarDate, formatDay, toDateInput } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import {
  useConfirmKametiPayment,
  useRecordKametiPayment,
  useSetKametiPayout,
  useUndoKametiPayment,
} from '../api';
import { collectedText, memberLabel, roundPayments, type Kameti, type MemberRoundStatus } from '../lib';

const run = async (action: () => Promise<unknown>, success: string) => {
  try {
    await action();
    toast.success(success);
  } catch (error) {
    toast.error(errorMessage(error));
  }
};

/** "I've paid": the viewer marks their own money for a round; the organizer's counts straight away. */
export const MyPaymentButton = ({ kameti, round }: { kameti: Kameti; round: number }) => {
  const record = useRecordKametiPayment(kameti.id);
  const isOrganizer = kameti.myRole === 'ORGANIZER';
  return (
    <Button
      size="sm"
      disabled={record.isPending}
      onClick={() =>
        void run(
          () => record.mutateAsync({ memberId: kameti.myMemberId, round }),
          isOrganizer ? 'Payment recorded' : 'Marked as paid. The organizer will confirm it.',
        )
      }
    >
      {record.isPending ? <Spinner /> : <Check />}
      I've paid
    </Button>
  );
};

const STATUS_TEXT: Record<MemberRoundStatus, string> = {
  paid: 'Paid',
  pending: 'Says they paid',
  unpaid: 'Not paid',
};

interface RoundPanelProps {
  kameti: Kameti;
  timezone: string;
  today: string;
}

/** One round at a time: who has paid, and handing over the pot. */
export const RoundPanel = ({ kameti, timezone, today }: RoundPanelProps) => {
  const [roundNumber, setRoundNumber] = useState(Math.min(kameti.currentRound, kameti.totalRounds));
  const record = useRecordKametiPayment(kameti.id);
  const confirm = useConfirmKametiPayment(kameti.id);
  const undo = useUndoKametiPayment(kameti.id);
  const payout = useSetKametiPayout(kameti.id);
  const isOrganizer = kameti.myRole === 'ORGANIZER';
  const isActive = kameti.status === 'ACTIVE';
  const isBusy = record.isPending || confirm.isPending || undo.isPending || payout.isPending;

  if (kameti.members.length < 2) {
    return (
      <Card>
        <EmptyState
          title="Nobody to collect from yet"
          description="Payments start once there are at least two people in the kameti."
        />
      </Card>
    );
  }

  const round = kameti.rounds.find((item) => item.round === roundNumber) ?? kameti.rounds[0];
  if (!round) return null;
  const recipient = kameti.members.find((member) => member.id === round.recipientMemberId);
  const rows = roundPayments(kameti, round.round);
  const unpaid = rows.filter((row) => row.status !== 'paid').length;
  const isLate = !round.payoutReceivedAt && round.dueDate < today && unpaid > 0;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <NativeSelect
          aria-label="Round"
          value={round.round}
          onChange={(event) => setRoundNumber(Number(event.target.value))}
          className="w-auto min-w-56"
        >
          {kameti.rounds.map((item) => (
            <option key={item.round} value={item.round}>
              Round {item.round} · {formatCalendarDate(item.dueDate, timezone)}
              {item.round === kameti.currentRound && kameti.status === 'ACTIVE' ? ' (now)' : ''}
            </option>
          ))}
        </NativeSelect>
        <p className="text-13 text-muted-foreground">
          {collectedText(round, kameti.members.length)}
          {isLate ? ' · late' : ''}
        </p>
      </div>

      <Card className="overflow-hidden">
        <ul className="divide-y">
          {rows.map(({ member, payment, status }) => (
            <li key={member.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{memberLabel(member)}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {payment
                    ? `${STATUS_TEXT[status]} · ${formatDay(payment.paidAt, timezone)}`
                    : STATUS_TEXT[status]}
                </span>
              </span>
              {isActive ? (
                <span className="flex gap-1">
                  {status === 'unpaid' && (isOrganizer || member.isYou) ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      aria-label={`Mark ${member.displayName} as paid for round ${round.round}`}
                      onClick={() =>
                        void run(
                          () => record.mutateAsync({ memberId: member.id, round: round.round }),
                          isOrganizer ? 'Payment recorded' : 'Marked as paid. The organizer will confirm it.',
                        )
                      }
                    >
                      {member.isYou ? "I've paid" : 'Mark paid'}
                    </Button>
                  ) : null}
                  {status === 'pending' && isOrganizer && payment ? (
                    <Button
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void run(() => confirm.mutateAsync(payment.id), 'Payment confirmed')}
                    >
                      Confirm
                    </Button>
                  ) : null}
                  {payment?.canUndo ? (
                    <ConfirmButton
                      tone="neutral"
                      size="sm"
                      className="text-muted-foreground"
                      confirmLabel="Undo?"
                      disabled={isBusy}
                      onConfirm={() => void run(() => undo.mutateAsync(payment.id), 'Payment removed')}
                    >
                      Undo
                    </ConfirmButton>
                  ) : null}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="grid gap-3 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm">
            <span className="font-medium">{memberLabel(recipient)}</span>{' '}
            {round.payoutReceivedAt
              ? `took the pot on ${formatCalendarDate(
                  toDateInput(round.payoutReceivedAt, timezone),
                  timezone,
                )}`
              : `${recipient?.isYou ? 'take' : 'takes'} the pot this round`}
          </p>
          <p className="text-13 text-muted-foreground">
            <Money amount={round.collected} currency={kameti.currency} /> of{' '}
            {formatMoney(round.pot, kameti.currency)} collected
          </p>
        </div>
        <ProgressBar
          value={round.pot ? round.collected / round.pot : 0}
          label={`Round ${round.round} collected`}
          valueText={`${formatMoney(round.collected, kameti.currency)} of ${formatMoney(round.pot, kameti.currency)}`}
        />
        {isOrganizer && kameti.status !== 'CANCELLED' ? (
          <div className="flex justify-end">
            {round.payoutReceivedAt ? (
              <ConfirmButton
                tone="neutral"
                size="sm"
                className="text-muted-foreground"
                confirmLabel="Undo the payout?"
                disabled={isBusy}
                onConfirm={() =>
                  void run(() => payout.mutateAsync({ round: round.round, received: false }), 'Payout undone')
                }
              >
                Undo payout
              </ConfirmButton>
            ) : (
              <ConfirmButton
                tone="neutral"
                variant="default"
                size="sm"
                confirmLabel={unpaid ? `${unpaid} not paid yet. Hand over anyway?` : 'Hand over the pot?'}
                disabled={isBusy || !recipient}
                onConfirm={() =>
                  void run(
                    () => payout.mutateAsync({ round: round.round, received: true }),
                    `Pot handed over to ${recipient?.displayName ?? 'them'}`,
                  )
                }
              >
                Hand over the pot
              </ConfirmButton>
            )}
          </div>
        ) : null}
      </Card>
    </div>
  );
};
