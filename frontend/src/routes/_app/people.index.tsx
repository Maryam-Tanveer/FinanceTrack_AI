import { createFileRoute } from '@tanstack/react-router';
import { PeoplePage } from '@/features/persons/components/PeoplePage';

export const Route = createFileRoute('/_app/people/')({
  head: () => ({ meta: [{ title: 'People · FinTrack' }] }),
  component: PeoplePage,
});
