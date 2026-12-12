import type { GroupDetail, GroupSummary, InvitePreview } from '../services/group.service';
import type { Group, GroupExpense, GroupInvite, GroupMember, GroupSettlement } from '../types/domain.types';
import { isoOrNull } from './common.presenter';

const presentGroupFields = ({ createdById: _createdById, ...group }: Group) => ({
  ...group,
  archivedAt: isoOrNull(group.archivedAt),
  createdAt: group.createdAt.toISOString(),
  updatedAt: group.updatedAt.toISOString(),
});

export const presentGroupSummary = ({ group, myRole, myBalance, memberCount }: GroupSummary) => ({
  ...presentGroupFields(group),
  myRole,
  myBalance,
  memberCount,
});

/** Members are shown by name only: other people's user ids and emails never leave the server. */
const presentMember = (
  { userId, groupId: _groupId, ...member }: GroupMember & { balance: number },
  viewerId: string,
) => ({
  ...member,
  isYou: userId === viewerId,
  hasAccount: userId !== null,
  joinedAt: member.joinedAt.toISOString(),
  leftAt: isoOrNull(member.leftAt),
});

export const presentInvite = ({ id, code, expiresAt, createdAt }: GroupInvite) => ({
  id,
  code,
  expiresAt: expiresAt.toISOString(),
  createdAt: createdAt.toISOString(),
});

export const presentGroupDetail = (
  { group, me, members, transfers, totalSpent, invites }: GroupDetail,
  viewerId: string,
) => ({
  ...presentGroupFields(group),
  myRole: me.role,
  myMemberId: me.id,
  totalSpent,
  members: members.map((member) => presentMember(member, viewerId)),
  transfers,
  invites: invites.map(presentInvite),
});

export const presentExpense = (
  { groupId: _groupId, createdById: _createdById, ...expense }: GroupExpense,
  canEdit: boolean,
) => ({
  ...expense,
  occurredAt: expense.occurredAt.toISOString(),
  createdAt: expense.createdAt.toISOString(),
  updatedAt: expense.updatedAt.toISOString(),
  canEdit,
});

export const presentSettlement = (
  { groupId: _groupId, createdById: _createdById, ...settlement }: GroupSettlement,
  canEdit: boolean,
) => ({
  ...settlement,
  occurredAt: settlement.occurredAt.toISOString(),
  createdAt: settlement.createdAt.toISOString(),
  canEdit,
});

export const presentInvitePreview = ({ group, memberCount, openPlaces, alreadyMember }: InvitePreview) => ({
  group: { id: group.id, name: group.name, description: group.description, currency: group.currency },
  memberCount,
  openPlaces,
  alreadyMember,
});
