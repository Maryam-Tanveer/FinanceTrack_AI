import type { RouteHandler } from '@hono/zod-openapi';
import {
  presentExpense,
  presentGroupDetail,
  presentGroupSummary,
  presentInvite,
  presentInvitePreview,
  presentSettlement,
} from '../presenters/group.presenter';
import type {
  acceptInviteRoute,
  addExpenseRoute,
  addMemberRoute,
  addSettlementRoute,
  createGroupRoute,
  createInviteRoute,
  deleteExpenseRoute,
  deleteGroupRoute,
  deleteSettlementRoute,
  getActivityRoute,
  getGroupRoute,
  listGroupsRoute,
  previewInviteRoute,
  removeMemberRoute,
  revokeInviteRoute,
  updateExpenseRoute,
  updateGroupRoute,
  updateMemberRoute,
} from '../routes/group.routes';
import {
  acceptInvite,
  addExpense,
  addMember,
  addSettlement,
  canEditRecord,
  createGroup,
  createInvite,
  deleteExpense,
  deleteGroup,
  deleteSettlement,
  getActivity,
  getGroup,
  listGroups,
  previewInvite,
  removeMember,
  revokeInvite,
  updateExpense,
  updateGroup,
  updateMemberDetails,
} from '../services/group.service';
import type { AuthedEnv } from '../types/app.types';

const toDate = (value: string | undefined) => (value === undefined ? undefined : new Date(value));

export const listGroupsHandler: RouteHandler<typeof listGroupsRoute, AuthedEnv> = async (c) => {
  const groups = await listGroups(c.get('db'), c.get('user').id, c.req.valid('query'));
  return c.json({ data: groups.map(presentGroupSummary) }, 200);
};

export const createGroupHandler: RouteHandler<typeof createGroupRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await createGroup(c.get('db'), userId, c.req.valid('json'));
  return c.json({ data: presentGroupDetail(detail, userId) }, 201);
};

export const getGroupHandler: RouteHandler<typeof getGroupRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await getGroup(c.get('db'), userId, c.req.valid('param').id);
  return c.json({ data: presentGroupDetail(detail, userId) }, 200);
};

export const updateGroupHandler: RouteHandler<typeof updateGroupRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await updateGroup(c.get('db'), userId, c.req.valid('param').id, c.req.valid('json'));
  return c.json({ data: presentGroupDetail(detail, userId) }, 200);
};

export const deleteGroupHandler: RouteHandler<typeof deleteGroupRoute, AuthedEnv> = async (c) => {
  await deleteGroup(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};

export const getActivityHandler: RouteHandler<typeof getActivityRoute, AuthedEnv> = async (c) => {
  const { me, items } = await getActivity(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json(
    {
      data: items.map((item) =>
        item.kind === 'expense'
          ? {
              kind: 'expense' as const,
              expense: presentExpense(item.expense, canEditRecord(me, item.expense.createdById)),
            }
          : {
              kind: 'settlement' as const,
              settlement: presentSettlement(item.settlement, canEditRecord(me, item.settlement.createdById)),
            },
      ),
    },
    200,
  );
};

export const addMemberHandler: RouteHandler<typeof addMemberRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await addMember(c.get('db'), userId, c.req.valid('param').id, c.req.valid('json'));
  return c.json({ data: presentGroupDetail(detail, userId) }, 201);
};

export const updateMemberHandler: RouteHandler<typeof updateMemberRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const { id, memberId } = c.req.valid('param');
  const detail = await updateMemberDetails(c.get('db'), userId, id, memberId, c.req.valid('json'));
  return c.json({ data: presentGroupDetail(detail, userId) }, 200);
};

export const removeMemberHandler: RouteHandler<typeof removeMemberRoute, AuthedEnv> = async (c) => {
  const { id, memberId } = c.req.valid('param');
  await removeMember(c.get('db'), c.get('user').id, id, memberId);
  return c.body(null, 204);
};

export const addExpenseHandler: RouteHandler<typeof addExpenseRoute, AuthedEnv> = async (c) => {
  const body = c.req.valid('json');
  const expense = await addExpense(c.get('db'), c.get('user').id, c.req.valid('param').id, {
    ...body,
    occurredAt: toDate(body.occurredAt),
  });
  return c.json({ data: presentExpense(expense, true) }, 201);
};

export const updateExpenseHandler: RouteHandler<typeof updateExpenseRoute, AuthedEnv> = async (c) => {
  const { id, expenseId } = c.req.valid('param');
  const body = c.req.valid('json');
  const expense = await updateExpense(c.get('db'), c.get('user').id, id, expenseId, {
    ...body,
    occurredAt: toDate(body.occurredAt),
  });
  return c.json({ data: presentExpense(expense, true) }, 200);
};

export const deleteExpenseHandler: RouteHandler<typeof deleteExpenseRoute, AuthedEnv> = async (c) => {
  const { id, expenseId } = c.req.valid('param');
  await deleteExpense(c.get('db'), c.get('user').id, id, expenseId);
  return c.body(null, 204);
};

export const addSettlementHandler: RouteHandler<typeof addSettlementRoute, AuthedEnv> = async (c) => {
  const body = c.req.valid('json');
  const settlement = await addSettlement(c.get('db'), c.get('user').id, c.req.valid('param').id, {
    ...body,
    occurredAt: toDate(body.occurredAt),
  });
  return c.json({ data: presentSettlement(settlement, true) }, 201);
};

export const deleteSettlementHandler: RouteHandler<typeof deleteSettlementRoute, AuthedEnv> = async (c) => {
  const { id, settlementId } = c.req.valid('param');
  await deleteSettlement(c.get('db'), c.get('user').id, id, settlementId);
  return c.body(null, 204);
};

export const createInviteHandler: RouteHandler<typeof createInviteRoute, AuthedEnv> = async (c) => {
  const invite = await createInvite(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentInvite(invite) }, 201);
};

export const revokeInviteHandler: RouteHandler<typeof revokeInviteRoute, AuthedEnv> = async (c) => {
  const { id, inviteId } = c.req.valid('param');
  await revokeInvite(c.get('db'), c.get('user').id, id, inviteId);
  return c.body(null, 204);
};

export const previewInviteHandler: RouteHandler<typeof previewInviteRoute, AuthedEnv> = async (c) => {
  const preview = await previewInvite(c.get('db'), c.get('user').id, c.req.valid('param').code);
  return c.json({ data: presentInvitePreview(preview) }, 200);
};

export const acceptInviteHandler: RouteHandler<typeof acceptInviteRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await acceptInvite(c.get('db'), userId, c.req.valid('param').code, c.req.valid('json'));
  return c.json({ data: presentGroupDetail(detail, userId) }, 200);
};
