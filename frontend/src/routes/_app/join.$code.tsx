import { createFileRoute } from '@tanstack/react-router';
import { JoinPage } from '@/features/groups/components/JoinPage';

/** An invite link. Signed-out visitors sign in (or up) first and come back here. */
export const Route = createFileRoute('/_app/join/$code')({
  head: () => ({ meta: [{ title: 'Join a group · FinTrack' }] }),
  component: JoinPage,
});
