import { createFileRoute } from '@tanstack/react-router';
import { GroupsPage } from '@/features/groups/components/GroupsPage';

export const Route = createFileRoute('/_app/groups/')({
  head: () => ({ meta: [{ title: 'Groups · FinTrack' }] }),
  component: GroupsPage,
});
