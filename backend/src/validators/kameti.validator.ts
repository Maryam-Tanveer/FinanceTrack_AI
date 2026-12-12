import { z } from '@hono/zod-openapi';
import { KAMETI_FREQUENCIES, KAMETI_ROLES, KAMETI_STATUSES } from '../types/domain.types';
import { AmountSchema, CurrencySchema, DateOnlySchema, DateTimeSchema } from './common.validator';

const uuidParam = (name: string) =>
  z.uuid().openapi({ param: { name, in: 'path' }, example: '01a266a6-389b-730f-a96e-009911343c06' });

export const KametiIdParamSchema = z.object({ id: uuidParam('id') });
export const KametiMemberParamSchema = z.object({ id: uuidParam('id'), memberId: uuidParam('memberId') });
export const KametiPaymentParamSchema = z.object({ id: uuidParam('id'), paymentId: uuidParam('paymentId') });
export const KametiInviteParamSchema = z.object({ id: uuidParam('id'), inviteId: uuidParam('inviteId') });
export const KametiRoundParamSchema = z.object({
  id: uuidParam('id'),
  round: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .openapi({ param: { name: 'round', in: 'path' }, example: 3 }),
});
export const KametiInviteCodeParamSchema = z.object({
  code: z
    .string()
    .regex(/^[A-Za-z0-9_-]{10,64}$/, 'This invite link is not valid.')
    .openapi({ param: { name: 'code', in: 'path' }, example: 'pX3v9Qe2LmZ0aB7cD1eF' }),
});

const FrequencySchema = z.enum(KAMETI_FREQUENCIES).openapi('KametiFrequency');
const StatusSchema = z.enum(KAMETI_STATUSES).openapi('KametiStatus');
const RoleSchema = z.enum(KAMETI_ROLES).openapi('KametiRole');
const NameSchema = z.string().trim().min(1).max(60).openapi({ example: 'Office kameti' });
const DescriptionSchema = z.string().trim().max(200).nullable();
const MemberNameSchema = z.string().trim().min(1).max(40).openapi({ example: 'Ali' });

const KametiFields = {
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  currency: z.string(),
  contributionAmount: z.int().openapi({ description: 'What each person pays per round, in minor units.' }),
  frequency: FrequencySchema,
  totalRounds: z.int(),
  currentRound: z.int().openapi({ description: "The first round whose pot hasn't been handed over." }),
  startDate: DateOnlySchema,
  status: StatusSchema,
  createdAt: DateTimeSchema,
  updatedAt: DateTimeSchema,
};

export const KametiSummarySchema = z
  .object({
    ...KametiFields,
    myRole: RoleSchema,
    memberCount: z.int(),
    pot: z.int().openapi({ description: 'What one round collects.' }),
    myTurn: z.int(),
    myTurnDate: DateOnlySchema,
    myPayoutReceived: z.boolean(),
    nextDueDate: DateOnlySchema.nullable(),
    myPaymentStatus: z
      .enum(['PAID', 'PENDING', 'UNPAID'])
      .nullable()
      .openapi({ description: 'For the round in progress; null when nothing is running.' }),
  })
  .openapi('KametiSummary');

export const KametiListSchema = z.object({ data: z.array(KametiSummarySchema) }).openapi('KametiList');

export const KametiMemberSchema = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    role: RoleSchema,
    isYou: z.boolean(),
    hasAccount: z.boolean().openapi({ description: 'False for a name added before they joined.' }),
    payoutRound: z.int(),
    payoutReceivedAt: DateTimeSchema.nullable(),
    paidIn: z.int().openapi({ description: 'Confirmed contributions so far.' }),
    takenOut: z.int(),
    joinedAt: DateTimeSchema,
  })
  .openapi('KametiMember');

export const KametiRoundSchema = z
  .object({
    round: z.int(),
    dueDate: DateOnlySchema,
    recipientMemberId: z.uuid().nullable(),
    pot: z.int(),
    collected: z.int().openapi({ description: 'Confirmed payments only.' }),
    paidCount: z.int(),
    pendingCount: z.int().openapi({ description: 'Marked as paid by the member, not confirmed yet.' }),
    payoutReceivedAt: DateTimeSchema.nullable(),
  })
  .openapi('KametiRound');

