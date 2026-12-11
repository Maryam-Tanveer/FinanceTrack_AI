import { DEFAULT_CATEGORIES } from '../config/constants';
import { NotFoundError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import { logger } from '../lib/logger';
import { createCategories } from '../models/category.model';
import { findUserProfile, type UserProfileRecord } from '../models/user.model';
import { createUserSettings, findUserSettings } from '../models/user-settings.model';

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

export const getUserProfile = async (db: Db, userId: string): Promise<UserProfileRecord> => {
  const profile = await findUserProfile(db, userId);
  if (!profile) throw new NotFoundError('User');
  if (profile.settings) return profile;

  // Users whose sign-up hook failed are repaired on first read.
  await initializeNewUser(db, userId);
  const repaired = await findUserProfile(db, userId);
  if (!repaired) throw new NotFoundError('User');
  return repaired;
};
