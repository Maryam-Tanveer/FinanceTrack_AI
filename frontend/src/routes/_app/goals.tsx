import { createFileRoute } from '@tanstack/react-router';
import { GoalsPage } from '@/features/goals/components/GoalsPage';

export const Route = createFileRoute('/_app/goals')({
  head: () => ({ meta: [{ title: 'Goals · FinTrack' }] }),
  component: GoalsPage,
});
