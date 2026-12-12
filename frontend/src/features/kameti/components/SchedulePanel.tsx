import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { formatCalendarDate, toDateInput } from '@/lib/dates';
import {
  collectedText,
  memberLabel,
  roundPhase,
  type Kameti,
  type KametiRound,
  type RoundPhase,
} from '../lib';

interface SchedulePanelProps {
  kameti: Kameti;
  timezone: string;
  today: string;
}

const PHASE_LABELS: Record<RoundPhase, string> = {
  taken: 'Pot taken',
  current: 'Now',
  overdue: 'Now, late',
  upcoming: 'Upcoming',
};

/** Every round: when it is due, who takes the pot, and how far it got. */
export const SchedulePanel = ({ kameti, timezone, today }: SchedulePanelProps) => {
  const membersById = new Map(kameti.members.map((member) => [member.id, member]));
  const isRunning = kameti.status === 'ACTIVE';
  const statusText = (item: KametiRound, at: RoundPhase | null) => {
    if (item.payoutReceivedAt) {
      return `Taken ${formatCalendarDate(toDateInput(item.payoutReceivedAt, timezone), timezone)}`;
    }
    const progress = item.paidCount || item.pendingCount ? collectedText(item, kameti.members.length) : null;
    if (at === 'current' || at === 'overdue') {
      return [PHASE_LABELS[at], progress].filter(Boolean).join(' · ');
    }
    return progress ?? (at ? PHASE_LABELS[at] : '');
  };
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <caption className="sr-only">Payout schedule</caption>
        <thead className="border-b text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-5 py-2 font-normal">
              Round
            </th>
            <th scope="col" className="px-3 py-2 font-normal">
              Due
            </th>
            <th scope="col" className="px-3 py-2 font-normal">
              Takes the pot
            </th>
            <th scope="col" className="hidden px-5 py-2 text-right font-normal sm:table-cell">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {kameti.rounds.map((round) => {
            const recipient = membersById.get(round.recipientMemberId ?? '');
            const phase = isRunning ? roundPhase(round, kameti.currentRound, today) : null;
            const isNow = phase === 'current' || phase === 'overdue';
            return (
              <tr
                key={round.round}
                className={cn(isNow && 'bg-muted/50')}
                aria-current={isNow ? 'step' : undefined}
              >
                <td className="px-5 py-3 tabular-nums">{round.round}</td>
                <td className="px-3 py-3 whitespace-nowrap">{formatCalendarDate(round.dueDate, timezone)}</td>
                <td className={cn('px-3 py-3', recipient?.isYou && 'font-medium')}>
                  {memberLabel(recipient)}
                </td>
                <td className="hidden px-5 py-3 text-right text-13 text-muted-foreground sm:table-cell">
                  {statusText(round, phase)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
};
