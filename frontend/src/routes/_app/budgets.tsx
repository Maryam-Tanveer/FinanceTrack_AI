import { createFileRoute } from '@tanstack/react-router';
import { BudgetsPage } from '@/features/budgets/components/BudgetsPage';
import { budgetSearchSchema } from '@/features/budgets/lib';

export const Route = createFileRoute('/_app/budgets')({
  validateSearch: budgetSearchSchema,
  head: () => ({ meta: [{ title: 'Budgets · FinTrack' }] }),
  component: BudgetsPage,
});
