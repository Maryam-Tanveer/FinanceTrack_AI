import { TZDate } from '@date-fns/tz';
import { DEFAULT_TIMEZONE } from '../config/constants';
import { ConflictError, NotFoundError, ValidationError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import { findAccount } from '../models/account.model';
import {
  addToGoal,
  createGoal as insertGoal,
  deleteGoal as removeGoal,
  findGoal,
  findGoalByName,
  type GoalInput,
  listGoals as findGoals,
  updateGoal as saveGoal,
} from '../models/goal.model';
import { findUserSettings } from '../models/user-settings.model';
import type { SavingsGoal } from '../types/domain.types';
import { resolveTimezone } from '../utils/date.util';
import { goalProgress, type GoalProgress } from '../utils/goal.util';

export interface GoalWithProgress extends SavingsGoal, GoalProgress {}

const today = async (db: Db, userId: string): Promise<TZDate> =>
  TZDate.tz(resolveTimezone((await findUserSettings(db, userId))?.timezone, DEFAULT_TIMEZONE));

const withProgress = (goal: SavingsGoal, now: TZDate): GoalWithProgress => ({
  ...goal,
  ...goalProgress(goal, now),
});

const getOwnedGoal = async (db: Db, userId: string, id: string): Promise<SavingsGoal> => {
  const goal = await findGoal(db, userId, id);
  if (!goal) throw new NotFoundError('Savings goal');
  return goal;
};

const assertNameAvailable = async (db: Db, userId: string, name: string, exceptId?: string) => {
  const existing = await findGoalByName(db, userId, name);
  if (existing && existing.id !== exceptId)
    throw new ConflictError(`You already have a goal named "${name}".`);
};

const assertAccount = async (db: Db, userId: string, accountId: string | null | undefined) => {
  if (!accountId) return;
  const account = await findAccount(db, userId, accountId);
  if (!account || account.archivedAt) {
    throw new ValidationError('The goal is invalid.', [
      { path: 'accountId', message: 'Choose an active account.' },
    ]);
  }
};

/** achievedAt follows the saved amount: set when the target is reached, cleared if it drops below. */
const achievedAtFor = (goal: Pick<SavingsGoal, 'savedAmount' | 'targetAmount' | 'achievedAt'>) =>
  goal.savedAmount >= goal.targetAmount ? (goal.achievedAt ?? new Date()) : null;

export const listGoals = async (db: Db, userId: string, options: { includeArchived: boolean }) => {
  const [goals, now] = await Promise.all([findGoals(db, userId, options), today(db, userId)]);
  return goals.map((goal) => withProgress(goal, now));
};

export const getGoal = async (db: Db, userId: string, id: string): Promise<GoalWithProgress> => {
  const [goal, now] = await Promise.all([getOwnedGoal(db, userId, id), today(db, userId)]);
  return withProgress(goal, now);
};

export interface CreateGoalInput {
  name: string;
  targetAmount: number;
  savedAmount?: number;
  targetDate?: string | null;
  accountId?: string | null;
}

export const createGoal = async (
  db: Db,
  userId: string,
  input: CreateGoalInput,
): Promise<GoalWithProgress> => {
  await Promise.all([
    assertNameAvailable(db, userId, input.name),
    assertAccount(db, userId, input.accountId),
  ]);
  const savedAmount = input.savedAmount ?? 0;
  const goal = await insertGoal(db, userId, {
    ...input,
    savedAmount,
    achievedAt: achievedAtFor({ savedAmount, targetAmount: input.targetAmount, achievedAt: null }),
  });
  return withProgress(goal, await today(db, userId));
};

export interface UpdateGoalInput extends Partial<Omit<CreateGoalInput, 'savedAmount'>> {
  archived?: boolean;
}

export const updateGoal = async (
  db: Db,
  userId: string,
  id: string,
  { archived, ...changes }: UpdateGoalInput,
): Promise<GoalWithProgress> => {
  const goal = await getOwnedGoal(db, userId, id);
  if (changes.name && changes.name.toLowerCase() !== goal.name.toLowerCase()) {
    await assertNameAvailable(db, userId, changes.name, id);
  }
  if (changes.accountId !== goal.accountId) await assertAccount(db, userId, changes.accountId);

  const targetAmount = changes.targetAmount ?? goal.targetAmount;
  const update: Partial<GoalInput> = {
    ...changes,
    achievedAt: achievedAtFor({ ...goal, targetAmount }),
    ...(archived === undefined ? {} : { archivedAt: archived ? (goal.archivedAt ?? new Date()) : null }),
  };
  await saveGoal(db, id, update);
  return getGoal(db, userId, id);
};

/** Adds money to a goal (negative amounts withdraw). */
export const contributeToGoal = async (
  db: Db,
  userId: string,
  id: string,
  amount: number,
): Promise<GoalWithProgress> => {
  const goal = await getOwnedGoal(db, userId, id);
  if (goal.archivedAt) throw new ConflictError('This goal is archived. Unarchive it to add money.');
  if (!(await addToGoal(db, userId, id, amount))) {
    throw new ValidationError("You can't withdraw more than is saved.", [
      { path: 'amount', message: "That's more than is saved in this goal." },
    ]);
  }
  const updated = await getOwnedGoal(db, userId, id);
  const achievedAt = achievedAtFor(updated);
  if ((achievedAt === null) !== (updated.achievedAt === null)) await saveGoal(db, id, { achievedAt });
  return getGoal(db, userId, id);
};

export const deleteGoal = async (db: Db, userId: string, id: string): Promise<void> => {
  await getOwnedGoal(db, userId, id);
  await removeGoal(db, id);
};
