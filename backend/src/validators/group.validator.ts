import { z } from '@hono/zod-openapi';
import { GROUP_ROLES, SPLIT_METHODS } from '../types/domain.types';
import { AmountSchema, BooleanQuerySchema, CurrencySchema, DateTimeSchema } from './common.validator';

const uuidParam = (name: string) =>
  z.uuid().openapi({ param: { name, in: 'path' }, example: '01a266a6-389b-730f-a96e-009911343c06' });

export const GroupIdParamSchema = z.object({ id: uuidParam('id') });
export const GroupMemberParamSchema = z.object({ id: uuidParam('id'), memberId: uuidParam('memberId') });
export const GroupExpenseParamSchema = z.object({ id: uuidParam('id'), expenseId: uuidParam('expenseId') });
export const GroupSettlementParamSchema = z.object({
  id: uuidParam('id'),
  settlementId: uuidParam('settlementId'),
});
export const GroupInviteParamSchema = z.object({ id: uuidParam('id'), inviteId: uuidParam('inviteId') });
export const InviteCodeParamSchema = z.object({
  code: z
    .string()
    .regex(/^[A-Za-z0-9_-]{10,64}$/, 'This invite link is not valid.')
    .openapi({ param: { name: 'code', in: 'path' }, example: 'pX3v9Qe2LmZ0aB7cD1eF' }),
});

const GroupRoleSchema = z.enum(GROUP_ROLES).openapi('GroupRole');
const SplitMethodSchema = z.enum(SPLIT_METHODS).openapi('SplitMethod');
const GroupNameSchema = z.string().trim().min(1).max(60).openapi({ example: 'Hunza trip' });
const DescriptionSchema = z.string().trim().max(200).nullable();
const MemberNameSchema = z.string().trim().min(1).max(40).openapi({ example: 'Ali' });
const NoteSchema = z.string().trim().max(200).nullable();

/** Positive: the group owes them. Negative: they owe the group. */
const BalanceSchema = z.int().openapi({
  description: 'Minor units. Positive: they are owed money. Negative: they owe.',
  example: -250000,
});

const GroupFields = {
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  currency: z.string(),
  archivedAt: DateTimeSchema.nullable(),
  createdAt: DateTimeSchema,
  updatedAt: DateTimeSchema,
};

export const GroupSummarySchema = z
  .object({
    ...GroupFields,
    myRole: GroupRoleSchema,
    myBalance: BalanceSchema,
    memberCount: z.int(),
  })
  .openapi('GroupSummary');

export const GroupListSchema = z.object({ data: z.array(GroupSummarySchema) }).openapi('GroupList');

export const GroupMemberSchema = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    role: GroupRoleSchema,
    isYou: z.boolean(),
    hasAccount: z.boolean().openapi({ description: 'False for a name added before they joined.' }),
    joinedAt: DateTimeSchema,
    leftAt: DateTimeSchema.nullable(),
    balance: BalanceSchema,
  })
  .openapi('GroupMember');

export const GroupTransferSchema = z
  .object({ fromMemberId: z.uuid(), toMemberId: z.uuid(), amount: z.int() })
  .openapi('GroupTransfer');

export const GroupInviteSchema = z
  .object({ id: z.uuid(), code: z.string(), expiresAt: DateTimeSchema, createdAt: DateTimeSchema })
  .openapi('GroupInvite');

export const GroupDetailSchema = z
  .object({
    ...GroupFields,
    myRole: GroupRoleSchema,
    myMemberId: z.uuid(),
    totalSpent: z.int(),
    members: z.array(GroupMemberSchema),
    transfers: z
      .array(GroupTransferSchema)
      .openapi({ description: 'The fewest payments that settle everyone.' }),
    invites: z.array(GroupInviteSchema),
  })
  .openapi('GroupDetail');

export const GroupResponseSchema = z.object({ data: GroupDetailSchema }).openapi('GroupResponse');

export const GroupExpenseSchema = z
  .object({
    id: z.uuid(),
    description: z.string(),
    amount: z.int(),
    paidByMemberId: z.uuid(),
    splitMethod: SplitMethodSchema,
    shares: z.array(z.object({ memberId: z.uuid(), amount: z.int(), value: z.int().nullable() })),
    occurredAt: DateTimeSchema,
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
    canEdit: z.boolean(),
  })
  .openapi('GroupExpense');

