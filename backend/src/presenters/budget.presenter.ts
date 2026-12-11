import type { BudgetOverview, BudgetWithProgress } from '../services/budget.service';

export const presentBudget = ({ userId: _userId, ...budget }: BudgetWithProgress) => ({
  ...budget,
  createdAt: budget.createdAt.toISOString(),
  updatedAt: budget.updatedAt.toISOString(),
});

export const presentBudgetOverview = ({ budgets, totals, from, to, timezone, currency }: BudgetOverview) => ({
  data: budgets.map(presentBudget),
  month: { from: from.toISOString(), to: to.toISOString(), timezone, currency },
  totals,
});
