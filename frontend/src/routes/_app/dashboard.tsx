import { createFileRoute } from '@tanstack/react-router';
import { PageHeader } from '@/components/PageHeader';
import { useMe } from '@/features/auth/api';

export const Route = createFileRoute('/_app/dashboard')({
  head: () => ({ meta: [{ title: 'Dashboard · FinTrack' }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const me = useMe();
  return (
    <PageHeader title={`Hi, ${me.name.split(' ')[0] ?? me.name}`} description="Your money at a glance." />
  );
}
