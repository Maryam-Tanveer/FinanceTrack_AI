import type { RouteHandler } from '@hono/zod-openapi';
import {
  presentKametiDetail,
  presentKametiInvite,
  presentKametiInvitePreview,
  presentKametiSummary,
} from '../presenters/kameti.presenter';
import type {
  acceptKametiInviteRoute,
  addKametiMemberRoute,
  confirmKametiPaymentRoute,
  createKametiInviteRoute,
  createKametiRoute,
  deleteKametiPaymentRoute,
  deleteKametiRoute,
  getKametiRoute,
  listKametisRoute,
  previewKametiInviteRoute,
  recordKametiPaymentRoute,
  removeKametiMemberRoute,
  renameKametiMemberRoute,
  revokeKametiInviteRoute,
  setKametiOrderRoute,
  setKametiPayoutRoute,
  updateKametiRoute,
} from '../routes/kameti.routes';
import {
  acceptInvite,
  addMember,
  confirmPayment,
  createInvite,
  createKameti,
  deleteKameti,
  deletePayment,
  getKameti,
  listKametis,
  previewInvite,
  recordPayment,
  removeMember,
  renameMember,
  revokeInvite,
  setPayout,
  setPayoutOrder,
  updateKameti,
} from '../services/kameti.service';
import type { AuthedEnv } from '../types/app.types';

export const listKametisHandler: RouteHandler<typeof listKametisRoute, AuthedEnv> = async (c) => {
  const kametis = await listKametis(c.get('db'), c.get('user').id);
  return c.json({ data: kametis.map(presentKametiSummary) }, 200);
};

export const createKametiHandler: RouteHandler<typeof createKametiRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await createKameti(c.get('db'), userId, c.req.valid('json'));
  return c.json({ data: presentKametiDetail(detail, userId) }, 201);
};

export const getKametiHandler: RouteHandler<typeof getKametiRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await getKameti(c.get('db'), userId, c.req.valid('param').id);
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};

export const updateKametiHandler: RouteHandler<typeof updateKametiRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await updateKameti(c.get('db'), userId, c.req.valid('param').id, c.req.valid('json'));
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};

export const deleteKametiHandler: RouteHandler<typeof deleteKametiRoute, AuthedEnv> = async (c) => {
  await deleteKameti(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};

export const addKametiMemberHandler: RouteHandler<typeof addKametiMemberRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await addMember(c.get('db'), userId, c.req.valid('param').id, c.req.valid('json'));
  return c.json({ data: presentKametiDetail(detail, userId) }, 201);
};

export const renameKametiMemberHandler: RouteHandler<typeof renameKametiMemberRoute, AuthedEnv> = async (
  c,
) => {
  const userId = c.get('user').id;
  const { id, memberId } = c.req.valid('param');
  const detail = await renameMember(c.get('db'), userId, id, memberId, c.req.valid('json'));
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};

export const removeKametiMemberHandler: RouteHandler<typeof removeKametiMemberRoute, AuthedEnv> = async (
  c,
) => {
  const { id, memberId } = c.req.valid('param');
  await removeMember(c.get('db'), c.get('user').id, id, memberId);
  return c.body(null, 204);
};

export const setKametiOrderHandler: RouteHandler<typeof setKametiOrderRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const detail = await setPayoutOrder(
    c.get('db'),
    userId,
    c.req.valid('param').id,
    c.req.valid('json').memberIds,
  );
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};

export const recordKametiPaymentHandler: RouteHandler<typeof recordKametiPaymentRoute, AuthedEnv> = async (
  c,
) => {
  const userId = c.get('user').id;
  const { paidAt, ...body } = c.req.valid('json');
  const detail = await recordPayment(c.get('db'), userId, c.req.valid('param').id, {
    ...body,
    paidAt: paidAt === undefined ? undefined : new Date(paidAt),
  });
  return c.json({ data: presentKametiDetail(detail, userId) }, 201);
};

export const confirmKametiPaymentHandler: RouteHandler<typeof confirmKametiPaymentRoute, AuthedEnv> = async (
  c,
) => {
  const userId = c.get('user').id;
  const { id, paymentId } = c.req.valid('param');
  const detail = await confirmPayment(c.get('db'), userId, id, paymentId);
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};

export const deleteKametiPaymentHandler: RouteHandler<typeof deleteKametiPaymentRoute, AuthedEnv> = async (
  c,
) => {
  const userId = c.get('user').id;
  const { id, paymentId } = c.req.valid('param');
  const detail = await deletePayment(c.get('db'), userId, id, paymentId);
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};

export const setKametiPayoutHandler: RouteHandler<typeof setKametiPayoutRoute, AuthedEnv> = async (c) => {
  const userId = c.get('user').id;
  const { id, round } = c.req.valid('param');
  const detail = await setPayout(c.get('db'), userId, id, round, c.req.valid('json'));
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};

export const createKametiInviteHandler: RouteHandler<typeof createKametiInviteRoute, AuthedEnv> = async (
  c,
) => {
  const invite = await createInvite(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentKametiInvite(invite) }, 201);
};

export const revokeKametiInviteHandler: RouteHandler<typeof revokeKametiInviteRoute, AuthedEnv> = async (
  c,
) => {
  const { id, inviteId } = c.req.valid('param');
  await revokeInvite(c.get('db'), c.get('user').id, id, inviteId);
  return c.body(null, 204);
};

export const previewKametiInviteHandler: RouteHandler<typeof previewKametiInviteRoute, AuthedEnv> = async (
  c,
) => {
  const preview = await previewInvite(c.get('db'), c.get('user').id, c.req.valid('param').code);
  return c.json({ data: presentKametiInvitePreview(preview) }, 200);
};

export const acceptKametiInviteHandler: RouteHandler<typeof acceptKametiInviteRoute, AuthedEnv> = async (
  c,
) => {
  const userId = c.get('user').id;
  const detail = await acceptInvite(c.get('db'), userId, c.req.valid('param').code, c.req.valid('json'));
  return c.json({ data: presentKametiDetail(detail, userId) }, 200);
};
