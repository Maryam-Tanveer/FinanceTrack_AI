import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from '../config/constants';
import { ConflictError, NotFoundError, ValidationError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import {
  createBudget as insertBudget,
  deleteBudget as removeBudget,
  findBudget,
  findBudgetByCategory,
  listBudgets as findBudgets,
  updateBudget as saveBudget,
} from '../models/budget.model';
import { findCategory, listCategories } from '../models/category.model';
import { sumCashflowByCategory } from '../models/stats.model';
import { findUserSettings } from '../models/user-settings.model';
import type { Budget, Category } from '../types/domain.types';
import { budgetProgress, type BudgetProgress } from '../utils/budget.util';
import { anchorDate, type DateRange, periodRange, resolveTimezone } from '../utils/date.util';

export interface BudgetWithProgress extends Budget, BudgetProgress {
  category: Pick<Category, 'id' | 'name' | 'icon'>;
}

export interface BudgetOverview extends DateRange {
  currency: string;
  timezone: string;
  budgets: BudgetWithProgress[];
  totals: { amount: number; spent: number; remaining: number };
}

const getOwnedBudget = async (db: Db, userId: string, id: string): Promise<Budget> => {
  const budget = await findBudget(db, userId, id);
  if (!budget) throw new NotFoundError('Budget');
  return budget;
};

/** Budgets with what was spent in the month containing `date` (default: this month, user's timezone). */
export const listBudgets = async (db: Db, userId: string, date?: string): Promise<BudgetOverview> => {
  const settings = await findUserSettings(db, userId);
  const timezone = resolveTimezone(settings?.timezone, DEFAULT_TIMEZONE);
  const currency = settings?.currency ?? DEFAULT_CURRENCY;
  const range = periodRange(anchorDate(timezone, date), 'month');

  const [budgets, categories, sums] = await Promise.all([
    findBudgets(db, userId),
    listCategories(db, userId, { type: 'EXPENSE', includeArchived: true }),
    sumCashflowByCategory(db, userId, { ...range, currency }),
  ]);
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const spentByCategory = new Map(
    sums.filter((sum) => sum.type === 'EXPENSE').map((sum) => [sum.categoryId, sum.amount]),
  );

  const withProgress = budgets.flatMap((budget) => {
    const category = categoryById.get(budget.categoryId);
    if (!category) return [];
    const progress = budgetProgress(budget, spentByCategory.get(budget.categoryId) ?? 0);
    return [
      { ...budget, ...progress, category: { id: category.id, name: category.name, icon: category.icon } },
    ];
  });
  const amount = withProgress.reduce((acc, budget) => acc + budget.amount, 0);
  const spent = withProgress.reduce((acc, budget) => acc + budget.spent, 0);

  return {
    ...range,
    currency,
    timezone,
    budgets: withProgress.sort((a, b) => b.progress - a.progress),
    totals: { amount, spent, remaining: amount - spent },
  };
};

const findBudgetInOverview = async (db: Db, userId: string, id: string): Promise<BudgetWithProgress> => {
  const overview = await listBudgets(db, userId);
  const budget = overview.budgets.find((item) => item.id === id);
  if (!budget) throw new NotFoundError('Budget');
  return budget;
};

export const getBudget = async (db: Db, userId: string, id: string): Promise<BudgetWithProgress> => {
  await getOwnedBudget(db, userId, id);
  return findBudgetInOverview(db, userId, id);
};

export const createBudget = async (
  db: Db,
  userId: string,
  input: { categoryId: string; amount: number; alertThresholdPct?: number },
): Promise<BudgetWithProgress> => {
  const category = await findCategory(db, userId, input.categoryId);
  if (!category) {
    throw new ValidationError('The budget is invalid.', [
      { path: 'categoryId', message: 'Category not found.' },
    ]);
  }
  if (category.type !== 'EXPENSE' || category.archivedAt) {
    throw new ValidationError('The budget is invalid.', [
      { path: 'categoryId', message: 'Choose an active expense category.' },
    ]);
  }
  if (await findBudgetByCategory(db, userId, input.categoryId)) {
    throw new ConflictError(`"${category.name}" already has a budget.`);
  }
  const budget = await insertBudget(db, userId, input);
  return findBudgetInOverview(db, userId, budget.id);
};

export const updateBudget = async (
  db: Db,
  userId: string,
  id: string,
  changes: { amount?: number; alertThresholdPct?: number },
): Promise<BudgetWithProgress> => {
  await getOwnedBudget(db, userId, id);
  await saveBudget(db, id, changes);
  return findBudgetInOverview(db, userId, id);
};

export const deleteBudget = async (db: Db, userId: string, id: string): Promise<void> => {
  await getOwnedBudget(db, userId, id);
  await removeBudget(db, id);
};
