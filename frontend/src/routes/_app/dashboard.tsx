import { createFileRoute } from '@tanstack/react-router';
import { Dashboard } from '@/features/dashboard/components/Dashboard';

export const Route = createFileRoute('/_app/dashboard')({
  head: () => ({ meta: [{ title: 'Dashboard · FinTrack' }] }),
  component: Dashboard,
});
