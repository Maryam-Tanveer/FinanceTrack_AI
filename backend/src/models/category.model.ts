import type { Category as CategoryRow, Prisma } from '#prisma';
import type { Db } from '../lib/prisma';
import type { Category, CategoryType } from '../types/domain.types';

const toCategory = (row: CategoryRow): Category => row;

export interface NewCategory {
  name: string;
  type: CategoryType;
  icon: string;
  sortOrder: number;
}

export interface CategoryUpdate {
  name?: string;
  icon?: string;
  sortOrder?: number;
  archivedAt?: Date | null;
}

/** Used during sign-up (inside a transaction), so it accepts a transaction client. */
export const createCategories = async (
  db: Db | Prisma.TransactionClient,
  userId: string,
  categories: readonly NewCategory[],
): Promise<number> => {
  const result = await db.category.createMany({
    data: categories.map((category) => ({ ...category, userId })),
    skipDuplicates: true,
  });
  return result.count;
};

export const listCategories = async (
  db: Db,
  userId: string,
  { type, includeArchived }: { type?: CategoryType; includeArchived: boolean },
): Promise<Category[]> => {
  const rows = await db.category.findMany({
    where: { userId, ...(type ? { type } : {}), ...(includeArchived ? {} : { archivedAt: null }) },
    orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
  });
  return rows.map(toCategory);
};

export const findCategory = async (db: Db, userId: string, id: string): Promise<Category | null> =>
  db.category.findFirst({ where: { id, userId } });

export const findCategoryByName = async (
  db: Db,
  userId: string,
  type: CategoryType,
  name: string,
): Promise<Category | null> =>
  db.category.findFirst({ where: { userId, type, name: { equals: name, mode: 'insensitive' } } });

export const createCategory = async (db: Db, userId: string, input: NewCategory): Promise<Category> =>
  toCategory(await db.category.create({ data: { ...input, userId } }));

export const updateCategory = async (db: Db, id: string, input: CategoryUpdate): Promise<Category> =>
  toCategory(await db.category.update({ where: { id }, data: input }));

export const deleteCategory = async (db: Db, id: string): Promise<void> => {
  await db.category.delete({ where: { id } });
};

export const countCategoryUsage = async (db: Db, userId: string, categoryId: string): Promise<number> => {
  const [transactions, budgets, bills] = await Promise.all([
    db.transaction.count({ where: { userId, categoryId } }),
    db.budget.count({ where: { userId, categoryId } }),
    db.recurringBill.count({ where: { userId, categoryId } }),
  ]);
  return transactions + budgets + bills;
};

export const maxCategorySortOrder = async (db: Db, userId: string, type: CategoryType): Promise<number> => {
  const result = await db.category.aggregate({ where: { userId, type }, _max: { sortOrder: true } });
  return result._max.sortOrder ?? -1;
};
