import { createFileRoute } from '@tanstack/react-router';
import { KametiJoinPage } from '@/features/kameti/components/KametiJoinPage';

/** A kameti invite link. Signed-out visitors sign in (or up) first and come back here. */
export const Route = createFileRoute('/_app/kametis/join/$code')({
  head: () => ({ meta: [{ title: 'Join a kameti · FinTrack' }] }),
  component: KametiJoinPage,
});
