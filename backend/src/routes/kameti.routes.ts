import { createRoute } from '@hono/zod-openapi';
import {
  acceptKametiInviteHandler,
  addKametiMemberHandler,
  confirmKametiPaymentHandler,
  createKametiHandler,
  createKametiInviteHandler,
  deleteKametiHandler,
  deleteKametiPaymentHandler,
  getKametiHandler,
  listKametisHandler,
  previewKametiInviteHandler,
  recordKametiPaymentHandler,
  removeKametiMemberHandler,
  renameKametiMemberHandler,
  revokeKametiInviteHandler,
  setKametiOrderHandler,
  setKametiPayoutHandler,
  updateKametiHandler,
} from '../controllers/kameti.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, jsonBody, jsonResponse } from '../validators/common.validator';
import {
  AcceptKametiInviteBodySchema,
  AddKametiMemberBodySchema,
  CreateKametiBodySchema,
  KametiIdParamSchema,
  KametiInviteCodeParamSchema,
  KametiInviteParamSchema,
  KametiInvitePreviewSchema,
  KametiInviteResponseSchema,
  KametiListSchema,
  KametiMemberParamSchema,
  KametiOrderBodySchema,
  KametiPaymentBodySchema,
  KametiPaymentParamSchema,
  KametiPayoutBodySchema,
  KametiResponseSchema,
  KametiRoundParamSchema,
  RenameKametiMemberBodySchema,
  UpdateKametiBodySchema,
} from '../validators/kameti.validator';

const kametis = { tags: ['Kameti'], security: SESSION_SECURITY };
const invites = { tags: ['Kameti invites'], security: SESSION_SECURITY };

/** The answers every change inside a kameti can give. */
const CHANGE_ERRORS = {
  400: ERROR_RESPONSES[400],
  401: ERROR_RESPONSES[401],
  403: ERROR_RESPONSES[403],
  404: ERROR_RESPONSES[404],
  409: ERROR_RESPONSES[409],
};

export const listKametisRoute = createRoute({
  ...kametis,
  method: 'get',
  path: '/',
  summary: 'List your kametis with your turn and whether you have paid this round',
  responses: {
    200: jsonResponse(KametiListSchema, 'Kametis'),
    401: ERROR_RESPONSES[401],
  },
});

