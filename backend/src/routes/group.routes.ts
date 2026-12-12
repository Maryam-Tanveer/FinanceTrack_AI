import { createRoute } from '@hono/zod-openapi';
import {
  acceptInviteHandler,
  addExpenseHandler,
  addMemberHandler,
  addSettlementHandler,
  createGroupHandler,
  createInviteHandler,
  deleteExpenseHandler,
  deleteGroupHandler,
  deleteSettlementHandler,
  getActivityHandler,
  getGroupHandler,
  listGroupsHandler,
  previewInviteHandler,
  removeMemberHandler,
  revokeInviteHandler,
  updateExpenseHandler,
  updateGroupHandler,
  updateMemberHandler,
} from '../controllers/group.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, jsonBody, jsonResponse } from '../validators/common.validator';
import {
  AcceptInviteBodySchema,
  AddGroupMemberBodySchema,
  CreateGroupBodySchema,
  GroupActivitySchema,
  GroupExpenseBodySchema,
  GroupExpenseParamSchema,
  GroupExpenseResponseSchema,
  GroupIdParamSchema,
  GroupInviteParamSchema,
  GroupInviteResponseSchema,
  GroupListSchema,
  GroupMemberParamSchema,
  GroupResponseSchema,
  GroupSettlementBodySchema,
  GroupSettlementParamSchema,
  GroupSettlementResponseSchema,
  InviteCodeParamSchema,
  InvitePreviewSchema,
  ListGroupsQuerySchema,
  UpdateGroupBodySchema,
  UpdateGroupMemberBodySchema,
} from '../validators/group.validator';

const groups = { tags: ['Groups'], security: SESSION_SECURITY };
const invites = { tags: ['Group invites'], security: SESSION_SECURITY };

export const listGroupsRoute = createRoute({
  ...groups,
  method: 'get',
  path: '/',
  summary: 'List your groups with what you owe or are owed in each',
  request: { query: ListGroupsQuerySchema },
  responses: {
    200: jsonResponse(GroupListSchema, 'Groups'),
    401: ERROR_RESPONSES[401],
  },
});

