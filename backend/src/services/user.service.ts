import { DEFAULT_CATEGORIES } from '../config/constants';
import { NotFoundError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import { logger } from '../lib/logger';
import { createCategories } from '../models/category.model';
import { findUserProfile, type UserProfileRecord } from '../models/user.model';
import {
  createUserSettings,
  findUserSettings,
  updateUserSettings,
  type UserSettingsRecord,
} from '../models/user-settings.model';
import { normalizeRaastId } from '../utils/raast.util';
import type { UpdateSettingsBody } from '../validators/user.validator';

/**
 * Prepares a brand-new user: default settings and the starter category set.
 * Idempotent, so it is safe to call again if a previous attempt failed halfway.
 */
export const initializeNewUser = async (db: Db, userId: string): Promise<void> => {
  await db.$transaction(async (tx) => {
    if (!(await findUserSettings(tx, userId))) {
      await createUserSettings(tx, userId);
    }
    await createCategories(
      tx,
      userId,
      DEFAULT_CATEGORIES.map((category, index) => ({ ...category, sortOrder: index })),
    );
  });
  logger.info('New user initialized', { userId });
};

export type UserProfile = UserProfileRecord & { settings: UserSettingsRecord };

const hasSettings = (profile: UserProfileRecord): profile is UserProfile => profile.settings !== null;

export const getUserProfile = async (db: Db, userId: string): Promise<UserProfile> => {
  const profile = await findUserProfile(db, userId);
  if (!profile) throw new NotFoundError('User');
  if (hasSettings(profile)) return profile;

  // Users whose sign-up hook failed are repaired on first read.
  await initializeNewUser(db, userId);
  const repaired = await findUserProfile(db, userId);
  if (!repaired || !hasSettings(repaired)) throw new NotFoundError('User');
  return repaired;
};

/** Turns the API's settings patch into column values (`onboardingCompleted` becomes a timestamp). */
export const settingsPatch = ({ onboardingCompleted, raastId, ...rest }: UpdateSettingsBody, now: Date) => ({
  ...rest,
  ...(raastId === undefined ? {} : { raastId: raastId === null ? null : normalizeRaastId(raastId) }),
  ...(onboardingCompleted === undefined ? {} : { onboardingCompletedAt: onboardingCompleted ? now : null }),
});

export const updateSettings = async (
  db: Db,
  userId: string,
  body: UpdateSettingsBody,
): Promise<UserSettingsRecord> => {
  // Makes sure the settings row exists (repairs users whose sign-up hook failed).
  await getUserProfile(db, userId);
  return updateUserSettings(db, userId, settingsPatch(body, new Date()));
};
