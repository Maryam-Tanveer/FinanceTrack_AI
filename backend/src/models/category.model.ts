import type { Db } from '../lib/prisma';
import type { CategoryType, Prisma } from '#prisma';

export interface NewCategory {
  name: string;
  type: CategoryType;
  icon: string;
  sortOrder: number;
}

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
