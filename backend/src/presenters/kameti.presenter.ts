import type {
  KametiDetail,
  KametiInvitePreview,
  KametiMemberView,
  KametiSummary,
} from '../services/kameti.service';
import type { Kameti, KametiInvite, KametiMember, KametiPayment } from '../types/domain.types';
import type { RoundState } from '../utils/kameti.util';
import { isoOrNull } from './common.presenter';

const presentKametiFields = ({ createdById: _createdById, ...kameti }: Kameti) => ({
  ...kameti,
  createdAt: kameti.createdAt.toISOString(),
  updatedAt: kameti.updatedAt.toISOString(),
});

export const presentKametiSummary = ({ kameti, ...summary }: KametiSummary) => ({
  ...presentKametiFields(kameti),
  ...summary,
});

/** Members are shown by name only: other people's user ids and emails never leave the server. */
const presentMember = ({ userId, kametiId: _kametiId, ...member }: KametiMemberView, viewerId: string) => ({
  ...member,
  isYou: userId === viewerId,
  hasAccount: userId !== null,
  payoutReceivedAt: isoOrNull(member.payoutReceivedAt),
  joinedAt: member.joinedAt.toISOString(),
});

const presentRound = (round: RoundState) => ({
  ...round,
  payoutReceivedAt: isoOrNull(round.payoutReceivedAt),
});

/** The organizer can undo any payment; a member only their own that isn't confirmed yet. */
const canUndo = (payment: KametiPayment, me: KametiMember) =>
  me.role === 'ORGANIZER' || (payment.memberId === me.id && !payment.confirmedAt);

const presentPayment = (payment: KametiPayment, me: KametiMember) => ({
  id: payment.id,
  memberId: payment.memberId,
  round: payment.round,
  amount: payment.amount,
  paidAt: payment.paidAt.toISOString(),
  note: payment.note,
  confirmedAt: isoOrNull(payment.confirmedAt),
  canUndo: canUndo(payment, me),
});

export const presentKametiInvite = ({ id, code, expiresAt, createdAt }: KametiInvite) => ({
  id,
  code,
  expiresAt: expiresAt.toISOString(),
  createdAt: createdAt.toISOString(),
});

export const presentKametiDetail = (detail: KametiDetail, viewerId: string) => ({
  ...presentKametiFields(detail.kameti),
  myRole: detail.me.role,
  myMemberId: detail.me.id,
  started: detail.started,
  pot: detail.pot,
  members: detail.members.map((member) => presentMember(member, viewerId)),
  rounds: detail.rounds.map(presentRound),
  payments: detail.payments.map((payment) => presentPayment(payment, detail.me)),
  invites: detail.invites.map(presentKametiInvite),
});

export const presentKametiInvitePreview = ({ kameti, ...preview }: KametiInvitePreview) => ({
  kameti: {
    id: kameti.id,
    name: kameti.name,
    description: kameti.description,
    currency: kameti.currency,
    contributionAmount: kameti.contributionAmount,
    frequency: kameti.frequency,
    startDate: kameti.startDate,
    status: kameti.status,
  },
  ...preview,
});