export const GroupSettlementSchema = z
  .object({
    id: z.uuid(),
    fromMemberId: z.uuid(),
    toMemberId: z.uuid(),
    amount: z.int(),
    note: z.string().nullable(),
    occurredAt: DateTimeSchema,
    createdAt: DateTimeSchema,
    canEdit: z.boolean(),
  })
  .openapi('GroupSettlement');

export const GroupExpenseResponseSchema = z
  .object({ data: GroupExpenseSchema })
  .openapi('GroupExpenseResponse');
export const GroupSettlementResponseSchema = z
  .object({ data: GroupSettlementSchema })
  .openapi('GroupSettlementResponse');
export const GroupInviteResponseSchema = z.object({ data: GroupInviteSchema }).openapi('GroupInviteResponse');

export const GroupActivitySchema = z
  .object({
    data: z.array(
      z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('expense'), expense: GroupExpenseSchema }),
        z.object({ kind: z.literal('settlement'), settlement: GroupSettlementSchema }),
      ]),
    ),
  })
  .openapi('GroupActivity');

export const InvitePreviewSchema = z
  .object({
    data: z.object({
      group: z.object({
        id: z.uuid(),
        name: z.string(),
        description: z.string().nullable(),
        currency: z.string(),
      }),
      memberCount: z.int(),
      openPlaces: z
        .array(z.object({ id: z.uuid(), displayName: z.string() }))
        .openapi({ description: 'Names added before they joined, which the visitor can claim.' }),
      alreadyMember: z.boolean(),
    }),
  })
  .openapi('InvitePreview');

// ── Bodies ──────────────────────────────────────────────────────────────────

export const ListGroupsQuerySchema = z.object({ includeArchived: BooleanQuerySchema });

export const CreateGroupBodySchema = z
  .object({
    name: GroupNameSchema,
    description: DescriptionSchema.optional(),
    currency: CurrencySchema.optional(),
  })
  .openapi('CreateGroup');

export const UpdateGroupBodySchema = z
  .object({
    name: GroupNameSchema.optional(),
    description: DescriptionSchema.optional(),
    archived: z.boolean().optional(),
  })
  .openapi('UpdateGroup');

export const AddGroupMemberBodySchema = z.object({ displayName: MemberNameSchema }).openapi('AddGroupMember');

export const UpdateGroupMemberBodySchema = z
  .object({ displayName: MemberNameSchema.optional(), role: GroupRoleSchema.optional() })
  .openapi('UpdateGroupMember');

export const GroupExpenseBodySchema = z
  .object({
    description: z.string().trim().min(1).max(100).openapi({ example: 'Dinner at Cafe Aylanto' }),
    amount: AmountSchema,
    paidByMemberId: z.uuid(),
    occurredAt: DateTimeSchema.optional(),
    splitMethod: SplitMethodSchema,
    split: z
      .array(
        z.object({
          memberId: z.uuid(),
          value: z.int().min(0).max(Number.MAX_SAFE_INTEGER).optional().openapi({
            description:
              'EQUAL: leave out. EXACT: amount in minor units. PERCENTAGE: hundredths of a percent (2500 = 25%). SHARES: share count.',
          }),
        }),
      )
      .min(1)
      .max(50)
      .refine((parts) => new Set(parts.map((part) => part.memberId)).size === parts.length, {
        message: 'Each person can appear only once.',
      }),
  })
  .openapi('GroupExpenseInput');

export const GroupSettlementBodySchema = z
  .object({
    fromMemberId: z.uuid(),
    toMemberId: z.uuid(),
    amount: AmountSchema,
    note: NoteSchema.optional(),
    occurredAt: DateTimeSchema.optional(),
  })
  .openapi('GroupSettlementInput');

export const AcceptInviteBodySchema = z
  .object({
    memberId: z
      .uuid()
      .optional()
      .openapi({ description: 'The open place to claim; leave out to join as someone new.' }),
  })
  .openapi('AcceptInvite');