export const createGroupRoute = createRoute({
  ...groups,
  method: 'post',
  path: '/',
  summary: 'Create a group',
  request: { body: jsonBody(CreateGroupBodySchema) },
  responses: {
    201: jsonResponse(GroupResponseSchema, 'Created group'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const getGroupRoute = createRoute({
  ...groups,
  method: 'get',
  path: '/{id}',
  summary: 'Get a group with members, balances and who should pay whom',
  request: { params: GroupIdParamSchema },
  responses: {
    200: jsonResponse(GroupResponseSchema, 'Group'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const updateGroupRoute = createRoute({
  ...groups,
  method: 'patch',
  path: '/{id}',
  summary: 'Rename, describe, archive or restore a group (owner or admin)',
  request: { params: GroupIdParamSchema, body: jsonBody(UpdateGroupBodySchema) },
  responses: {
    200: jsonResponse(GroupResponseSchema, 'Updated group'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    403: ERROR_RESPONSES[403],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const deleteGroupRoute = createRoute({
  ...groups,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete a settled group (owner only)',
  request: { params: GroupIdParamSchema },
  responses: {
    204: { description: 'Deleted' },
    401: ERROR_RESPONSES[401],
    403: ERROR_RESPONSES[403],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const getActivityRoute = createRoute({
  ...groups,
  method: 'get',
  path: '/{id}/activity',
  summary: 'Expenses and payments, newest first',
  request: { params: GroupIdParamSchema },
  responses: {
    200: jsonResponse(GroupActivitySchema, 'Activity'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const addMemberRoute = createRoute({
  ...groups,
  method: 'post',
  path: '/{id}/members',
  summary: 'Add someone by name; they can claim the place later with an invite',
  request: { params: GroupIdParamSchema, body: jsonBody(AddGroupMemberBodySchema) },
  responses: {
    201: jsonResponse(GroupResponseSchema, 'Updated group'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const updateMemberRoute = createRoute({
  ...groups,
  method: 'patch',
  path: '/{id}/members/{memberId}',
  summary: 'Rename a member or change their role',
  request: { params: GroupMemberParamSchema, body: jsonBody(UpdateGroupMemberBodySchema) },
  responses: {
    200: jsonResponse(GroupResponseSchema, 'Updated group'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    403: ERROR_RESPONSES[403],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const removeMemberRoute = createRoute({
  ...groups,
  method: 'delete',
  path: '/{id}/members/{memberId}',
  summary: 'Remove a settled member, or leave the group yourself',
  request: { params: GroupMemberParamSchema },
  responses: {
    204: { description: 'Removed' },
    401: ERROR_RESPONSES[401],
    403: ERROR_RESPONSES[403],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const addExpenseRoute = createRoute({
  ...groups,
  method: 'post',
  path: '/{id}/expenses',
  summary: 'Add a shared expense',
  request: { params: GroupIdParamSchema, body: jsonBody(GroupExpenseBodySchema) },
  responses: {
    201: jsonResponse(GroupExpenseResponseSchema, 'Added expense'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const updateExpenseRoute = createRoute({
  ...groups,
  method: 'put',
  path: '/{id}/expenses/{expenseId}',
  summary: 'Change an expense (whoever added it, or an owner or admin)',
  request: { params: GroupExpenseParamSchema, body: jsonBody(GroupExpenseBodySchema) },
  responses: {
    200: jsonResponse(GroupExpenseResponseSchema, 'Updated expense'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    403: ERROR_RESPONSES[403],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const deleteExpenseRoute = createRoute({
  ...groups,
  method: 'delete',
  path: '/{id}/expenses/{expenseId}',
  summary: 'Delete an expense',
  request: { params: GroupExpenseParamSchema },
  responses: {
    204: { description: 'Deleted' },
    401: ERROR_RESPONSES[401],
    403: ERROR_RESPONSES[403],
    404: ERROR_RESPONSES[404],
  },
});

export const addSettlementRoute = createRoute({
  ...groups,
  method: 'post',
  path: '/{id}/settlements',
  summary: 'Record a payment between two members',
  request: { params: GroupIdParamSchema, body: jsonBody(GroupSettlementBodySchema) },
  responses: {
    201: jsonResponse(GroupSettlementResponseSchema, 'Recorded payment'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const deleteSettlementRoute = createRoute({
  ...groups,
  method: 'delete',
  path: '/{id}/settlements/{settlementId}',
  summary: 'Delete a recorded payment',
  request: { params: GroupSettlementParamSchema },
  responses: {
    204: { description: 'Deleted' },
    401: ERROR_RESPONSES[401],
    403: ERROR_RESPONSES[403],
    404: ERROR_RESPONSES[404],
  },
});

export const createInviteRoute = createRoute({
  ...groups,
  method: 'post',
  path: '/{id}/invites',
  summary: 'Create an invite link',
  request: { params: GroupIdParamSchema },
  responses: {
    201: jsonResponse(GroupInviteResponseSchema, 'Invite'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const revokeInviteRoute = createRoute({
  ...groups,
  method: 'delete',
  path: '/{id}/invites/{inviteId}',
  summary: 'Turn off an invite link',
  request: { params: GroupInviteParamSchema },
  responses: {
    204: { description: 'Turned off' },
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const previewInviteRoute = createRoute({
  ...invites,
  method: 'get',
  path: '/{code}',
  summary: 'See the group an invite link is for',
  request: { params: InviteCodeParamSchema },
  responses: {
    200: jsonResponse(InvitePreviewSchema, 'Invite'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const acceptInviteRoute = createRoute({
  ...invites,
  method: 'post',
  path: '/{code}/accept',
  summary: 'Join the group, optionally claiming an open place',
  request: { params: InviteCodeParamSchema, body: jsonBody(AcceptInviteBodySchema) },
  responses: {
    200: jsonResponse(GroupResponseSchema, 'Joined group'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const groupRoutes = createRouter<AuthedEnv>();
groupRoutes.use('*', requireAuth);
groupRoutes
  .openapi(listGroupsRoute, listGroupsHandler)
  .openapi(createGroupRoute, createGroupHandler)
  .openapi(getGroupRoute, getGroupHandler)
  .openapi(updateGroupRoute, updateGroupHandler)
  .openapi(deleteGroupRoute, deleteGroupHandler)
  .openapi(getActivityRoute, getActivityHandler)
  .openapi(addMemberRoute, addMemberHandler)
  .openapi(updateMemberRoute, updateMemberHandler)
  .openapi(removeMemberRoute, removeMemberHandler)
  .openapi(addExpenseRoute, addExpenseHandler)
  .openapi(updateExpenseRoute, updateExpenseHandler)
  .openapi(deleteExpenseRoute, deleteExpenseHandler)
  .openapi(addSettlementRoute, addSettlementHandler)
  .openapi(deleteSettlementRoute, deleteSettlementHandler)
  .openapi(createInviteRoute, createInviteHandler)
  .openapi(revokeInviteRoute, revokeInviteHandler);

/** Invite links: `/invites/{code}`, opened by someone who is not in the group yet. */
export const inviteRoutes = createRouter<AuthedEnv>();
inviteRoutes.use('*', requireAuth);
inviteRoutes
  .openapi(previewInviteRoute, previewInviteHandler)
  .openapi(acceptInviteRoute, acceptInviteHandler);
