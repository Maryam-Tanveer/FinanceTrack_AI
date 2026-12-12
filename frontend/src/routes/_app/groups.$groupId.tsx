import { createFileRoute } from '@tanstack/react-router';
import { GroupPage } from '@/features/groups/components/GroupPage';

export const Route = createFileRoute('/_app/groups/$groupId')({
  head: () => ({ meta: [{ title: 'Group · FinTrack' }] }),
  component: GroupPage,
});