export const createKametiRoute = createRoute({
  ...kametis,
  method: 'post',
  path: '/',
  summary: 'Start a kameti; you are its organizer',
  request: { body: jsonBody(CreateKametiBodySchema) },
  responses: {
    201: jsonResponse(KametiResponseSchema, 'Created kameti'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const getKametiRoute = createRoute({
  ...kametis,
  method: 'get',
  path: '/{id}',
  summary: 'Get a kameti with its members, rounds and payments',
  request: { params: KametiIdParamSchema },
  responses: {
    200: jsonResponse(KametiResponseSchema, 'Kameti'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const updateKametiRoute = createRoute({
  ...kametis,
  method: 'patch',
  path: '/{id}',
  summary: 'Change, cancel or restore a kameti (organizer). Amount and dates only before it starts',
  request: { params: KametiIdParamSchema, body: jsonBody(UpdateKametiBodySchema) },
  responses: { 200: jsonResponse(KametiResponseSchema, 'Updated kameti'), ...CHANGE_ERRORS },
});

export const deleteKametiRoute = createRoute({
  ...kametis,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete a kameti before it starts, or once it has finished or been cancelled (organizer)',
  request: { params: KametiIdParamSchema },
  responses: { 204: { description: 'Deleted' }, ...CHANGE_ERRORS },
});

export const addKametiMemberRoute = createRoute({
  ...kametis,
  method: 'post',
  path: '/{id}/members',
  summary: 'Add someone by name at the end of the payout order (organizer, before it starts)',
  request: { params: KametiIdParamSchema, body: jsonBody(AddKametiMemberBodySchema) },
  responses: { 201: jsonResponse(KametiResponseSchema, 'Kameti with the new member'), ...CHANGE_ERRORS },
});

export const renameKametiMemberRoute = createRoute({
  ...kametis,
  method: 'patch',
  path: '/{id}/members/{memberId}',
  summary: 'Rename yourself, or anyone if you are the organizer',
  request: { params: KametiMemberParamSchema, body: jsonBody(RenameKametiMemberBodySchema) },
  responses: { 200: jsonResponse(KametiResponseSchema, 'Updated kameti'), ...CHANGE_ERRORS },
});

export const removeKametiMemberRoute = createRoute({
  ...kametis,
  method: 'delete',
  path: '/{id}/members/{memberId}',
  summary: 'Remove someone, or leave, before the kameti starts',
  request: { params: KametiMemberParamSchema },
  responses: { 204: { description: 'Removed' }, ...CHANGE_ERRORS },
});

export const setKametiOrderRoute = createRoute({
  ...kametis,
  method: 'put',
  path: '/{id}/order',
  summary: 'Set the payout order (organizer). Turns already taken stay where they are',
  request: { params: KametiIdParamSchema, body: jsonBody(KametiOrderBodySchema) },
  responses: { 200: jsonResponse(KametiResponseSchema, 'Updated kameti'), ...CHANGE_ERRORS },
});

export const recordKametiPaymentRoute = createRoute({
  ...kametis,
  method: 'post',
  path: '/{id}/payments',
  summary:
    "Record a round's contribution. The organizer's counts at once; a member's own waits for confirmation",
  request: { params: KametiIdParamSchema, body: jsonBody(KametiPaymentBodySchema) },
  responses: { 201: jsonResponse(KametiResponseSchema, 'Kameti with the payment'), ...CHANGE_ERRORS },
});

export const confirmKametiPaymentRoute = createRoute({
  ...kametis,
  method: 'post',
  path: '/{id}/payments/{paymentId}/confirm',
  summary: 'Confirm a payment a member marked as paid (organizer)',
  request: { params: KametiPaymentParamSchema },
  responses: { 200: jsonResponse(KametiResponseSchema, 'Updated kameti'), ...CHANGE_ERRORS },
});

export const deleteKametiPaymentRoute = createRoute({
  ...kametis,
  method: 'delete',
  path: '/{id}/payments/{paymentId}',
  summary: 'Undo a payment (organizer, or your own while it is unconfirmed)',
  request: { params: KametiPaymentParamSchema },
  responses: { 200: jsonResponse(KametiResponseSchema, 'Updated kameti'), ...CHANGE_ERRORS },
});

export const setKametiPayoutRoute = createRoute({
  ...kametis,
  method: 'put',
  path: '/{id}/rounds/{round}/payout',
  summary: "Mark a round's pot as handed over, or undo it (organizer)",
  request: { params: KametiRoundParamSchema, body: jsonBody(KametiPayoutBodySchema) },
  responses: { 200: jsonResponse(KametiResponseSchema, 'Updated kameti'), ...CHANGE_ERRORS },
});

export const createKametiInviteRoute = createRoute({
  ...kametis,
  method: 'post',
  path: '/{id}/invites',
  summary: 'Create an invite link that works for 14 days (organizer)',
  request: { params: KametiIdParamSchema },
  responses: { 201: jsonResponse(KametiInviteResponseSchema, 'Invite'), ...CHANGE_ERRORS },
});

export const revokeKametiInviteRoute = createRoute({
  ...kametis,
  method: 'delete',
  path: '/{id}/invites/{inviteId}',
  summary: 'Turn off an invite link (organizer)',
  request: { params: KametiInviteParamSchema },
  responses: { 204: { description: 'Turned off' }, ...CHANGE_ERRORS },
});

export const previewKametiInviteRoute = createRoute({
  ...invites,
  method: 'get',
  path: '/{code}',
  summary: 'See the kameti behind an invite link before joining',
  request: { params: KametiInviteCodeParamSchema },
  responses: {
    200: jsonResponse(KametiInvitePreviewSchema, 'Invite preview'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const acceptKametiInviteRoute = createRoute({
  ...invites,
  method: 'post',
  path: '/{code}/accept',
  summary: 'Join the kameti, claiming an open place or (before it starts) as someone new',
  request: { params: KametiInviteCodeParamSchema, body: jsonBody(AcceptKametiInviteBodySchema) },
  responses: {
    200: jsonResponse(KametiResponseSchema, 'Joined kameti'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const kametiRoutes = createRouter<AuthedEnv>();
kametiRoutes.use('*', requireAuth);
kametiRoutes
  .openapi(listKametisRoute, listKametisHandler)
  .openapi(createKametiRoute, createKametiHandler)
  .openapi(getKametiRoute, getKametiHandler)
  .openapi(updateKametiRoute, updateKametiHandler)
  .openapi(deleteKametiRoute, deleteKametiHandler)
  .openapi(addKametiMemberRoute, addKametiMemberHandler)
  .openapi(renameKametiMemberRoute, renameKametiMemberHandler)
  .openapi(removeKametiMemberRoute, removeKametiMemberHandler)
  .openapi(setKametiOrderRoute, setKametiOrderHandler)
  .openapi(recordKametiPaymentRoute, recordKametiPaymentHandler)
  .openapi(confirmKametiPaymentRoute, confirmKametiPaymentHandler)
  .openapi(deleteKametiPaymentRoute, deleteKametiPaymentHandler)
  .openapi(setKametiPayoutRoute, setKametiPayoutHandler)
  .openapi(createKametiInviteRoute, createKametiInviteHandler)
  .openapi(revokeKametiInviteRoute, revokeKametiInviteHandler);

/** Invite links: `/kameti-invites/{code}`, opened by someone who is not in the kameti yet. */
export const kametiInviteRoutes = createRouter<AuthedEnv>();
kametiInviteRoutes.use('*', requireAuth);
kametiInviteRoutes
  .openapi(previewKametiInviteRoute, previewKametiInviteHandler)
  .openapi(acceptKametiInviteRoute, acceptKametiInviteHandler);
