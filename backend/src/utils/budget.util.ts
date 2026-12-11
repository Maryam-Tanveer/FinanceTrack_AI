export type BudgetStatus = 'ok' | 'warning' | 'over';

export interface BudgetProgress {
  spent: number;
  /** Negative when over budget. */
  remaining: number;
  /** spent ÷ amount; can exceed 1. */
  progress: number;
  status: BudgetStatus;
}

/** How much of a monthly budget is used, and whether to warn (at the alert threshold) or flag it as over. */
export const budgetProgress = (
  budget: { amount: number; alertThresholdPct: number },
  spent: number,
): BudgetProgress => {
  const progress = budget.amount === 0 ? 0 : spent / budget.amount;
  const status: BudgetStatus =
    spent > budget.amount ? 'over' : progress * 100 >= budget.alertThresholdPct ? 'warning' : 'ok';
  return { spent, remaining: budget.amount - spent, progress, status };
};
