import { ConflictError, NotFoundError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import {
  countCategoryUsage,
  createCategory as insertCategory,
  deleteCategory as removeCategory,
  findCategory,
  findCategoryByName,
  listCategories as findCategories,
  maxCategorySortOrder,
  updateCategory as saveCategory,
} from '../models/category.model';
import type { Category, CategoryType } from '../types/domain.types';

export const getOwnedCategory = async (db: Db, userId: string, id: string): Promise<Category> => {
  const category = await findCategory(db, userId, id);
  if (!category) throw new NotFoundError('Category');
  return category;
};

const assertNameAvailable = async (
  db: Db,
  userId: string,
  type: CategoryType,
  name: string,
  exceptId?: string,
) => {
  const existing = await findCategoryByName(db, userId, type, name);
  if (existing && existing.id !== exceptId) {
    throw new ConflictError(`You already have a ${type.toLowerCase()} category named "${name}".`);
  }
};

export const listCategories = (
  db: Db,
  userId: string,
  options: { type?: CategoryType; includeArchived: boolean },
) => findCategories(db, userId, options);

export const createCategory = async (
  db: Db,
  userId: string,
  input: { name: string; type: CategoryType; icon?: string },
): Promise<Category> => {
  await assertNameAvailable(db, userId, input.type, input.name);
  const sortOrder = (await maxCategorySortOrder(db, userId, input.type)) + 1;
  return insertCategory(db, userId, { ...input, icon: input.icon ?? 'circle', sortOrder });
};

export const updateCategory = async (
  db: Db,
  userId: string,
  id: string,
  { archived, ...changes }: { name?: string; icon?: string; sortOrder?: number; archived?: boolean },
): Promise<Category> => {
  const category = await getOwnedCategory(db, userId, id);
  if (changes.name && changes.name.toLowerCase() !== category.name.toLowerCase()) {
    await assertNameAvailable(db, userId, category.type, changes.name, id);
  }
  return saveCategory(db, id, {
    ...changes,
    ...(archived === undefined ? {} : { archivedAt: archived ? (category.archivedAt ?? new Date()) : null }),
  });
};

/** Only unused categories can be deleted; used ones should be archived. */
export const deleteCategory = async (db: Db, userId: string, id: string): Promise<void> => {
  const category = await getOwnedCategory(db, userId, id);
  if ((await countCategoryUsage(db, userId, id)) > 0) {
    throw new ConflictError(`"${category.name}" is in use and can't be deleted. Archive it instead.`);
  }
  await removeCategory(db, id);
};