export const KametiPaymentSchema = z
  .object({
    id: z.uuid(),
    memberId: z.uuid(),
    round: z.int(),
    amount: z.int(),
    paidAt: DateTimeSchema,
    note: z.string().nullable(),
    confirmedAt: DateTimeSchema.nullable(),
    canUndo: z.boolean(),
  })
  .openapi('KametiPayment');

export const KametiInviteSchema = z
  .object({ id: z.uuid(), code: z.string(), expiresAt: DateTimeSchema, createdAt: DateTimeSchema })
  .openapi('KametiInvite');

export const KametiDetailSchema = z
  .object({
    ...KametiFields,
    myRole: RoleSchema,
    myMemberId: z.uuid(),
    started: z
      .boolean()
      .openapi({ description: 'Once money has moved, the people, amount and dates are fixed.' }),
    pot: z.int(),
    members: z.array(KametiMemberSchema).openapi({ description: 'In payout order.' }),
    rounds: z.array(KametiRoundSchema),
    payments: z.array(KametiPaymentSchema),
    invites: z.array(KametiInviteSchema).openapi({ description: 'Only the organizer sees these.' }),
  })
  .openapi('KametiDetail');

export const KametiResponseSchema = z.object({ data: KametiDetailSchema }).openapi('KametiResponse');
export const KametiInviteResponseSchema = z
  .object({ data: KametiInviteSchema })
  .openapi('KametiInviteResponse');

export const KametiInvitePreviewSchema = z
  .object({
    data: z.object({
      kameti: z.object({
        id: z.uuid(),
        name: z.string(),
        description: z.string().nullable(),
        currency: z.string(),
        contributionAmount: z.int(),
        frequency: FrequencySchema,
        startDate: DateOnlySchema,
        status: StatusSchema,
      }),
      memberCount: z.int(),
      pot: z.int(),
      openPlaces: z
        .array(z.object({ id: z.uuid(), displayName: z.string(), payoutRound: z.int() }))
        .openapi({ description: 'Names added before they joined, which the visitor can claim.' }),
      canJoinAsNew: z.boolean(),
      alreadyMember: z.boolean(),
    }),
  })
  .openapi('KametiInvitePreview');

// ── Bodies ──────────────────────────────────────────────────────────────────

export const CreateKametiBodySchema = z
  .object({
    name: NameSchema,
    description: DescriptionSchema.optional(),
    currency: CurrencySchema.optional(),
    contributionAmount: AmountSchema,
    frequency: FrequencySchema,
    startDate: DateOnlySchema.openapi({ description: "The first round's due date." }),
  })
  .openapi('CreateKameti');

export const UpdateKametiBodySchema = z
  .object({
    name: NameSchema.optional(),
    description: DescriptionSchema.optional(),
    contributionAmount: AmountSchema.optional(),
    frequency: FrequencySchema.optional(),
    startDate: DateOnlySchema.optional(),
    cancelled: z
      .boolean()
      .optional()
      .openapi({ description: 'True cancels a running kameti, false restores a cancelled one.' }),
  })
  .openapi('UpdateKameti');

export const AddKametiMemberBodySchema = z
  .object({ displayName: MemberNameSchema })
  .openapi('AddKametiMember');
export const RenameKametiMemberBodySchema = z
  .object({ displayName: MemberNameSchema })
  .openapi('RenameKametiMember');

export const KametiOrderBodySchema = z
  .object({
    memberIds: z
      .array(z.uuid())
      .min(1)
      .max(50)
      .openapi({ description: 'Everyone in the kameti, first turn first.' }),
  })
  .openapi('KametiOrder');

export const KametiPaymentBodySchema = z
  .object({
    memberId: z.uuid(),
    round: z.int().min(1).max(50),
    paidAt: DateTimeSchema.optional(),
    note: z.string().trim().max(200).nullable().optional(),
  })
  .openapi('KametiPaymentInput');

export const KametiPayoutBodySchema = z
  .object({ received: z.boolean().openapi({ description: 'False undoes a payout marked by mistake.' }) })
  .openapi('KametiPayout');

export const AcceptKametiInviteBodySchema = z
  .object({
    memberId: z
      .uuid()
      .optional()
      .openapi({ description: 'The open place to claim; leave out to join as someone new.' }),
  })
  .openapi('AcceptKametiInvite');
